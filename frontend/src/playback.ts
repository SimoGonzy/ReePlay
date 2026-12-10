import type { Library, Track } from './types'

export type PlaybackSource =
  | { kind: 'library' }
  | { kind: 'playlist'; id: string }
  | { kind: 'remote'; peer: string; playlist: string | null }

export function tracksForSource(source: PlaybackSource, library: Library, remoteTracks: Track[]): Track[] {
  if (source.kind === 'playlist') return library.playlists.find(item => item.id === source.id)?.tracks || []
  if (source.kind === 'remote') return remoteTracks.filter(track => track.remote === source.peer && (source.playlist ? track.playlist === source.playlist : !track.playlist))
  return library.singles
}

export function createPlaybackOrder(keys: string[], active: string | null, shuffle: boolean, random: () => number = Math.random): string[] {
  keys = [...new Set(keys)]
  if (!shuffle || keys.length < 2) return [...keys]
  const remaining = keys.filter(key => key !== active)
  for (let index = remaining.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[remaining[index], remaining[other]] = [remaining[other], remaining[index]]
  }
  return active && keys.includes(active) ? [active, ...remaining] : remaining
}

export function reconcilePlayed(keys: string[], played: ReadonlySet<string>, active: string | null): Set<string> {
  const available = new Set(keys)
  const result = new Set([...played].filter(key => available.has(key)))
  if (active && available.has(active)) result.add(active)
  return result
}

export function nextUnplayed(order: string[], played: ReadonlySet<string>, cursor: string | null, loop: boolean): string | null {
  if (!order.length) return null
  const index = Math.max(-1, order.indexOf(cursor || ''))
  const after = [...order.slice(index + 1), ...order.slice(0, index + 1)]
  const unplayed = after.find(key => !played.has(key))
  if (unplayed) return unplayed
  return loop ? after[0] || null : null
}

export function adjacentTrack(order: string[], active: string | null, direction: -1 | 1, loop: boolean): string | null {
  const index = order.indexOf(active || '')
  if (index < 0) return null
  const next = index + direction
  if (next >= 0 && next < order.length) return order[next]
  return loop ? order[(next + order.length) % order.length] : null
}
