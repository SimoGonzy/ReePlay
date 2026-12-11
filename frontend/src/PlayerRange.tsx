import type { CSSProperties } from 'react'

interface Props {
  label: string
  value: number
  max: number
  step?: number
  displayValue: string
  onChange: (value: number) => void
  className?: string
}

export default function PlayerRange({ label, value, max, step = 1, displayValue, onChange, className = '' }: Props) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 1
  const safeValue = Number.isFinite(value) ? Math.min(Math.max(value, 0), safeMax) : 0
  const progress = `${Math.round(safeValue / safeMax * 100)}%`
  return <span className={`player-range ${className}`} style={{ '--range-progress': progress } as CSSProperties}>
    <input type="range" min="0" max={safeMax} step={step} value={safeValue} aria-label={label} aria-valuetext={displayValue} onChange={event => onChange(Number(event.target.value))} />
    <output aria-hidden="true">{displayValue}</output>
  </span>
}
