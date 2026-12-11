import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Accessibility, Check, ChevronDown, ChevronUp, CircleAlert, Copy, Download, FolderPlus, Home, Info, Link2, ListMusic, ListPlus, MoreVertical, Music2, Palette, Pencil, Play, Plus, Search, Share2, Trash2, Volume2, Wifi } from 'lucide-react'
import Player from './Player'
import Network from './Network'
import { api, apiUrl, errorMessage } from './backend'
import { tracksForSource, type PlaybackSource } from './playback'
import { trackKey } from './tracks'
import type { ImportJob, Library, Playlist, Status, Theme, ThemeColor, Track } from './types'
import { GlassButton } from './components/liquid-glass/glass-button'
import { GlassInput } from './components/liquid-glass/glass-input'
import { GlassTabs } from './components/liquid-glass/glass-tabs'
import useDialogFocus from './useDialogFocus'

const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const time = (seconds?: number): string => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, '0')}`
const fileSize = (bytes: number): string => bytes === 0 ? '0 B' : bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.ceil(bytes / 1024))} KB`
const key = trackKey
const themes: Theme[] = [{ id: 'dark', name: 'Dark', style: 'flat' }, { id: 'retro', name: 'Graphite 90', style: 'flat' }, { id: 'vaporwave', name: 'Vaporwave', style: 'flat' }, { id: 'memphis', name: 'Memphis Shapes', style: 'flat' }, { id: 'aero', name: 'Stereo 2000', style: 'glossy' }, { id: 'sunset', name: 'Coastal Sunset', style: 'flat' }]
const themeAccents: Record<string, string> = { dark: '#2785f6', retro: '#5bd7c1', vaporwave: '#ec78bf', memphis: '#ffd063', aero: '#60d8f0', sunset: '#f08299' }
const usesDarkGlass = (theme: Theme): boolean => {
  const background = theme.colors?.bg
  if (background && /^#[0-9a-f]{6}$/i.test(background)) {
    const red = parseInt(background.slice(1, 3), 16)
    const green = parseInt(background.slice(3, 5), 16)
    const blue = parseInt(background.slice(5, 7), 16)
    return red * 0.2126 + green * 0.7152 + blue * 0.0722 < 150
  }
  return !['aero', 'memphis'].includes(theme.id)
}
const colors: ThemeColor[] = ['bg', 'sidebar', 'surface', 'text', 'muted', 'border', 'accent', 'accent_text', 'selected', 'row_alt', 'player', 'danger', 'positive']

function Cover({ track, playlist, libraryCoverVersion, large = false }: { track?: Track; playlist?: Playlist; libraryCoverVersion?: number | null; large?: boolean }) {
  const [failed, setFailed] = useState(false)
  const url = playlist?.cover_version ? apiUrl(`/api/playlists/${encodeURIComponent(playlist.id)}/cover?v=${playlist.cover_version}`) : libraryCoverVersion ? apiUrl(`/api/library/cover?v=${libraryCoverVersion}`) : track ? apiUrl(`/api/art/${encodeURIComponent(track.playlist || '_singles')}/${encodeURIComponent(track.file)}`) : null
  useEffect(() => setFailed(false), [url])
  return <div className={`cover ${large ? 'cover-large' : ''}`}>{url && !failed ? <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} /> : <Music2 size={large ? 40 : 19} />}</div>
}

function JobsDock({ jobs, onDownload, dismissed, onDismiss }: { jobs: ImportJob[]; onDownload: (id: string) => Promise<void>; dismissed: string[]; onDismiss: (id: string) => void }) {
  const [collapsed, setCollapsed] = useState(false)
  const visible = jobs.filter(job => !dismissed.includes(job.id))
  if (!visible.length) return null
  return <aside className="jobs-dock"><button className="jobs-heading" onClick={() => setCollapsed(!collapsed)}><Download size={17} /><strong>Imports</strong><span>{visible.filter(job => ['searching', 'downloading'].includes(job.state)).length || visible.length}</span>{collapsed ? <ChevronUp size={17} /> : <ChevronDown size={17} />}</button>{!collapsed && <div className="jobs-list">{visible.map(job => { const pct = job.progress?.total_bytes ? Math.min(100, 100 * (job.progress.bytes || 0) / job.progress.total_bytes) : null; return <section className="job" key={job.id}><div className="job-title"><strong>{job.title || 'Searching for tracks'}</strong>{!['searching', 'downloading'].includes(job.state) && <button onClick={() => onDismiss(job.id)} aria-label="Dismiss">×</button>}</div><p>{job.state === 'searching' ? `${job.searched} of ${job.total || '…'} checked` : job.state === 'downloading' ? `${job.downloaded} of ${job.found} downloaded · ${job.current || 'Preparing…'}` : job.state === 'ready' ? `${job.found} found out of ${job.total}` : job.state === 'done' ? `${job.downloaded} downloaded · ${job.failed.length} failed` : job.error}</p>{['searching', 'downloading'].includes(job.state) && <div className="progress-track"><div style={{ width: `${job.state === 'searching' ? (job.total ? 100 * job.searched / job.total : 4) : (pct ?? 4)}%` }} /></div>}{job.state === 'downloading' && <small>{pct == null ? 'Waiting for size…' : `${Math.round(pct)}% · ${Math.round((job.progress.bytes || 0) / 1048576)} MB`}{job.progress?.eta_seconds != null ? ` · about ${time(job.progress.eta_seconds)} remaining` : ''}</small>}{job.state === 'ready' && <><button className="primary job-action" disabled={!job.found} onClick={() => onDownload(job.id)}>Download {job.found} tracks</button>{job.estimated_bytes && <small>About {Math.round(job.estimated_bytes / 1048576)} MB</small>}</>}{job.missing?.length > 0 && <details><summary>{job.missing.length} not found</summary><ul>{job.missing.map((item, index) => <li key={index}>{item}</li>)}</ul></details>}{job.failed?.length > 0 && <details><summary>{job.failed.length} failed downloads</summary><ul>{job.failed.map((item, index) => <li key={index}>{item}</li>)}</ul></details>}</section> })}</div>}</aside>
}

