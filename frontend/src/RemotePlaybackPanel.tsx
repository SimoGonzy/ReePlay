import { useEffect, useRef, useState } from 'react'
import { Music2, Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, Square, Volume2 } from 'lucide-react'
import { trackUrl } from './tracks'
import type { Track } from './types'
import { GlassButton } from './components/liquid-glass/glass-button'
import { playWithSweep } from './playSweep'

export interface PlaybackStatus {
  playing: boolean
  title: string
  artist: string
  collection: string
  playlist?: string
  file?: string
  position?: number
  duration?: number
  volume?: number
  shuffle?: boolean
  loop?: boolean
  can_control: boolean
}

export type RemoteControlAction = 'next' | 'previous' | 'play' | 'pause' | 'stop' | 'shuffle' | 'loop' | 'volume'

const time = (seconds = 0): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

export default function RemotePlaybackPanel({ peerId, peerName, status, error, busy, onControl }: {
  peerId: string
  peerName: string
  status: PlaybackStatus | null
  error: string
  busy: boolean
  onControl: (action: RemoteControlAction, value?: number) => Promise<void>
}) {
  const [artFailed, setArtFailed] = useState(false)
  const [draftVolume, setDraftVolume] = useState<number | null>(null)
  const volumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => setArtFailed(false), [peerId, status?.playlist, status?.file])
  useEffect(() => () => { if (volumeTimer.current) clearTimeout(volumeTimer.current) }, [])

  const hasTrack = !!status?.title
  const canControl = !!status?.can_control
  const fullControls = typeof status?.volume === 'number'
  const media: Track | null = status?.playlist && status.file
    ? { title: status.title, artist: status.artist, duration: status.duration || 0, playlist: status.playlist, file: status.file, remote: peerId }
    : null
  const duration = Math.max(0, status?.duration || 0)
  const position = Math.min(duration, Math.max(0, status?.position || 0))
  const changeVolume = (value: number) => {
    setDraftVolume(value)
    if (volumeTimer.current) clearTimeout(volumeTimer.current)
    volumeTimer.current = setTimeout(() => { void onControl('volume', value).finally(() => setDraftVolume(null)) }, 250)
  }

  return <div className="remote-player">
    <div className="remote-now">
      <div className="remote-cover">{media && !artFailed ? <img src={trackUrl(media, 'art')} alt="" onError={() => setArtFailed(true)} /> : <Music2 size={32} />}</div>
      <div className="remote-track-details" aria-live="polite" aria-atomic="true">
        <span className="eyebrow">PLAYING ON {peerName}</span>
        <strong>{error ? 'Connection unavailable' : !status ? 'Checking playback…' : hasTrack ? status.title : 'Nothing playing'}</strong>
        <span>{error || (hasTrack ? `${status?.artist || 'Unknown artist'} · ${status?.collection || 'Library'}` : 'Start a track on the sharing computer.')}</span>
      </div>
      <span className={`remote-state ${status?.playing && !error ? 'is-playing' : ''}`}>{status?.playing && !error ? 'Playing' : hasTrack && !error ? 'Paused' : 'Idle'}</span>
    </div>
    <div className="remote-controls" aria-label={`Control playback on ${peerName}`}>
      <GlassButton size="sm" material="tinted" className={status?.shuffle ? 'active' : ''} disabled={!canControl || !fullControls || busy} onClick={() => void onControl('shuffle', status?.shuffle ? 0 : 1)} aria-label="Shuffle on sharing computer" aria-pressed={!!status?.shuffle} title="Shuffle"><Shuffle size={19} /></GlassButton>
      <GlassButton size="sm" material="tinted" disabled={!canControl || !fullControls || !hasTrack || busy} onClick={() => void onControl('previous')} aria-label="Previous on sharing computer" title="Previous"><SkipBack size={20} fill="currentColor" /></GlassButton>
      <GlassButton size="sm" material="tinted" className="remote-play" disabled={!canControl || !fullControls || !hasTrack || busy} onClick={event => { if (status?.playing) void onControl('pause'); else playWithSweep(event.currentTarget, () => { void onControl('play') }) }} aria-label={status?.playing ? 'Pause on sharing computer' : 'Play on sharing computer'} title={status?.playing ? 'Pause' : 'Play'}>{status?.playing ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}</GlassButton>
      <GlassButton size="sm" material="tinted" disabled={!canControl || !hasTrack || busy} onClick={() => void onControl('next')} aria-label="Next on sharing computer" title="Next"><SkipForward size={20} fill="currentColor" /></GlassButton>
      <GlassButton size="sm" material="tinted" className={status?.loop ? 'active' : ''} disabled={!canControl || !fullControls || busy} onClick={() => void onControl('loop', status?.loop ? 0 : 1)} aria-label="Loop on sharing computer" aria-pressed={!!status?.loop} title="Loop"><Repeat2 size={19} /></GlassButton>
      <GlassButton size="sm" material="tinted" disabled={!canControl || !hasTrack || busy} onClick={() => void onControl('stop')} aria-label="Stop on sharing computer" title="Stop"><Square size={17} fill="currentColor" /></GlassButton>
    </div>
    <div className="remote-progress"><span>{time(position)}</span><progress max={duration || 1} value={position} aria-label="Playback position on sharing computer" /><span>{time(duration)}</span></div>
    <div className="remote-volume"><Volume2 size={18} /><input type="range" min="0" max="1" step="0.01" value={draftVolume ?? status?.volume ?? .8} disabled={!canControl || !fullControls || busy} onChange={event => changeVolume(Number(event.target.value))} aria-label="Volume on sharing computer" /><span>{Math.round((draftVolume ?? status?.volume ?? .8) * 100)}%</span></div>
    {!canControl && !error && <p className="remote-permission-hint">Enable playback control on {peerName} to use these buttons.</p>}
    {canControl && !fullControls && <p className="remote-permission-hint">Update ReePlay on {peerName} to v0.6.1 for the full remote controls.</p>}
  </div>
}
