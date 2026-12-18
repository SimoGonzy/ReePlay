import { useEffect, useRef } from 'react'

interface Props {
  analyser: AnalyserNode | null
  playing: boolean
  className: string
}

/** A transparent spectrum shared by the listening view and the player bar. */
export default function AudioSpectrum({ analyser, playing, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playingRef = useRef(playing)
  playingRef.current = playing

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const spectrum = analyser ? new Uint8Array(analyser.frequencyBinCount) : null
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let levels: number[] = []
    let width = 0
    let height = 0
    let frame = 0
    let lastDraw = 0
    let silentFrames = 0
    let wasPlaying = playingRef.current
    let pauseStartedAt: number | null = null
    let pausedLevels: number[] = []

    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = bounds.width
      height = bounds.height
      canvas.width = Math.max(1, Math.round(width * ratio))
      canvas.height = Math.max(1, Math.round(height * ratio))
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    const draw = (timestamp: number) => {
      frame = requestAnimationFrame(draw)
      if (timestamp - lastDraw < 33 || !width || !height || document.hidden) return
      lastDraw = timestamp

      const compact = className === 'player-spectrum'
      const count = compact
        ? Math.max(64, Math.min(210, Math.floor(width / 5.5)))
        : Math.max(48, Math.min(120, Math.floor(width / 7)))
      if (levels.length !== count) levels = Array(count).fill(0)
      const active = playingRef.current
      if (active !== wasPlaying) {
        pauseStartedAt = active ? null : timestamp
        pausedLevels = active ? [] : levels.slice()
        wasPlaying = active
      }
      const quiet = reducedMotion.matches || document.documentElement.dataset.reducedMotion === 'true'
      const fade = compact && !active && pauseStartedAt !== null && !quiet
        ? Math.max(0, 1 - (timestamp - pauseStartedAt) / 500)
        : 0
      if (compact && !active && fade === 0) {
        context.clearRect(0, 0, width, height)
        return
      }
      const live = active && !quiet && !!spectrum && analyser?.context.state === 'running'
      if (live) {
        analyser.getByteFrequencyData(spectrum)
        silentFrames = spectrum.some(value => value > 2) ? 0 : silentFrames + 1
      }
      const fallback = active && !quiet && (!live || silentFrames > 20)

      context.clearRect(0, 0, width, height)
      context.strokeStyle = getComputedStyle(canvas).color
      context.lineWidth = compact
        ? Math.max(2.4, Math.min(4.2, width / count * .52))
        : Math.max(1.5, Math.min(3.2, width / count * .31))
      context.lineCap = 'round'
      // The compact spectrum rises from below the canvas, hiding each bar's origin.
      const baseline = compact ? height + 2 : height * .82
      const binWidth = spectrum && analyser ? analyser.context.sampleRate / analyser.fftSize : 1
      const maxFrequency = Math.min(12000, analyser ? analyser.context.sampleRate * .46 : 12000)

      for (let index = 0; index < count; index++) {
        let level = 0
        if (live && !fallback && spectrum) {
          const low = 45 * Math.pow(maxFrequency / 45, index / count)
          const high = 45 * Math.pow(maxFrequency / 45, (index + 1) / count)
          const first = Math.min(spectrum.length - 1, Math.floor(low / binWidth))
          const last = Math.min(spectrum.length - 1, Math.max(first, Math.ceil(high / binWidth)))
          let sum = 0
          for (let bin = first; bin <= last; bin++) sum += spectrum[bin]
          level = Math.pow(sum / (last - first + 1) / 255, .85)
        } else if (fallback) {
          // A restrained fallback keeps the display alive when Web Audio is unavailable.
          level = .12 + .12 * Math.abs(Math.sin(timestamp * .003 + index * .29) * Math.sin(index * .11))
        }
        levels[index] = compact && !active
          ? (pausedLevels[index] || 0) * fade
          : Math.max(level, levels[index] * .77)
        const x = (index + .5) * width / count
        const barHeight = compact ? levels[index] * height * .75 : 1.5 + levels[index] * height * .67
        context.globalAlpha = compact && !active
          ? (.3 + Math.min(.6, levels[index] * .75)) * fade
          : quiet || !active ? .22 : .3 + Math.min(.6, levels[index] * .75)
        context.beginPath()
        context.moveTo(x, baseline)
        context.lineTo(x, baseline - barHeight)
        context.stroke()
      }
      context.globalAlpha = 1
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    frame = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(frame); observer.disconnect() }
  }, [analyser, className])

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />
}
