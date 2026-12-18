import { sweepFrom, sweepPage } from './components/liquid-glass/glass-sweep'

/** Play remains immediate when animation is disabled or unsupported. */
export function playWithSweep(button: HTMLElement, play: () => void): void {
  if (!sweepPage({
    ...sweepFrom(button, 'center'),
    work: Promise.resolve(),
    change: play,
    tune: { gather: 100, snap: 220, release: 650, run: 850, ramp: 120 },
  })) play()
}