function TransferDialog({ track, playlists, onClose, onSubmit }: { track: Track; playlists: Playlist[]; onClose: () => void; onSubmit: (track: Track, destination: string, newTitle: string, move: boolean) => Promise<void> }) {
  const [destination, setDestination] = useState(playlists.find(item => item.id !== track.playlist)?.id || '__new')
  const [newTitle, setNewTitle] = useState('')
  const [move, setMove] = useState(false)
  const [busy, setBusy] = useState(false)
  const dialog = useDialogFocus<HTMLFormElement>(onClose)
  return <div className="overlay"><form ref={dialog} tabIndex={-1} className="dialog" role="dialog" aria-modal="true" aria-labelledby="organize-title" onSubmit={async e => { e.preventDefault(); setBusy(true); try { await onSubmit(track, destination, newTitle, destination === '_singles' ? true : move) } finally { setBusy(false) } }}><button type="button" className="dialog-close" onClick={onClose} aria-label="Close">×</button><FolderPlus size={25} className="dialog-icon" /><h2 id="organize-title">Organize track</h2><p className="muted">{track.artist ? `${track.artist} · ` : ''}{track.title}</p><label className="field">Destination<select value={destination} onChange={e => setDestination(e.target.value)}>{playlists.filter(item => item.id !== track.playlist).map(item => <option key={item.id} value={item.id}>{item.titolo}</option>)}{track.playlist && <option value="_singles">Remove from this playlist</option>}<option value="__new">+ New playlist</option></select></label>{destination === '__new' && <label className="field">New playlist name<input value={newTitle} onChange={e => setNewTitle(e.target.value)} required maxLength={120} placeholder="My playlist" /></label>}{destination !== '_singles' && track.playlist && <div className="choice"><label><input type="radio" checked={!move} onChange={() => setMove(false)} /> Add to both</label><label><input type="radio" checked={move} onChange={() => setMove(true)} /> Move reference</label></div>}<p className="muted">Playlists reference one file in your Library. Adding it uses no extra audio space.</p><button className="primary full" disabled={busy || (destination === '__new' && !newTitle.trim())} type="submit">{busy ? 'Saving…' : destination === '_singles' ? 'Remove from playlist' : move ? 'Move to playlist' : 'Add to playlist'}</button></form></div>
}

function NewPlaylistDialog({ onClose, onCreate }: { onClose: () => void; onCreate: (title: string) => Promise<void> }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useDialogFocus<HTMLFormElement>(onClose)
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(() => { nameInput.current?.focus() }, [])
  return <div className="overlay playlist-create-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <form ref={dialog} tabIndex={-1} className="dialog playlist-create-dialog" role="dialog" aria-modal="true" aria-labelledby="new-playlist-title" aria-describedby="new-playlist-description" onSubmit={async event => { event.preventDefault(); if (!title.trim() || busy) return; setBusy(true); setError(''); try { await onCreate(title.trim()) } catch (failure) { setError(errorMessage(failure)); setBusy(false) } }}>
      <button type="button" className="dialog-close" onClick={onClose} disabled={busy} aria-label="Close">×</button>
      <div className="playlist-create-icon"><FolderPlus size={27} strokeWidth={1.7} /></div>
      <span className="eyebrow">YOUR COLLECTION</span>
      <h2 id="new-playlist-title">New playlist</h2>
      <p className="muted" id="new-playlist-description">Give it a name. You can add songs and choose a cover whenever you like.</p>
      <label className="field" htmlFor="new-playlist-name">Playlist name</label>
      <input id="new-playlist-name" ref={nameInput} className="playlist-create-input" value={title} onChange={event => setTitle(event.target.value)} maxLength={120} placeholder="For the good days" autoComplete="off" required />
      {error && <p className="playlist-create-error" role="alert">{error}</p>}
      <div className="playlist-create-actions"><button className="secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="primary" type="submit" disabled={busy || !title.trim()}>{busy ? 'Creating…' : 'Create playlist'}</button></div>
    </form>
  </div>
}

