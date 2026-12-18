import { useEffect, useRef, useState } from 'react'
import { ListMusic, Maximize2, Music2, Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, Trash2, Volume2, X } from 'lucide-react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { api } from './backend'
import { createPlaybackOrder, nextUnplayed, reconcilePlayed } from './playback'
import type { Track } from './types'
import { trackKey, trackUrl } from './tracks'
import { GlassButtonGroup, GlassButtonGroupItem } from './components/liquid-glass/glass-button-group'
import ImmersivePlayer from './ImmersivePlayer'
import AudioSpectrum from './AudioSpectrum'
import PlayerRange from './PlayerRange'
import { GlassButton } from './components/liquid-glass/glass-button'

const time = (seconds?: number): string => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, '0')}`
const transportOptics = { light: .42, rim: .48, inner: .25, reflection: .18, caustic: .08, fresnel: .4, shadow: .45, saturation: .55, refraction: .4, cursorLight: false }

function QueueCover({ track }: { track: Track }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [track])
  return <div className="queue-cover">{failed ? <Music2 size={17} /> : <img src={trackUrl(track, 'art')} alt="" onError={() => setFailed(true)} />}</div>
}

interface Props {
  tracks: Track[]
  activeTrack: Track | null
  playRequest: number
  sourceLabel: string
  onTrackChange: (track: Track) => void
  onPlayingChange: (value: boolean) => void
  manualQueue: Track[]
  setManualQueue: (update: (items: Track[]) => Track[]) => void
}

export default function Player({ tracks, activeTrack, playRequest, sourceLabel, onTrackChange, onPlayingChange, manualQueue, setManualQueue }: Props) {
  const audio = useRef<HTMLAudioElement>(null)
  const audioContext = useRef<AudioContext | null>(null)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const queueClose = useRef<HTMLButtonElement>(null)
  const queueTrigger = useRef<HTMLButtonElement>(null)
  const fullscreenTrigger = useRef<HTMLButtonElement>(null)
  const fullscreenMode = useRef<'tauri' | 'browser' | null>(null)
  const order = useRef<string[]>([])
  const played = useRef(new Set<string>())
  const cursor = useRef<string | null>(null)
  const history = useRef<Track[]>([])
  const forward = useRef<Track[]>([])
  const advanceRef = useRef<() => void>(() => undefined)
  const previousRef = useRef<() => void>(() => undefined)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(.8)
  const [shuffle, setShuffle] = useState(false)
  const [loop, setLoop] = useState(false)
  const [queueOpen, setQueueOpen] = useState(false)
  const [immersive, setImmersive] = useState(false)
  const [fullscreenError, setFullscreenError] = useState('')
  const [replay, setReplay] = useState(0)
  const [artFailed, setArtFailed] = useState(false)
  const [audioFailed, setAudioFailed] = useState(false)
  const keys = [...new Set(tracks.map(trackKey))]
  const signature = JSON.stringify(keys)
  const activeKey = activeTrack ? trackKey(activeTrack) : null
  const safeTime = (value: number) => Number.isFinite(value) ? Math.min(Math.max(value, 0), 172800) : 0
  const playbackRef = useRef({ playing: false, title: '', artist: '', collection: '', playlist: '', file: '', position: 0, duration: 0, volume: .8, shuffle: false, loop: false })
  playbackRef.current = {
    playing, title: (activeTrack?.title || '').slice(0, 250), artist: (activeTrack?.artist || '').slice(0, 250),
    collection: sourceLabel.slice(0, 250), playlist: activeTrack && !activeTrack.remote ? (activeTrack.playlist || '_singles').slice(0, 250) : '',
    file: activeTrack && !activeTrack.remote ? activeTrack.file.slice(0, 250) : '',
    position: safeTime(current), duration: safeTime(duration || activeTrack?.duration || 0), volume, shuffle, loop,
  }

  useEffect(() => { if (queueOpen) queueClose.current?.focus() }, [queueOpen])
  const closeQueue = () => { setQueueOpen(false); queueTrigger.current?.focus() }

  useEffect(() => onPlayingChange(playing), [playing, onPlayingChange])

  // Only an explicit selection starts a new cycle. Library refreshes keep its history.
  useEffect(() => {
    order.current = createPlaybackOrder(keys, activeKey, shuffle)
    played.current = new Set(activeKey && keys.includes(activeKey) ? [activeKey] : [])
    cursor.current = activeKey && keys.includes(activeKey) ? activeKey : null
    history.current = []
    forward.current = []
  }, [playRequest])

  useEffect(() => {
    played.current = reconcilePlayed(keys, played.current, activeKey)
    if (cursor.current && !keys.includes(cursor.current)) cursor.current = null
    order.current = createPlaybackOrder(keys, cursor.current, shuffle)
  }, [signature])

  useEffect(() => {
    order.current = createPlaybackOrder(keys, cursor.current, shuffle)
  }, [shuffle])

  useEffect(() => {
    if (!activeTrack || !audio.current) return
    audio.current.load()
    audio.current.volume = volume
    audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    setCurrent(0)
    setDuration(0)
    setArtFailed(false)
    setAudioFailed(false)
  }, [activeTrack, playRequest, replay])

  useEffect(() => {
    if (activeTrack || !audio.current) return
    audio.current.pause()
    setPlaying(false)
    setCurrent(0)
    setDuration(0)
  }, [activeTrack])

  const publishPlayback = () => {
    void api('/api/network/playback', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(playbackRef.current),
    }).catch(() => undefined)
  }
  useEffect(() => {
    publishPlayback()
    const timer = setInterval(publishPlayback, 5000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => { publishPlayback() }, [playing, activeTrack, sourceLabel, shuffle, loop, volume])

  useEffect(() => {
    const timer = setInterval(() => {
      void api<{ commands: (string | { action: string; value: number | null })[] }>('/api/network/commands').then(({ commands }) => {
        for (const item of commands) {
          const command = typeof item === 'string' ? { action: item, value: null } : item
          if (command.action === 'next') advanceRef.current()
          if (command.action === 'previous') previousRef.current()
          if (command.action === 'play') void audio.current?.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
          if (command.action === 'pause') { audio.current?.pause(); setPlaying(false) }
          if (command.action === 'stop') { audio.current?.pause(); if (audio.current) audio.current.currentTime = 0; setCurrent(0); setPlaying(false) }
          if (command.action === 'shuffle' && command.value !== null) setShuffle(command.value >= .5)
          if (command.action === 'loop' && command.value !== null) setLoop(command.value >= .5)
          if (command.action === 'volume' && command.value !== null) { setVolume(command.value); if (audio.current) audio.current.volume = command.value }
        }
      }).catch(() => undefined)
    }, 1200)
    return () => clearInterval(timer)
  }, [])

  const playTrack = (next: Track) => {
    if (activeTrack) history.current.push(activeTrack)
    onTrackChange(next)
    if (trackKey(next) === activeKey) setReplay(value => value + 1)
  }

  const advance = (fromEnd = false) => {
    if (!activeTrack) return
    if (manualQueue.length) {
      forward.current = []
      const next = manualQueue[0]
      setManualQueue(items => items.slice(1))
      if (keys.includes(trackKey(next))) played.current.add(trackKey(next))
      playTrack(next)
      return
    }
    if (forward.current.length) {
      const next = forward.current.pop()!
      if (keys.includes(trackKey(next))) cursor.current = trackKey(next)
      playTrack(next)
      return
    }
    let nextKey = nextUnplayed(order.current, played.current, cursor.current, false)
    if (!nextKey && loop && keys.length) {
      order.current = createPlaybackOrder(keys, null, shuffle)
      if (keys.length > 1 && order.current[0] === activeKey) {
        order.current.push(order.current.shift()!)
      }
      played.current.clear()
      nextKey = order.current[0]
    }
    const next = tracks.find(item => trackKey(item) === nextKey)
    if (!next) {
      if (fromEnd) setPlaying(false)
      return
    }
    played.current.add(trackKey(next))
    cursor.current = trackKey(next)
    playTrack(next)
  }
  advanceRef.current = () => advance(false)

  const previous = () => {
    if (!activeTrack || !audio.current) return
    if (audio.current.currentTime > 3 || !history.current.length) {
      audio.current.currentTime = 0
      return
    }
    const next = history.current.pop()!
    forward.current.push(activeTrack)
    if (keys.includes(trackKey(next))) cursor.current = trackKey(next)
    onTrackChange(next)
    if (trackKey(next) === activeKey) setReplay(value => value + 1)
  }
  previousRef.current = previous
  const toggle = () => {
    if (!activeTrack || !audio.current) return
    if (audio.current.paused) { enableVisualiser(); audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false)) }
    else { audio.current.pause(); setPlaying(false) }
  }

  const seekTo = (value: number) => { if (audio.current) audio.current.currentTime = value; setCurrent(value) }
  const setPlayerVolume = (value: number) => { setVolume(value); if (audio.current) audio.current.volume = value }
  useEffect(() => () => { void audioContext.current?.close().catch(() => undefined) }, [])
  const enableVisualiser = () => {
    if (!audio.current || !window.AudioContext) return
    try {
      if (!audioContext.current) {
        const context = new AudioContext()
        const source = context.createMediaElementSource(audio.current)
        const node = context.createAnalyser()
        node.fftSize = 512
        node.smoothingTimeConstant = .76
        source.connect(node)
        node.connect(context.destination)
        audioContext.current = context
        setAnalyser(node)
      }
      if (audioContext.current.state === 'suspended') void audioContext.current.resume().catch(() => undefined)
    } catch { /* Playback remains available if visualisation is unsupported. */ }
  }
  const enterFullscreen = async () => {
    if (!playing || !activeTrack) return
    enableVisualiser()
    setFullscreenError('')
    try {
      await getCurrentWindow().setFullscreen(true)
      fullscreenMode.current = 'tauri'
    } catch {
      try {
        await document.documentElement.requestFullscreen()
        fullscreenMode.current = 'browser'
      } catch {
        setFullscreenError('Could not open the full-screen player on this display.')
        return
      }
    }
    setQueueOpen(false)
    setImmersive(true)
    if (audioContext.current?.state === 'suspended') void audioContext.current.resume().catch(() => undefined)
  }
  const exitFullscreen = async () => {
    try {
      if (fullscreenMode.current === 'browser' && document.fullscreenElement) await document.exitFullscreen()
      else if (fullscreenMode.current === 'tauri') await getCurrentWindow().setFullscreen(false)
    } catch {
      setFullscreenError('Could not leave full screen. Press Esc or use your window controls.')
      return
    }
    fullscreenMode.current = null
    setImmersive(false)
    requestAnimationFrame(() => fullscreenTrigger.current?.focus())
  }
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (fullscreenMode.current === 'browser' && !document.fullscreenElement) {
        fullscreenMode.current = null
        setImmersive(false)
        requestAnimationFrame(() => fullscreenTrigger.current?.focus())
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
      if (event.key === 'Escape' && immersive) { event.preventDefault(); void exitFullscreen(); return }
      if (document.querySelector('[role="dialog"]:not(.immersive-player)')) return
      if (event.key === 'Escape' && queueOpen) { closeQueue(); return }
      const target = event.target as HTMLElement | null
      if (target?.closest('input,textarea,select,button,[contenteditable=true]')) return
      if (event.key === ' ') { event.preventDefault(); toggle() }
      else if (event.key.toLowerCase() === 'n') advance()
      else if (event.key.toLowerCase() === 'p') previous()
      else if (event.key.toLowerCase() === 'q') { if (queueOpen) closeQueue(); else setQueueOpen(true) }
      else if (event.key.toLowerCase() === 's') setShuffle(value => !value)
      else if (event.key.toLowerCase() === 'l') setLoop(value => !value)
      else if (event.key.toLowerCase() === 'f') { if (immersive) void exitFullscreen(); else if (playing && activeTrack) void enterFullscreen() }
      else if (event.key === 'ArrowRight' && audio.current) audio.current.currentTime = Math.min(audio.current.duration || 0, audio.current.currentTime + 5)
      else if (event.key === 'ArrowLeft' && audio.current) audio.current.currentTime = Math.max(0, audio.current.currentTime - 5)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const upcoming: Track[] = [...forward.current].reverse()
  const seen = new Set([...played.current, ...manualQueue.map(trackKey)])
  let nextCursor = cursor.current
  for (let index = 0; index < keys.length; index++) {
    const next = nextUnplayed(order.current, seen, nextCursor, false)
    if (!next) break
    const item = tracks.find(track => trackKey(track) === next)
    if (item) upcoming.push(item)
    seen.add(next)
    nextCursor = next
  }
  const art = activeTrack && trackUrl(activeTrack, 'art')
  return <>
    {queueOpen && <aside className="play-queue" id="playback-queue" aria-label="Playback queue"><div className="queue-heading"><div><span className="eyebrow">UP NEXT</span><h2>Playback queue</h2></div><GlassButton asChild size="sm" material="tinted"><button ref={queueClose} onClick={closeQueue} aria-label="Close queue"><X size={18} /></button></GlassButton></div><div className="queue-scroll"><section><div className="queue-section-title"><h3>Added by you <span>{manualQueue.length}</span></h3>{manualQueue.length > 0 && <GlassButton asChild size="sm" material="tinted"><button onClick={() => setManualQueue(() => [])} aria-label="Clear queued tracks"><Trash2 size={16} /> Clear</button></GlassButton>}</div>{manualQueue.length ? manualQueue.map((item, index) => <div className="queue-item manual" key={`${trackKey(item)}-${index}`}><QueueCover track={item} /><div className="queue-track-copy"><strong>{item.title}</strong><span>{item.artist || 'Unknown artist'}</span></div><time>{time(item.duration)}</time><GlassButton asChild size="sm" material="tinted"><button onClick={() => setManualQueue(items => items.filter((_, position) => position !== index))} aria-label={`Remove ${item.title} from queue`}><X size={16} /></button></GlassButton></div>) : <p className="queue-empty">Choose “Add to queue” on a track.</p>}</section><section><div className="queue-section-title"><h3>From {sourceLabel}</h3><span>{upcoming.length} remaining</span></div>{upcoming.map(item => <div className="queue-item collection" key={trackKey(item)}><QueueCover track={item} /><div className="queue-track-copy"><strong>{item.title}</strong><span>{item.artist || 'Unknown artist'}</span></div><time>{time(item.duration)}</time></div>)}{!upcoming.length && <p className="queue-empty">No more tracks in this cycle.</p>}</section></div></aside>}
    <div className="player">
      <audio ref={audio} crossOrigin="anonymous" src={activeTrack ? trackUrl(activeTrack, 'media') : undefined} onTimeUpdate={event => setCurrent(event.currentTarget.currentTime)} onLoadedMetadata={event => setDuration(event.currentTarget.duration)} onEnded={() => advance(true)} onPlay={() => { setPlaying(true); enableVisualiser() }} onPause={() => setPlaying(false)} onError={() => { setPlaying(false); setAudioFailed(true) }} />
      {playing && activeTrack && <AudioSpectrum analyser={analyser} playing className="player-spectrum" />}
      <div className="now"><div className="cover">{art && !artFailed ? <img src={art} alt="" onError={() => setArtFailed(true)} /> : <Music2 size={24} />}</div><div><strong>{activeTrack?.title || 'No track playing'}</strong><span>{audioFailed ? 'Track unavailable: check your connection' : activeTrack ? (activeTrack.artist || 'Unknown artist') : 'Select a track'}</span></div></div>
      <div className="player-center">
        <div className="transport"><GlassButtonGroup aria-label="Playback controls" size="lg" material="tinted" optics={transportOptics} className="glass-transport bg-[var(--surface)] text-[var(--text)]"><GlassButtonGroupItem className={shuffle ? 'active' : ''} onClick={() => setShuffle(value => !value)} aria-label="Shuffle current collection" title="Shuffle" aria-pressed={shuffle}><Shuffle size={18} /></GlassButtonGroupItem><GlassButtonGroupItem onClick={previous} disabled={!activeTrack} aria-label="Previous"><SkipBack size={18} fill="currentColor" /></GlassButtonGroupItem><GlassButtonGroupItem className="transport-primary" onClick={toggle} disabled={!activeTrack} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</GlassButtonGroupItem><GlassButtonGroupItem onClick={() => advance()} disabled={!activeTrack} aria-label="Next"><SkipForward size={18} fill="currentColor" /></GlassButtonGroupItem><GlassButtonGroupItem className={loop ? 'active' : ''} onClick={() => setLoop(value => !value)} aria-label="Loop current collection" title="Loop" aria-pressed={loop}><Repeat2 size={18} /></GlassButtonGroupItem></GlassButtonGroup></div>
        <div className="seek"><span>{time(current)}</span><PlayerRange label="Seek position" value={current} max={duration || 1} displayValue={time(current)} onChange={seekTo} /><span>{time(duration || activeTrack?.duration)}</span></div>
      </div>
      <div className="player-actions"><div className="volume"><Volume2 size={18} /><PlayerRange label="Volume" value={volume} max={1} step={.01} displayValue={`${Math.round(volume * 100)}%`} onChange={setPlayerVolume} /></div><GlassButton asChild size="sm" material="tinted"><button ref={fullscreenTrigger} className="fullscreen-trigger" onClick={() => void enterFullscreen()} disabled={!playing || !activeTrack} aria-label="Open full-screen player" title={playing && activeTrack ? 'Full-screen player' : 'Play a track to open full screen'}><Maximize2 size={19} /></button></GlassButton><GlassButton asChild size="sm" material="tinted"><button ref={queueTrigger} className={`queue-trigger ${queueOpen ? 'active' : ''}`} onClick={() => setQueueOpen(value => !value)} aria-label="Show playback queue" aria-expanded={queueOpen} aria-controls="playback-queue" title="Playback queue"><ListMusic size={20} />{manualQueue.length > 0 && <span>{manualQueue.length}</span>}</button></GlassButton></div>
    </div>
    {fullscreenError && !immersive && <div className="fullscreen-error" role="alert">{fullscreenError}</div>}
    {immersive && <ImmersivePlayer track={activeTrack} sourceLabel={sourceLabel} playing={playing} analyser={analyser} current={current} duration={duration} volume={volume} shuffle={shuffle} loop={loop} error={fullscreenError} onClose={() => void exitFullscreen()} onToggle={toggle} onPrevious={previous} onNext={() => advance()} onShuffle={() => setShuffle(value => !value)} onLoop={() => setLoop(value => !value)} onSeek={seekTo} onVolume={setPlayerVolume} />}
  </>
}
