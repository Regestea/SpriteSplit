import type { CSSProperties } from 'react'
import { cx } from '@renderer/lib/cx'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  formatValue?: (value: number) => string
  disabled?: boolean
  hint?: string
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  formatValue = (current) => String(current),
  disabled = false,
  hint
}: SliderProps) {
  const percentage = max === min ? 0 : ((value - min) / (max - min)) * 100
  const style = { '--fill': `${percentage}%` } as CSSProperties

  return (
    <div className={cx('slider', disabled && 'is-disabled')}>
      <div className="slider-head">
        <span className="slider-label">
          {label}
          {hint && <span className="slider-hint">{hint}</span>}
        </span>
        <span className="slider-value">{formatValue(value)}</span>
      </div>
      <input
        className="slider-input"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={style}
        aria-label={label}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />
    </div>
  )
}