function PlaylistEditor({ playlist, onClose, onSave }: { playlist: Playlist; onClose: () => void; onSave: (playlist: Playlist, title: string, file: File | null) => Promise<void> }) {
  const [title, setTitle] = useState(playlist.titolo)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const dialog = useDialogFocus<HTMLFormElement>(onClose)
  return <div className="overlay"><form ref={dialog} tabIndex={-1} className="dialog" role="dialog" aria-modal="true" aria-labelledby="edit-playlist-title" onSubmit={async e => { e.preventDefault(); setBusy(true); try { await onSave(playlist, title, file) } finally { setBusy(false) } }}><button type="button" className="dialog-close" onClick={onClose} aria-label="Close">×</button><Pencil size={24} className="dialog-icon" /><h2 id="edit-playlist-title">Edit playlist</h2><label className="field">Name<input value={title} onChange={e => setTitle(e.target.value)} required maxLength={120} /></label><label className="field">PNG, JPEG or WebP cover (up to 4 MB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setFile(e.target.files?.[0] || null)} /></label><p className="muted">The track folder keeps its current name.</p><button className="primary full" disabled={busy || !title.trim()} type="submit">{busy ? 'Saving…' : 'Save changes'}</button></form></div>
}

function LibraryEditor({ title, onClose, onSave }: { title: string; onClose: () => void; onSave: (title: string, file: File | null) => Promise<void> }) {
  const [name, setName] = useState(title)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const dialog = useDialogFocus<HTMLFormElement>(onClose)
  return <div className="overlay"><form ref={dialog} tabIndex={-1} className="dialog" role="dialog" aria-modal="true" aria-labelledby="edit-library-title" onSubmit={async event => { event.preventDefault(); setBusy(true); try { await onSave(name, file) } finally { setBusy(false) } }}><button type="button" className="dialog-close" onClick={onClose} aria-label="Close">×</button><Pencil size={24} className="dialog-icon" /><h2 id="edit-library-title">Edit library</h2><label className="field">Name<input value={name} onChange={event => setName(event.target.value)} required maxLength={120} /></label><label className="field">PNG, JPEG or WebP cover (up to 4 MB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => setFile(event.target.files?.[0] || null)} /></label><p className="muted">This changes the library heading and cover, not your audio files.</p><button className="primary full" disabled={busy || !name.trim()} type="submit">{busy ? 'Saving…' : 'Save changes'}</button></form></div>
}

function ShareDialog({ title, busy, onClose, onShare }: { title: string; busy: boolean; onClose: () => void; onShare: (mode: 'formatted' | 'audio_only') => void }) {
  const dialog = useDialogFocus<HTMLDivElement>(onClose)
  return <div className="overlay"><div ref={dialog} tabIndex={-1} className="dialog" role="dialog" aria-modal="true" aria-labelledby="share-title"><button className="dialog-close" onClick={onClose} aria-label="Close">×</button><Share2 size={24} className="dialog-icon" /><h2 id="share-title">Share {title}</h2><p className="muted">Choose what the ZIP archive contains. Both options copy the original MP3 bytes without changing audio quality.</p><div className="share-choices"><button className="secondary" disabled={busy} onClick={() => onShare('formatted')}><strong>ReePlay format</strong><span>Audio, playlist references, metadata and cover. Use it to move a playlist to another ReePlay installation.</span></button><button className="secondary" disabled={busy} onClick={() => onShare('audio_only')}><strong>Audio files only</strong><span>MP3 files named by song title, ready for other players. No JSON or playlist metadata.</span></button></div>{busy && <p className="muted" role="status">Creating ZIP…</p>}</div></div>
}

function PlaylistPropertiesDialog({ title, info, size, onClose }: { title: string; info: Record<string, unknown>; size: number; onClose: () => void }) {
  const dialog = useDialogFocus<HTMLDivElement>(onClose)
  const labels: Record<string, string> = { titolo: 'Title', numero_canzoni: 'Tracks', lunghezza_minuti: 'Length (minutes)', link_spotify: 'Spotify link' }
  return <div className="overlay"><div ref={dialog} tabIndex={-1} className="dialog" role="dialog" aria-modal="true" aria-labelledby="properties-title"><button className="dialog-close" onClick={onClose} aria-label="Close">×</button><Info size={24} className="dialog-icon" /><h2 id="properties-title">{title} · Properties</h2><dl className="properties-list">{Object.entries(info).filter(([field]) => field !== 'tracks').map(([field, value]) => <div key={field}><dt>{labels[field] || field.replaceAll('_', ' ')}</dt><dd>{value == null || value === '' ? '—' : String(value)}</dd></div>)}<div><dt>Audio size</dt><dd>{fileSize(size)}</dd></div></dl></div></div>
}

