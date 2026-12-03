import { useEffect, useMemo, useRef, useState } from 'react'
import { Music2, Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, Volume2 } from 'lucide-react'
import { adjacentTrack, createPlaybackOrder } from './playback'
import type { Track } from './types'
import { trackKey, trackUrl } from './tracks'

const time = (seconds?: number): string => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, '0')}`

export default function Player({ tracks, active, playRequest, setActive, onPlayingChange }: { tracks: Track[]; active: string | null; playRequest: number; setActive: (value: string) => void; onPlayingChange: (value: boolean) => void }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(.8)
  const [shuffle, setShuffle] = useState(false)
  const [loop, setLoop] = useState(false)
  const [artFailed, setArtFailed] = useState(false)
  const [audioFailed, setAudioFailed] = useState(false)
  const track = tracks.find(item => trackKey(item) === active)
  const queueKeys = tracks.map(trackKey)
  const queueSignature = JSON.stringify(queueKeys)
  // Keep the random order while tracks advance; change it only with the collection or mode.
  const order = useMemo(() => createPlaybackOrder(queueKeys, active, shuffle), [queueSignature, shuffle])

  useEffect(() => onPlayingChange(playing), [playing, onPlayingChange])

  useEffect(() => {
    if (!track || !audio.current) return
    audio.current.load()
    audio.current.volume = volume
    audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    setCurrent(0)
    setArtFailed(false)
    setAudioFailed(false)
  }, [active, playRequest])

  useEffect(() => {
    if (track || !audio.current) return
    audio.current.pause()
    setPlaying(false)
    setCurrent(0)
    setDuration(0)
  }, [track])

  const playAgain = () => {
    if (!audio.current) return
    audio.current.currentTime = 0
    audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }
  const advance = (direction: -1 | 1, fromEnd = false) => {
    const next = adjacentTrack(order, active, direction, loop)
    if (!next) {
      if (fromEnd) setPlaying(false)
      else if (direction === -1 && audio.current) audio.current.currentTime = 0
      return
    }
    if (next === active) playAgain()
    else setActive(next)
  }
  const toggle = () => {
    if (!track || !audio.current) return
    if (audio.current.paused) audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    else { audio.current.pause(); setPlaying(false) }
  }
  const art = track && trackUrl(track, 'art')
  return <div className="player">
    <audio ref={audio} src={track ? trackUrl(track, 'media') : undefined} onTimeUpdate={event => setCurrent(event.currentTarget.currentTime)} onLoadedMetadata={event => setDuration(event.currentTarget.duration)} onEnded={() => advance(1, true)} onPause={() => setPlaying(false)} onError={() => { setPlaying(false); setAudioFailed(true) }} />
    <div className="now"><div className="cover">{art && !artFailed ? <img src={art} alt="" onError={() => setArtFailed(true)} /> : <Music2 size={24} />}</div><div><strong>{track?.title || 'No track playing'}</strong><span>{audioFailed ? 'Track unavailable: check your connection' : track?.artist || 'Select a track'}</span></div></div>
    <div className="player-center"><div className="transport"><button className={`mode-button ${shuffle ? 'active' : ''}`} onClick={() => setShuffle(value => !value)} aria-label="Shuffle current collection" title="Shuffle" aria-pressed={shuffle}><Shuffle size={18} /></button><button onClick={() => advance(-1)} disabled={!track} aria-label="Previous"><SkipBack size={18} fill="currentColor" /></button><button className="play-main" onClick={toggle} disabled={!track} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button><button onClick={() => advance(1)} disabled={!track} aria-label="Next"><SkipForward size={18} fill="currentColor" /></button><button className={`mode-button ${loop ? 'active' : ''}`} onClick={() => setLoop(value => !value)} aria-label="Loop current collection" title="Loop" aria-pressed={loop}><Repeat2 size={18} /></button></div><div className="seek"><span>{time(current)}</span><input aria-label="Seek position" type="range" min="0" max={duration || 1} value={Math.min(current, duration || 1)} onChange={event => { if (audio.current) audio.current.currentTime = Number(event.target.value); setCurrent(Number(event.target.value)) }} /><span>{time(duration || track?.duration)}</span></div></div>
    <div className="volume"><Volume2 size={18} /><input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={volume} onChange={event => { const value = Number(event.target.value); setVolume(value); if (audio.current) audio.current.volume = value }} /></div>
  </div>
}
