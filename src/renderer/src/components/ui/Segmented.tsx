import { cx } from '@renderer/lib/cx'
import { Icon, type IconName } from '../Icon'

interface SegmentedOption<T extends string> {
  value: T
  label: string
  icon?: IconName
}

interface SegmentedProps<T extends string> {
  value: T
  options: SegmentedOption<T>[]
  onChange: (value: T) => void
  label?: string
  full?: boolean
  disabled?: boolean
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  full = false,
  disabled = false
}: SegmentedProps<T>) {
  return (
    <div
      className={cx('segmented', full && 'segmented--full', disabled && 'is-disabled')}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={cx('segmented-option', value === option.value && 'is-active')}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.icon && <Icon name={option.icon} size={14} />}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  )
}