function RemoveTrackDialog({ track, fromPlaylist, onClose, onRemove }: { track: Track; fromPlaylist: boolean; onClose: () => void; onRemove: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const dialog = useDialogFocus<HTMLDivElement>(onClose)
  return <div className="overlay"><div ref={dialog} tabIndex={-1} className="dialog" role="dialog" aria-modal="true" aria-labelledby="remove-track-title"><button className="dialog-close" onClick={onClose} aria-label="Close">×</button><Trash2 size={24} className="dialog-icon" /><h2 id="remove-track-title">Remove “{track.title}”?</h2><p className="muted">{fromPlaylist ? 'Only this playlist reference will be removed. The audio stays in your Library and other playlists.' : 'The audio file will be deleted from your Library and removed from every playlist.'}</p><div className="queue-choice"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary danger-action" disabled={busy} onClick={async () => { setBusy(true); try { await onRemove() } finally { setBusy(false) } }}>{busy ? 'Removing…' : 'Remove'}</button></div></div></div>
}

type ContextTarget = { kind: 'track'; track: Track; x: number; y: number } | { kind: 'playlist'; playlist: Playlist; x: number; y: number }

function ContextMenu({ target, onClose, actions }: { target: ContextTarget; onClose: () => void; actions: { label: string; run: () => void; danger?: boolean }[] }) {
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    menu.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const dismiss = (event: MouseEvent) => { if (!menu.current?.contains(event.target as Node)) onClose() }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }
    document.addEventListener('mousedown', dismiss)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', dismiss); document.removeEventListener('keydown', key) }
  }, [onClose])
  return <div ref={menu} className="context-menu" role="menu" style={{ left: Math.max(8, Math.min(target.x, window.innerWidth - 230)), top: Math.max(8, Math.min(target.y, window.innerHeight - actions.length * 38 - 20)) }}>{actions.map(action => <button key={action.label} role="menuitem" className={action.danger ? 'context-danger' : ''} onClick={() => { onClose(); action.run() }}>{action.label}</button>)}</div>
}

function DeletePlaylistDialog({ playlist, onClose, onDelete }: { playlist: Playlist; onClose: () => void; onDelete: (playlist: Playlist, keepTracks: boolean) => Promise<void> }) {
  const [keepTracks, setKeepTracks] = useState(true)
  const [busy, setBusy] = useState(false)
  const dialog = useDialogFocus<HTMLFormElement>(onClose)
  return <div className="overlay"><form ref={dialog} tabIndex={-1} className="dialog" role="dialog" aria-modal="true" aria-labelledby="delete-playlist-title" onSubmit={async event => { event.preventDefault(); setBusy(true); try { await onDelete(playlist, keepTracks) } finally { setBusy(false) } }}><button type="button" className="dialog-close" onClick={onClose} aria-label="Close">×</button><Trash2 size={24} className="dialog-icon" /><h2 id="delete-playlist-title">Delete playlist</h2><p className="muted">Choose what to do with the {playlist.tracks.length} tracks in “{playlist.titolo}”.</p><div className="delete-options"><label><input type="radio" name="delete-mode" checked={keepTracks} onChange={() => setKeepTracks(true)} /> Delete the playlist and keep its tracks in the Library</label><label><input type="radio" name="delete-mode" checked={!keepTracks} onChange={() => setKeepTracks(false)} /> Delete the playlist and its track files</label></div><button className="primary full danger-action" disabled={busy} type="submit">{busy ? 'Deleting…' : 'Confirm deletion'}</button></form></div>
}

function QueueChangeDialog({ count, onKeep, onClear, onClose }: { count: number; onKeep: () => void; onClear: () => void; onClose: () => void }) {
  const dialog = useDialogFocus<HTMLDivElement>(onClose)
  return <div className="overlay"><div ref={dialog} tabIndex={-1} className="dialog" role="dialog" aria-modal="true" aria-labelledby="queue-change-title"><h2 id="queue-change-title">Switch playback collection?</h2><p className="muted">You have {count} manually queued track{count === 1 ? '' : 's'}. Choose what happens to them.</p><div className="queue-choice"><button className="secondary" onClick={onKeep}>Keep queue</button><button className="primary" onClick={onClear}>Clear queue</button><button className="secondary" onClick={onClose}>Cancel</button></div></div></div>
}

function ThemePicker({ available, selected, onSelect }: { available: Theme[]; selected: string; onSelect: (id: string) => void }) {
  const picker = useRef<HTMLDetailsElement>(null)
  const current = available.find(item => item.id === selected)
  return <details className="theme-picker" ref={picker}><summary aria-label="Choose theme"><Palette size={18} /><span>{current?.name || 'Theme'}</span><ChevronDown size={15} /></summary><div className="theme-menu" aria-label="Available themes">{available.map(item => <button type="button" key={item.id} aria-pressed={item.id === selected} onClick={() => { onSelect(item.id); if (picker.current) picker.current.open = false }}><span className="theme-swatch" style={{ background: item.colors?.accent || themeAccents[item.id] || '#2785f6' }} /><span>{item.name}</span>{item.id === selected && <Check size={15} />}</button>)}</div></details>
}

