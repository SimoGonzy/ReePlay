import { useMemo } from 'react'
import { Music2 } from 'lucide-react'
import { GlassSearch, type GlassSearchLayer } from './components/liquid-glass/glass-search'
import { trackKey } from './tracks'
import type { Track } from './types'

export default function TrackSearch({ tracks, onQueryChange, onPlay, label = 'Search tracks or artists' }: {
  tracks: Track[]
  onQueryChange: (query: string) => void
  onPlay: (track: Track) => void
  label?: string
}) {
  const layers = useMemo<GlassSearchLayer[]>(() => [{
    value: 'tracks',
    label: 'Tracks',
    icon: <Music2 size={17} />,
    items: tracks.map(track => ({
      value: trackKey(track),
      label: track.title,
      description: track.artist || 'Unknown artist',
      keywords: track.artist ? [track.artist] : [],
    })),
  }], [tracks])

  return <GlassSearch
    label={label}
    placeholder="Search tracks or artists"
    className="track-glass-search w-full"
    material="tinted"
    optics={{ inner: .1, reflection: .08, caustic: .08, rim: .15, mirror: .1, shadow: .35, saturation: 1 }}
    onQueryChange={onQueryChange}
    onAction={item => { const track = tracks.find(candidate => trackKey(candidate) === item.value); if (track) onPlay(track) }}
    layers={layers}
    empty="No matching tracks"
    limit={12}
  />
}
