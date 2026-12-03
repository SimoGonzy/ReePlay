import type { Library, Track } from './types'

export type PlaybackSource =
  | { kind: 'library' }
  | { kind: 'playlist'; id: string }
  | { kind: 'remote'; peer: string; playlist: string | null }

export function tracksForSource(source: PlaybackSource, library: Library, remoteTracks: Track[]): Track[] {
  if (source.kind === 'playlist') return library.playlists.find(item => item.id === source.id)?.tracks || []
  if (source.kind === 'remote') return remoteTracks.filter(track => track.remote === source.peer && (!source.playlist || track.playlist === source.playlist))
  return [...library.singles, ...library.playlists.flatMap(item => item.tracks)]
}

export function createPlaybackOrder(keys: string[], active: string | null, shuffle: boolean, random: () => number = Math.random): string[] {
  if (!shuffle || keys.length < 2) return [...keys]
  const remaining = keys.filter(key => key !== active)
  for (let index = remaining.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[remaining[index], remaining[other]] = [remaining[other], remaining[index]]
  }
  return active && keys.includes(active) ? [active, ...remaining] : remaining
}

export function adjacentTrack(order: string[], active: string | null, direction: -1 | 1, loop: boolean): string | null {
  const index = order.indexOf(active || '')
  if (index < 0) return null
  const next = index + direction
  if (next >= 0 && next < order.length) return order[next]
  return loop ? order[(next + order.length) % order.length] : null
}