function AccessibilityOptions() {
  const [large, setLarge] = useState(() => localStorage.getItem('reeplay-large-text') === 'true')
  const [contrast, setContrast] = useState(() => localStorage.getItem('reeplay-high-contrast') === 'true')
  const [motion, setMotion] = useState(() => localStorage.getItem('reeplay-reduced-motion') === 'true')
  useEffect(() => {
    document.documentElement.dataset.largeText = String(large)
    document.documentElement.dataset.highContrast = String(contrast)
    document.documentElement.dataset.reducedMotion = String(motion)
    localStorage.setItem('reeplay-large-text', String(large))
    localStorage.setItem('reeplay-high-contrast', String(contrast))
    localStorage.setItem('reeplay-reduced-motion', String(motion))
  }, [large, contrast, motion])
  return <details className="accessibility-picker"><summary><Accessibility size={18} /> Accessibility</summary><div><label><input type="checkbox" checked={large} onChange={event => setLarge(event.target.checked)} /> Larger text</label><label><input type="checkbox" checked={contrast} onChange={event => setContrast(event.target.checked)} /> Higher contrast</label><label><input type="checkbox" checked={motion} onChange={event => setMotion(event.target.checked)} /> Reduce motion</label><p>Keyboard: Space play/pause, N next, P previous, Q queue, S shuffle, L loop, ←/→ seek 5 seconds.</p></div></details>
}

