import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Check, CircleAlert, Computer, Headphones, Link2, ListPlus, Music2, Play, RefreshCw, ShieldCheck, Volume2, Wifi, WifiOff } from 'lucide-react'
import { api, apiUrl, errorMessage } from './backend'
import RemotePlaybackPanel, { type PlaybackStatus, type RemoteControlAction } from './RemotePlaybackPanel'
import { trackKey, trackUrl } from './tracks'
import type { Library, Track } from './types'
import useDialogFocus from './useDialogFocus'
import TrackSearch from './TrackSearch'
import { GlassButton } from './components/liquid-glass/glass-button'
import { Button } from '@ui-sdk/react/button'

interface Peer { id: string; name: string; host: string; port: number }
interface Candidate extends Peer { fingerprint: string }
interface NetworkStatus { enabled: boolean; port: number | null; name: string; addresses: string[]; fingerprint: string | null; code: string | null; allow_controls: boolean; clients: { id: string; name: string }[]; peers: Peer[] }
const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const time = (seconds: number): string => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, '0')}`
const fingerprint = (value: string): string => value.match(/.{1,8}/g)?.join(' ') || value

function RemoteCover({ track }: { track: Track }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [track.remote, track.playlist, track.file])
  return <div className="cover">{failed ? <Music2 size={18} /> : <img src={trackUrl(track, 'art')} alt="" loading="lazy" onError={() => setFailed(true)} />}</div>
}

function NetworkNameDialog({ initialName, onClose, onSave }: { initialName: string; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(initialName)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useDialogFocus<HTMLFormElement>(onClose)
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(() => { nameInput.current?.focus(); nameInput.current?.select() }, [])
  return <div className="overlay playlist-create-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <form ref={dialog} tabIndex={-1} className="dialog playlist-create-dialog" role="dialog" aria-modal="true" aria-labelledby="network-name-title" aria-describedby="network-name-description" onSubmit={async event => { event.preventDefault(); if (!name.trim() || busy) return; setBusy(true); setError(''); try { await onSave(name.trim()) } catch (failure) { setError(errorMessage(failure)); setBusy(false) } }}>
      <GlassButton size="sm" material="tinted" type="button" className="dialog-close" onClick={onClose} disabled={busy} aria-label="Close">×</GlassButton>
      <div className="playlist-create-icon"><Computer size={27} strokeWidth={1.7} /></div>
      <span className="eyebrow">LOCAL NETWORK</span>
      <h2 id="network-name-title">Name this computer</h2>
      <p className="muted" id="network-name-description">Paired computers will see this name when you share your music.</p>
      <label className="field" htmlFor="network-device-name">Computer name</label>
      <input id="network-device-name" ref={nameInput} className="playlist-create-input" value={name} onChange={event => setName(event.target.value)} maxLength={120} autoComplete="off" required />
      {error && <p className="playlist-create-error" role="alert">{error}</p>}
      <div className="playlist-create-actions"><GlassButton size="sm" material="tinted" className="secondary" type="button" onClick={onClose} disabled={busy}>Cancel</GlassButton><GlassButton size="sm" material="tinted" className="primary" type="submit" disabled={busy || !name.trim()}>{busy ? 'Saving…' : 'Save name'}</GlassButton></div>
    </form>
  </div>
}

export default function Network({ onPlay, onQueue, onRemoteTracks, activeTrack, isPlaying }: { onPlay: (track: Track, selection: string) => void; onQueue: (track: Track) => void; onRemoteTracks: (tracks: Track[]) => void; activeTrack: Track | null; isPlaying: boolean }) {
  const [status, setStatus] = useState<NetworkStatus | null>(null)
  const [devices, setDevices] = useState<Candidate[]>([])
  const [host, setHost] = useState('')
  const [port, setPort] = useState('')
  const [candidate, setCandidate] = useState<Candidate | null>(null)
  const [code, setCode] = useState('')
  const [verified, setVerified] = useState(false)
  const [openPeer, setOpenPeer] = useState<Peer | null>(null)
  const [remoteLibrary, setRemoteLibrary] = useState<Library | null>(null)
  const [remotePlayback, setRemotePlayback] = useState<PlaybackStatus | null>(null)
  const [playbackError, setPlaybackError] = useState('')
  const [selectedPlaylist, setSelectedPlaylist] = useState('all')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [renaming, setRenaming] = useState(false)
  useEffect(() => setQuery(''), [selectedPlaylist, openPeer?.id])

  const refresh = async () => setStatus(await api<NetworkStatus>('/api/network/status'))
  useEffect(() => {
    void refresh().catch(e => setError(errorMessage(e)))
    const timer = setInterval(() => { void refresh().catch(() => undefined) }, 5000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!openPeer) return
    const read = () => { void api<PlaybackStatus>(`/api/network/peers/${encodeURIComponent(openPeer.id)}/playback`).then(data => { setRemotePlayback(data); setPlaybackError('') }).catch(e => { setRemotePlayback(null); setPlaybackError(errorMessage(e)) }) }
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [openPeer?.id])

  async function action(name: string, run: () => Promise<void>) {
    setBusy(name); setError('')
    try { await run() } catch (e) { setError(errorMessage(e)) } finally { setBusy('') }
  }

  const discover = () => action('discover', async () => { const result = await api<{ devices: Candidate[] }>('/api/network/discover'); setDevices(result.devices); await refresh() })
  const rename = async (title: string) => { setBusy('rename'); try { setStatus(await api<NetworkStatus>('/api/network/name', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title }) })); setRenaming(false) } finally { setBusy('') } }
  const inspect = (address: string, number: number) => action('inspect', async () => {
    const result = await api<Candidate>('/api/network/inspect', json({ host: address, port: number }))
    setCandidate(result); setVerified(false); setCode('')
  })
  const connect = () => action('connect', async () => {
    if (!candidate) return
    const peer = await api<Peer>('/api/network/connect', json({ host: candidate.host, port: candidate.port, fingerprint: candidate.fingerprint, code }))
    setCandidate(null); setCode(''); setVerified(false)
    await refresh(); await open(peer)
  })
  const open = async (peer: Peer) => {
    setOpenPeer(peer); setRemoteLibrary(null); setRemotePlayback(null); setPlaybackError(''); setSelectedPlaylist('all'); setQuery('')
    const catalog = await api<Library>(`/api/network/peers/${encodeURIComponent(peer.id)}/library`)
    const marked = { playlists: catalog.playlists.map(item => ({ ...item, tracks: item.tracks.map(track => ({ ...track, remote: peer.id })) })), singles: catalog.singles.map(track => ({ ...track, remote: peer.id })), preferences: catalog.preferences || { title: 'Library' } }
    setRemoteLibrary(marked)
    onRemoteTracks([...marked.singles, ...marked.playlists.flatMap(item => item.tracks)])
  }
  const control = (actionName: RemoteControlAction, value?: number) => action('control', async () => {
    if (!openPeer) return
    await api(`/api/network/peers/${encodeURIComponent(openPeer.id)}/control`, json({ action: actionName, value }))
  })
  const tracks = useMemo(() => remoteLibrary
    ? selectedPlaylist === 'all' ? remoteLibrary.singles
      : remoteLibrary.playlists.find(item => item.id === selectedPlaylist)?.tracks || []
    : [], [remoteLibrary, selectedPlaylist])
  const filtered = tracks.filter(track => `${track.title} ${track.artist}`.toLowerCase().includes(query.toLowerCase()))

  return <div className="network-page">
    <div className="network-heading"><span className="eyebrow">MUSIC ACROSS COMPUTERS</span><h1>Local Network</h1><p>Listen to libraries on PCs connected to the same network. Tracks stay on the computer sharing them.</p></div>
    {error && <div className="network-alert"><CircleAlert size={17} />{error}<GlassButton asChild size="sm" material="tinted"><button onClick={() => setError('')} aria-label="Close">×</button></GlassButton></div>}
    {openPeer && <section className="network-panel network-library"><div className="network-panel-head"><div className="network-symbol"><Headphones size={24} /></div><div><span className="eyebrow">ON THE NETWORK · {openPeer.name}</span><h2>{openPeer.name}'s player</h2><p>{remoteLibrary ? `${tracks.length} tracks available to stream` : busy === 'open' || busy === 'reload' || busy === 'connect' ? 'Loading library…' : 'Library unavailable. Select Refresh.'}</p></div><GlassButton asChild size="sm" material="tinted"><button className="secondary" disabled={!!busy} onClick={() => action('reload', () => open(openPeer))}><RefreshCw size={16} /> Refresh</button></GlassButton></div><RemotePlaybackPanel peerId={openPeer.id} peerName={openPeer.name} status={remotePlayback} error={playbackError} busy={!!busy} onControl={control} /><details className="network-browse"><summary>Listen on this PC · Browse shared library</summary>{remoteLibrary && <><div className="network-playlists"><GlassButton asChild size="sm" material="tinted"><button className={selectedPlaylist === 'all' ? 'selected' : ''} onClick={() => setSelectedPlaylist('all')}>All tracks</button></GlassButton>{remoteLibrary.playlists.map(item => <GlassButton key={item.id} asChild size="sm" material="tinted"><button className={selectedPlaylist === item.id ? 'selected' : ''} onClick={() => setSelectedPlaylist(item.id)}>{item.cover_version ? <img src={apiUrl(`/api/network/peers/${encodeURIComponent(openPeer.id)}/cover/${encodeURIComponent(item.id)}`)} alt="" /> : <Music2 size={18} />}{item.titolo}</button></GlassButton>)}</div><div className="network-search-wrap"><TrackSearch key={`${openPeer.id}-${selectedPlaylist}`} tracks={tracks} onQueryChange={setQuery} onPlay={track => onPlay(track, selectedPlaylist)} label="Search shared tracks or artists" /></div>{filtered.length ? <div className="track-table"><div className="track-head"><span>#</span><span>Title</span><span>Artist</span><span>Duration</span><span>Availability</span><span /></div>{filtered.map((track, index) => { const playingHere = isPlaying && !!activeTrack && trackKey(activeTrack) === trackKey(track); return <div className={`track-row ${playingHere ? 'is-playing' : ''}`} key={trackKey(track)} aria-current={playingHere ? 'true' : undefined} onDoubleClick={() => onPlay(track, selectedPlaylist)}><span className="number">{playingHere ? <Volume2 size={16} aria-label="Now playing" /> : index + 1}</span><div className="track-title"><RemoteCover track={track} /><Button onClick={() => onPlay(track, selectedPlaylist)}>{track.title}</Button></div><span className="artist">{track.artist || '—'}</span><span>{time(track.duration)}</span><span className="available"><Check size={15} /> On network</span><span className="row-actions"><Button className="row-action" onClick={() => onQueue(track)} aria-label={`Add ${track.title} to queue`} title="Add to queue"><ListPlus size={17} /></Button><Button className="row-action" onClick={() => onPlay(track, selectedPlaylist)} aria-label={`Play ${track.title}`}><Play size={16} /></Button></span></div> })}</div> : <p className="network-hint">No tracks in this selection.</p>}</>}</details></section>}
    <section className="network-panel"><div className="network-panel-head"><div className="network-symbol"><Computer size={24} /></div><div><h2>This PC</h2><p>{status?.name || 'Loading…'}</p></div><GlassButton asChild size="sm" material="tinted"><button className="network-text-button" disabled={!status || !!busy} onClick={() => setRenaming(true)}>Rename</button></GlassButton><GlassButton asChild size="sm" material="tinted"><button className={status?.enabled ? 'secondary' : 'primary'} disabled={!status || !!busy} onClick={() => action('share', async () => setStatus(await api<NetworkStatus>(status?.enabled ? '/api/network/stop' : '/api/network/start', { method: 'POST' })))}>{status?.enabled ? <><WifiOff size={16} /> Stop sharing</> : <><Wifi size={16} /> Share library</>}</button></GlassButton></div>
      {status?.enabled ? <div className="network-sharing"><p><span className="status-dot" /> Library shared · {status.addresses[0] ? `${status.addresses[0]}:${status.port}` : `port ${status.port}`}</p>{status.addresses.length > 1 && <details className="network-other-addresses"><summary>Other network addresses</summary>{status.addresses.slice(1).map(address => <span key={address}>{address}:{status.port}</span>)}</details>}<label className="network-control-permission"><input type="checkbox" checked={status.allow_controls} onChange={event => { const enabled = event.target.checked; void action('controls', async () => setStatus(await api<NetworkStatus>('/api/network/controls', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled }) }))) }} /> Allow paired computers to control playback</label><div className="network-pair"><GlassButton asChild size="sm" material="tinted"><button className="secondary" disabled={!!busy} onClick={() => action('code', async () => setStatus(await api<NetworkStatus>('/api/network/code', { method: 'POST' })))}>Generate pairing code</button></GlassButton>{status.code && <strong className="pair-code">{status.code} <small>valid for 5 minutes, one use</small></strong>}</div><p className="network-fingerprint"><ShieldCheck size={16} /> Fingerprint to compare on the other PC: <code>{fingerprint(status.fingerprint || '')}</code></p>{status.clients.length > 0 && <div className="network-clients"><h3>Authorized devices</h3>{status.clients.map(client => <div key={client.id}><span>{client.name}</span><GlassButton asChild size="sm" material="tinted"><button onClick={() => action('revoke', async () => setStatus(await api<NetworkStatus>(`/api/network/clients/${encodeURIComponent(client.id)}`, { method: 'DELETE' })))}>Revoke</button></GlassButton></div>)}</div>}</div> : <p className="network-hint">Your library is private. Turn on sharing only when you want to listen from another PC.</p>}
    </section>

    <section className="network-panel"><div className="network-panel-head"><div className="network-symbol"><Wifi size={24} /></div><div><h2>Computers on the network</h2><p>Open a paired PC or search for one nearby.</p></div><GlassButton asChild size="sm" material="tinted"><button className="secondary" disabled={!!busy} onClick={discover}><RefreshCw size={16} /> {busy === 'discover' ? 'Searching…' : 'Search'}</button></GlassButton></div>
      <div className="network-devices">{status?.peers.map(peer => <div className="network-device" key={peer.id}><Computer size={20} /><div><strong>{peer.name}</strong><span>{peer.host}:{peer.port} · Paired</span></div><GlassButton asChild size="sm" material="tinted"><button className="primary" disabled={!!busy} onClick={() => action('open', () => open(peer))}>Open</button></GlassButton><GlassButton asChild size="sm" material="tinted"><button className="network-text-button" onClick={() => action('forget', async () => { setStatus(await api<NetworkStatus>(`/api/network/peers/${encodeURIComponent(peer.id)}`, { method: 'DELETE' })); if (openPeer?.id === peer.id) { setOpenPeer(null); setRemoteLibrary(null); onRemoteTracks([]) } })}>Remove</button></GlassButton></div>)}{devices.filter(device => !status?.peers.some(peer => peer.id === device.id)).map(device => <div className="network-device" key={device.id}><Computer size={20} /><div><strong>{device.name}</strong><span>{device.host}:{device.port} · Not paired</span></div><GlassButton asChild size="sm" material="tinted"><button className="secondary" disabled={!!busy} onClick={() => inspect(device.host, device.port)}>Connect</button></GlassButton></div>)}{!status?.peers.length && !devices.length && <p className="network-hint">No computers found. Select Search or enter the address shown on the other PC.</p>}</div>
      <form className="network-manual" onSubmit={(event: FormEvent) => { event.preventDefault(); void inspect(host.trim(), Number(port)) }}><Link2 size={17} /><label>IP address<input value={host} onChange={e => setHost(e.target.value)} placeholder="192.168.1.10" required /></label><label>Port<input value={port} onChange={e => setPort(e.target.value)} inputMode="numeric" placeholder="54321" required /></label><GlassButton asChild size="sm" material="tinted"><button className="secondary" disabled={!!busy} type="submit">Connect</button></GlassButton></form>
    </section>

    {candidate && <section className="network-panel network-confirm"><h2>Pair with {candidate.name}</h2><p>Compare this fingerprint with the one shown in the sharing PC's Local Network section.</p><code>{fingerprint(candidate.fingerprint)}</code><label className="network-checkbox"><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} /> The fingerprints match</label><label className="network-code-input">Code shown on the other PC<input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" maxLength={6} placeholder="000000" /></label><div className="network-confirm-actions"><GlassButton asChild size="sm" material="tinted"><button className="primary" disabled={!verified || code.length !== 6 || !!busy} onClick={connect}>Pair PC</button></GlassButton><GlassButton asChild size="sm" material="tinted"><button className="secondary" onClick={() => setCandidate(null)}>Cancel</button></GlassButton></div></section>}
    {renaming && status && <NetworkNameDialog initialName={status.name} onClose={() => setRenaming(false)} onSave={rename} />}

  </div>
}
