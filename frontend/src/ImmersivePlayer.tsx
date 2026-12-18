import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Minimize2, Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, Volume2 } from 'lucide-react'
import type { Track } from './types'
import { trackUrl } from './tracks'
import PlayerRange from './PlayerRange'
import AudioSpectrum from './AudioSpectrum'
import { GlassButton } from './components/liquid-glass/glass-button'

const time = (seconds?: number): string => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, '0')}`
const stars = Array.from({ length: 48 }, (_, index) => ({
  left: `${3 + (index * 37 + Math.floor(index / 3) * 11) % 94}%`,
  top: `${4 + (index * 61 + Math.floor(index / 4) * 7) % 90}%`,
  width: index % 9 === 0 ? '3px' : '2px',
  height: index % 9 === 0 ? '3px' : '2px',
  animationDelay: `${-(index % 13) * .43}s`,
  animationDuration: `${3.2 + index % 7 * .37}s`,
}))

interface Props {
  track: Track | null
  sourceLabel: string
  playing: boolean
  analyser: AnalyserNode | null
  current: number
  duration: number
  volume: number
  shuffle: boolean
  loop: boolean
  error: string
  onClose: () => void
  onToggle: () => void
  onPrevious: () => void
  onNext: () => void
  onShuffle: () => void
  onLoop: () => void
  onSeek: (value: number) => void
  onVolume: (value: number) => void
}

export default function ImmersivePlayer({ track, sourceLabel, playing, analyser, current, duration, volume, shuffle, loop, error, onClose, onToggle, onPrevious, onNext, onShuffle, onLoop, onSeek, onVolume }: Props) {
  const layer = useRef<HTMLElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const [artFailed, setArtFailed] = useState(false)
  const art = track ? trackUrl(track, 'art') : null
  useEffect(() => setArtFailed(false), [art])
  useEffect(() => { closeButton.current?.focus() }, [])
  useEffect(() => {
    const bodyOverflow = document.body.style.overflow
    const rootOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    return () => { document.body.style.overflow = bodyOverflow; document.documentElement.style.overflow = rootOverflow }
  }, [])
  const trapFocus = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab' || !layer.current) return
    const buttons = [...layer.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')]
    if (!buttons.length) return
    const first = buttons[0], last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
  return createPortal(<section ref={layer} className={`immersive-player ${playing ? 'is-playing' : ''}`} role="dialog" aria-modal="true" aria-label="Full-screen player" onKeyDown={trapFocus} onContextMenu={event => event.preventDefault()}>
    <div className="immersive-ambient" aria-hidden="true">{art && !artFailed && <img src={art} alt="" onError={() => setArtFailed(true)} />}</div>
    <header className="immersive-header"><span>THE LISTENING ROOM</span><GlassButton asChild size="sm" material="tinted"><button ref={closeButton} type="button" className="immersive-exit" onClick={onClose} aria-label="Exit full-screen player"><Minimize2 size={18} /> Exit full screen <kbd>Esc</kbd></button></GlassButton></header>
    <div className="immersive-stage">
      <div className="immersive-artwork" aria-label={track ? `Artwork for ${track.title}` : 'No track selected'}>
        <div className={`vinyl-disc ${playing ? 'is-spinning' : ''}`} aria-hidden="true"><span /></div>
        <div className={`record-sleeve ${playing ? 'is-playing' : ''} ${!art || artFailed ? 'is-empty' : ''}`}>{art && !artFailed ? <img src={art} alt="" onError={() => setArtFailed(true)} /> : <div className={`sleeve-stars ${playing ? 'is-playing' : ''}`} aria-hidden="true">{stars.map((star, index) => <span key={index} style={star} />)}</div>}</div>
      </div>
      <div className="immersive-details">
        <span className="eyebrow">{track ? `PLAYING FROM ${sourceLabel}` : 'READY WHEN YOU ARE'}</span>
        <h1>{track?.title || 'Your music, full screen.'}</h1>
        <p>{track ? (track.artist || 'Unknown artist') : 'Choose a track from your library to begin.'}</p>
        <AudioSpectrum analyser={analyser} playing={playing} className="immersive-wave" />
        <div className="immersive-seek"><div className="immersive-time"><span>{time(current)}</span><span>{time(duration || track?.duration)}</span></div><PlayerRange label="Seek position" className="immersive-progress" value={current} max={duration || 1} displayValue={time(current)} onChange={onSeek} /></div>
        <div className="immersive-controls" role="toolbar" aria-label="Full-screen playback controls">
          <GlassButton size="sm" material="tinted" className={shuffle ? 'is-active' : ''} onClick={onShuffle} aria-label="Shuffle current collection" aria-pressed={shuffle} title="Shuffle"><Shuffle size={22} /></GlassButton>
          <GlassButton size="sm" material="tinted" onClick={onPrevious} disabled={!track} aria-label="Previous" title="Previous"><SkipBack size={25} fill="currentColor" /></GlassButton>
          <GlassButton size="lg" material="tinted" className="immersive-play" onClick={onToggle} disabled={!track} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}</GlassButton>
          <GlassButton size="sm" material="tinted" onClick={onNext} disabled={!track} aria-label="Next" title="Next"><SkipForward size={25} fill="currentColor" /></GlassButton>
          <GlassButton size="sm" material="tinted" className={loop ? 'is-active' : ''} onClick={onLoop} aria-label="Loop current collection" aria-pressed={loop} title="Loop"><Repeat2 size={22} /></GlassButton>
        </div>
        <div className="immersive-volume"><Volume2 size={19} aria-hidden="true" /><PlayerRange label="Volume" value={volume} max={1} step={.01} displayValue={`${Math.round(volume * 100)}%`} onChange={onVolume} /></div>
        {error && <p className="immersive-error" role="alert">{error}</p>}
      </div>
    </div>
  </section>, document.body)
}