export default function App() {
  const [library, setLibrary] = useState<Library>({ playlists: [], singles: [], preferences: { title: 'Your music' } })
  const [selected, setSelected] = useState('library')
  const [url, setUrl] = useState('')
  const [query, setQuery] = useState('')
  const [jobs, setJobs] = useState<ImportJob[]>([])
  const [dismissed, setDismissed] = useState<string[]>([])
  const [error, setError] = useState('')
  const [status, setStatus] = useState<Status | null>(null)
  const [activeTrack, setActiveTrack] = useState<Track | null>(null)
  const [manualQueue, setManualQueue] = useState<Track[]>([])
  const [pendingPlay, setPendingPlay] = useState<{ track: Track; source: PlaybackSource } | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playRequest, setPlayRequest] = useState(0)
  const [playbackSource, setPlaybackSource] = useState<PlaybackSource>({ kind: 'library' })
  const [remoteTracks, setRemoteTracks] = useState<Track[]>([])
  const [transfer, setTransfer] = useState<Track | null>(null)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Playlist | null>(null)
  const [editingLibrary, setEditingLibrary] = useState(false)
  const [deleting, setDeleting] = useState<Playlist | null>(null)
  const [removingTrack, setRemovingTrack] = useState<Track | null>(null)
  const [properties, setProperties] = useState<{ playlist: Playlist; info: Record<string, unknown>; size: number } | null>(null)
  const [shareTarget, setShareTarget] = useState<Playlist | null>(null)
  const [context, setContext] = useState<ContextTarget | null>(null)
  const [shareNotice, setShareNotice] = useState<{ name: string; path: string; size: number } | null>(null)
  const [sharing, setSharing] = useState(false)
  const [themeId, setThemeId] = useState(() => { const saved = localStorage.getItem('reeplay-theme'); if (saved) return saved; const previous = localStorage.getItem('musicapp-theme'); return previous && previous !== 'retro' && previous !== 'light' ? previous : 'dark' })
  const [plugins, setPlugins] = useState<Theme[] | null>(null)
  useEffect(() => setShareNotice(null), [selected])
  const lastDownloaded = useRef(0)
  const refresh = () => api<Library>('/api/library').then(setLibrary).catch(e => setError(errorMessage(e)))
  useEffect(() => {
    refresh(); api<Status>('/api/status').then(setStatus).catch(() => {}); api<{ plugins: Theme[] }>('/api/themes').then(data => setPlugins(data.plugins)).catch(() => setPlugins([]))
    const timer = setInterval(() => api<{ jobs: ImportJob[] }>('/api/jobs').then(data => { setJobs(data.jobs); const count = data.jobs.reduce((total, job) => total + job.downloaded, 0); if (count !== lastDownloaded.current) { lastDownloaded.current = count; refresh() } }).catch(() => {}), 1500)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (themeId.startsWith('plugin:') && plugins === null) return
    const theme = [...themes, ...(plugins || [])].find(item => item.id === themeId) || themes[0]
    const root = document.documentElement
    root.dataset.theme = theme.id.startsWith('plugin:') ? 'plugin' : theme.id
    root.dataset.style = theme.style
    root.classList.toggle('dark', usesDarkGlass(theme))
    for (const color of colors) {
      const variable = `--${color.replace('_', '-')}`
      if (theme.colors?.[color]) root.style.setProperty(variable, theme.colors[color])
      else root.style.removeProperty(variable)
    }
    localStorage.setItem('reeplay-theme', theme.id)
  }, [themeId, plugins])
  const playlist = library.playlists.find(item => item.id === selected)
  const allTracks = library.singles
  const playerTracks = useMemo(() => tracksForSource(playbackSource, library, remoteTracks), [playbackSource, library, remoteTracks])
  const active = activeTrack ? key(activeTrack) : null
  const sourceLabel = playbackSource.kind === 'playlist' ? library.playlists.find(item => item.id === playbackSource.id)?.titolo || 'playlist' : playbackSource.kind === 'remote' ? playbackSource.playlist || 'network library' : 'Library'
  const display = playlist ? playlist.tracks : allTracks
  const filtered = display.filter(track => `${track.title} ${track.artist}`.toLowerCase().includes(query.toLowerCase()))
  const startPlaying = (track: Track, source: PlaybackSource) => { setPlaybackSource(source); setActiveTrack(track); setPlayRequest(value => value + 1) }
  const requestPlaying = (track: Track, source: PlaybackSource) => {
    if (manualQueue.length && activeTrack && JSON.stringify(source) !== JSON.stringify(playbackSource)) setPendingPlay({ track, source })
    else startPlaying(track, source)
  }
  const playLocal = (track: Track) => requestPlaying(track, playlist ? { kind: 'playlist', id: playlist.id } : { kind: 'library' })
  const playRemote = (track: Track, selection: string) => { if (track.remote) requestPlaying(track, { kind: 'remote', peer: track.remote, playlist: selection === 'all' ? null : selection }) }
  const importLink = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); setError(''); try { const job = await api<ImportJob>('/api/preview', post({ url })); setJobs(items => [job, ...items]); setUrl('') } catch (failure) { setError(errorMessage(failure)) } }
  const createPlaylist = async (title: string) => { const created = await api<{ id: string }>('/api/playlists', post({ title })); await refresh(); setSelected(created.id); setCreating(false) }
  const submitTransfer = async (track: Track, destination: string, newTitle: string, move: boolean) => { try { let target = destination; if (target === '__new') target = (await api<{ id: string }>('/api/playlists', post({ title: newTitle }))).id; await api('/api/tracks/transfer', post({ source: track.playlist || '_singles', file: track.file, destination: target, move })); setTransfer(null); await refresh(); if (destination === '__new') setSelected(target) } catch (failure) { setError(errorMessage(failure)) } }
  const savePlaylist = async (item: Playlist, title: string, file: File | null) => { try { if (title.trim() !== item.titolo) await api(`/api/playlists/${encodeURIComponent(item.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title }) }); if (file) { if (file.size > 4 * 1024 * 1024) throw new Error('Choose an image up to 4 MB.'); await api(`/api/playlists/${encodeURIComponent(item.id)}/cover`, { method: 'PUT', body: file }) } setEditing(null); await refresh() } catch (failure) { setError(errorMessage(failure)) } }
  const saveLibrary = async (title: string, file: File | null) => { try { if (title.trim() !== library.preferences.title) await api('/api/library/preferences', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title }) }); if (file) { if (file.size > 4 * 1024 * 1024) throw new Error('Choose an image up to 4 MB.'); await api('/api/library/cover', { method: 'PUT', body: file }) } setEditingLibrary(false); await refresh() } catch (failure) { setError(errorMessage(failure)) } }
  const deletePlaylist = async (item: Playlist, keepTracks: boolean) => { try { await api(`/api/playlists/${encodeURIComponent(item.id)}?keep_tracks=${keepTracks}`, { method: 'DELETE' }); const updated = await api<Library>('/api/library'); setLibrary(updated); const present = new Set(updated.singles.map(key)); if (activeTrack && !activeTrack.remote && !present.has(key(activeTrack))) setActiveTrack(null); setManualQueue(items => items.filter(track => !!track.remote || present.has(key(track)))); if (playbackSource.kind === 'playlist' && playbackSource.id === item.id) setPlaybackSource({ kind: 'library' }); setDeleting(null); setShareNotice(null); setSelected('library') } catch (failure) { setError(errorMessage(failure)) } }
  const sharePlaylist = async (item: Playlist, mode: 'formatted' | 'audio_only') => { setSharing(true); setShareNotice(null); try { setShareNotice(await api<{ name: string; path: string; size: number }>(`/api/playlists/${encodeURIComponent(item.id)}/export?mode=${mode}`, { method: 'POST' })); setShareTarget(null) } catch (failure) { setError(errorMessage(failure)) } finally { setSharing(false) } }
  const showProperties = async (item: Playlist) => { try { const data = await api<{ info: Record<string, unknown>; size_bytes: number }>(`/api/playlists/${encodeURIComponent(item.id)}/properties`); setProperties({ playlist: item, info: data.info, size: data.size_bytes }) } catch (failure) { setError(errorMessage(failure)) } }
  const revealTrack = async (track: Track) => { try { await api('/api/reveal/track', post({ playlist: track.playlist || '_singles', file: track.file })) } catch (failure) { setError(errorMessage(failure)) } }
  const revealPlaylist = async (item: Playlist) => { try { await api(`/api/reveal/playlist/${encodeURIComponent(item.id)}`, { method: 'POST' }) } catch (failure) { setError(errorMessage(failure)) } }
  const removeTrack = async (track: Track) => { try { await api(`/api/tracks/${encodeURIComponent(track.playlist || '_singles')}/${encodeURIComponent(track.file)}`, { method: 'DELETE' }); if (!track.playlist) { if (activeTrack && key(activeTrack) === key(track)) setActiveTrack(null); setManualQueue(items => items.filter(item => key(item) !== key(track))) } setRemovingTrack(null); setShareNotice(null); await refresh() } catch (failure) { setError(errorMessage(failure)) } }
  const trackActions = (track: Track) => [
    { label: 'Add to playlist', run: () => setTransfer(track) },
    { label: 'Add to queue', run: () => setManualQueue(items => [...items, track]) },
    { label: track.playlist ? 'Remove from playlist' : 'Remove from Library', run: () => setRemovingTrack(track), danger: true },
    { label: 'Show in file manager', run: () => { void revealTrack(track) } },
  ]
  const playlistActions = (item: Playlist) => [
    { label: 'Open playlist', run: () => setSelected(item.id) },
    { label: 'Properties', run: () => { void showProperties(item) } },
    { label: 'Remove', run: () => setDeleting(item), danger: true },
    { label: 'Show in file manager', run: () => { void revealPlaylist(item) } },
  ]
  return <div className="app">
    <aside className="sidebar"><div className="brand"><img className="brand-wordmark" src="/images/reeplay-wordmark.svg" alt="ReePlay" /><small>LOCAL AUDIO SYSTEM</small></div><nav><GlassTabs aria-label="Main navigation" orientation="vertical" size="lg" className="sidebar-tabs" highlightClassName="bg-[var(--selected)]" value={selected === 'library' || selected === 'network' ? selected : null} onValueChange={setSelected} options={[{ value: 'library', label: 'Library', icon: <Home size={18} /> }, { value: 'network', label: 'Local Network', icon: <Wifi size={18} /> }]} /></nav><div className="sidebar-heading"><span>My playlists</span><GlassButton size="sm" material="tinted" className="sidebar-add bg-[var(--surface)] text-[var(--text)]" onClick={() => setCreating(true)} aria-label="Create playlist"><Plus size={17} /></GlassButton></div><div className="playlist-nav">{library.playlists.map(item => <button key={item.id} className={selected === item.id ? 'selected' : ''} onClick={() => setSelected(item.id)} onContextMenu={event => { event.preventDefault(); setContext({ kind: 'playlist', playlist: item, x: event.clientX, y: event.clientY }) }} onKeyDown={event => { if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) { event.preventDefault(); const rect = event.currentTarget.getBoundingClientRect(); setContext({ kind: 'playlist', playlist: item, x: rect.left + 20, y: rect.bottom }) } }} title={item.titolo}>{item.cover_version ? <img className="playlist-icon" src={apiUrl(`/api/playlists/${encodeURIComponent(item.id)}/cover?v=${item.cover_version}`)} alt="" /> : <ListMusic size={18} />}<span>{item.titolo}</span></button>)}</div><div className="sidebar-foot"><AccessibilityOptions /><ThemePicker available={[...themes, ...(plugins || [])]} selected={themeId} onSelect={setThemeId} />{status && <div className="status-line"><span className={`status-dot ${status.ffmpeg ? '' : 'missing'}`} />{status.ffmpeg ? 'Ready to download' : 'FFmpeg missing'}</div>}</div></aside>
    <div className="main"><form className="toolbar" onSubmit={importLink}><span className="toolbar-label">IMPORT A LINK</span><GlassInput className="toolbar-input w-full bg-[var(--surface)]" size="lg" material="tinted" start={<Link2 size={19} />} value={url} onValueChange={setUrl} placeholder="Paste a Spotify or YouTube link" aria-label="Spotify or YouTube link" clearable={false} /><GlassButton size="lg" material="tinted" className="bg-[var(--accent)] text-[var(--accent-text)]" disabled={!url.trim()} type="submit" icon={<Download size={17} />} iconPosition="start">Import</GlassButton></form>{error && <div className="error"><CircleAlert size={18} />{error}<button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}
      <div className="content">{selected === 'network' ? <Network onPlay={playRemote} onQueue={track => setManualQueue(items => [...items, track])} onRemoteTracks={setRemoteTracks} activeTrack={activeTrack} isPlaying={isPlaying} /> : <><header className={`content-head ${playlist ? 'is-playlist' : 'is-library'} ${!playlist && library.preferences.cover_version ? 'has-custom-cover' : ''}`}><div className="hero-cover"><Cover playlist={playlist} libraryCoverVersion={!playlist ? library.preferences.cover_version : null} large /></div><div className="collection-details"><span className="eyebrow">{playlist ? 'PLAYLIST' : 'LOCAL LIBRARY'}</span><h1>{playlist?.titolo || library.preferences.title}</h1><p>{playlist ? `${playlist.numero_canzoni} tracks · ${Math.round(playlist.lunghezza_minuti)} minutes` : `${allTracks.length} tracks on this device`}</p><div className="collection-actions">
  <GlassButton size="md" material="tinted" className="bg-[var(--accent)] text-[var(--accent-text)]" disabled={!display.length} onClick={() => playLocal(display[0])} icon={<Play size={16} fill="currentColor" />} iconPosition="start">Play</GlassButton>
  {playlist && <>
    <GlassButton size="md" material="tinted" className="bg-[var(--surface)] text-[var(--text)]" onClick={() => setEditing(playlist)} icon={<Pencil size={16} />} iconPosition="start">Edit</GlassButton>
    <GlassButton size="md" material="tinted" className="bg-[var(--surface)] text-[var(--text)]" onClick={() => setShareTarget(playlist)} icon={<Share2 size={16} />} iconPosition="start">Share</GlassButton>
    <GlassButton size="md" material="tinted" className="bg-[var(--surface)] text-[var(--danger)]" onClick={() => setDeleting(playlist)} icon={<Trash2 size={16} />} iconPosition="start">Delete</GlassButton>
  </>}{!playlist && <GlassButton size="md" material="tinted" className="bg-[var(--surface)] text-[var(--text)]" onClick={() => setEditingLibrary(true)} icon={<Pencil size={16} />} iconPosition="start">Edit library</GlassButton>}
</div></div></header>
{shareNotice && playlist && <div className="share-notice" role="status"><strong>{shareNotice.name} is ready</strong><span>Archive saved without audio re-encoding at:</span><code>{shareNotice.path}</code><button className="secondary" onClick={() => void navigator.clipboard.writeText(shareNotice.path).catch(() => setError("Could not copy the path."))}><Copy size={15} /> Copy path</button></div>}<div className="library-tools"><h2>{playlist ? 'Playlist tracks' : 'All tracks'}</h2><GlassInput className="library-search w-full bg-[var(--surface)]" size="md" material="tinted" start={<Search size={18} />} value={query} onValueChange={setQuery} placeholder="Search tracks or artists" aria-label="Search library" clearable={false} /></div>{filtered.length ? <div className="track-table local-tracks"><div className="track-head"><span>Title</span><span>Artist</span><span>Duration</span><span>Actions</span></div>{filtered.map(track => { const playingHere = isPlaying && active === key(track); return <div className={`track-row ${playingHere ? 'is-playing' : ''}`} key={key(track)} aria-current={playingHere ? 'true' : undefined} onDoubleClick={() => playLocal(track)} onContextMenu={event => { event.preventDefault(); setContext({ kind: 'track', track, x: event.clientX, y: event.clientY }) }} onKeyDown={event => { if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) { event.preventDefault(); const rect = event.currentTarget.getBoundingClientRect(); setContext({ kind: 'track', track, x: rect.left + 25, y: rect.bottom }) } }}><div className="track-title"><Cover track={track} /><button onClick={() => playLocal(track)}>{track.title}</button>{playingHere && <Volume2 className="playing-indicator" size={15} aria-label="Now playing" />}</div><span className="artist">{track.artist || '—'}</span><span className="track-duration">{time(track.duration)}</span><span className="row-actions"><button className="row-action" onClick={() => setManualQueue(items => [...items, track])} title="Add to queue" aria-label={`Add ${track.title} to queue`}><ListPlus size={18} /></button><button className="row-action" onClick={event => { const rect = event.currentTarget.getBoundingClientRect(); setContext({ kind: 'track', track, x: rect.right, y: rect.bottom }) }} title="Track actions" aria-label={`Actions for ${track.title}`}><MoreVertical size={18} /></button></span></div> })}</div> : <div className="empty"><Music2 size={40} /><h2>{query ? 'No results' : 'Your library is empty'}</h2><p>{query ? 'Try another title or artist.' : 'Paste a Spotify or YouTube link above to get started.'}</p></div>}</>}</div>
    </div><Player tracks={playerTracks} activeTrack={activeTrack} playRequest={playRequest} sourceLabel={sourceLabel} onTrackChange={setActiveTrack} onPlayingChange={setIsPlaying} manualQueue={manualQueue} setManualQueue={setManualQueue} /><JobsDock jobs={jobs} onDownload={async id => { try { await api(`/api/jobs/${id}/download`, { method: 'POST' }); setJobs((await api<{ jobs: ImportJob[] }>('/api/jobs')).jobs) } catch (failure) { setError(errorMessage(failure)) } }} dismissed={dismissed} onDismiss={id => setDismissed(items => [...items, id])} />{creating && <NewPlaylistDialog onClose={() => setCreating(false)} onCreate={createPlaylist} />}{context && <ContextMenu target={context} onClose={() => setContext(null)} actions={context.kind === 'track' ? trackActions(context.track) : playlistActions(context.playlist)} />}{transfer && <TransferDialog track={transfer} playlists={library.playlists} onClose={() => setTransfer(null)} onSubmit={submitTransfer} />}{editing && <PlaylistEditor playlist={editing} onClose={() => setEditing(null)} onSave={savePlaylist} />}{editingLibrary && <LibraryEditor title={library.preferences.title} onClose={() => setEditingLibrary(false)} onSave={saveLibrary} />}{deleting && <DeletePlaylistDialog playlist={deleting} onClose={() => setDeleting(null)} onDelete={deletePlaylist} />}{removingTrack && <RemoveTrackDialog track={removingTrack} fromPlaylist={!!removingTrack.playlist} onClose={() => setRemovingTrack(null)} onRemove={() => removeTrack(removingTrack)} />}{properties && <PlaylistPropertiesDialog title={properties.playlist.titolo} info={properties.info} size={properties.size} onClose={() => setProperties(null)} />}{shareTarget && <ShareDialog title={shareTarget.titolo} busy={sharing} onClose={() => setShareTarget(null)} onShare={mode => { void sharePlaylist(shareTarget, mode) }} />}{pendingPlay && <QueueChangeDialog count={manualQueue.length} onKeep={() => { startPlaying(pendingPlay.track, pendingPlay.source); setPendingPlay(null) }} onClear={() => { setManualQueue(() => []); startPlaying(pendingPlay.track, pendingPlay.source); setPendingPlay(null) }} onClose={() => setPendingPlay(null)} />}</div>
}
