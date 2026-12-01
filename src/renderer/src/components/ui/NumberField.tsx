import { useState } from 'react'
import { cx } from '@renderer/lib/cx'

interface NumberFieldProps {
  label?: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  suffix?: string
  disabled?: boolean
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  suffix,
  disabled = false
}: NumberFieldProps) {
  const [draft, setDraft] = useState(String(value))
  const [focused, setFocused] = useState(false)

  const display = focused ? draft : String(value)

  const commit = (): void => {
    const parsed = Number(draft)
    const next = Number.isFinite(parsed)
      ? clamp(Math.round(parsed / step) * step, min, max)
      : value
    setFocused(false)
    if (next !== value) onChange(next)
  }

  return (
    <label className={cx('number-field', disabled && 'is-disabled')}>
      {label && <span className="field-label">{label}</span>}
      <span className="number-field-control">
        <input
          type="number"
          value={display}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onFocus={() => {
            setDraft(String(value))
            setFocused(true)
          }}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur()
            }
            if (event.key === 'Escape') {
              setDraft(String(value))
              setFocused(false)
              event.currentTarget.blur()
            }
          }}
        />
        {suffix && <span className="number-field-suffix">{suffix}</span>}
      </span>
    </label>
  )
}
