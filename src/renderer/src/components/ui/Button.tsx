import type { ButtonHTMLAttributes } from 'react'
import { cx } from '@renderer/lib/cx'
import { Icon, type IconName } from '../Icon'
import { Tooltip } from './Tooltip'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: IconName
  iconRight?: IconName
  loading?: boolean
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={cx('btn', `btn--${variant}`, `btn--${size}`, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="spinner spinner--inline" /> : icon && <Icon name={icon} size={size === 'sm' ? 15 : 16} />}
      {children && <span>{children}</span>}
      {iconRight && <Icon name={iconRight} size={size === 'sm' ? 15 : 16} />}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName
  label: string
  shortcut?: string
  variant?: ButtonVariant
  size?: 'sm' | 'md'
  active?: boolean
}

export function IconButton({
  icon,
  label,
  shortcut,
  variant = 'ghost',
  size = 'md',
  active = false,
  className,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active || undefined}
        className={cx(
          'icon-btn',
          `icon-btn--${variant}`,
          `icon-btn--${size}`,
          active && 'is-active',
          className
        )}
        {...props}
      >
        <Icon name={icon} size={size === 'sm' ? 15 : 17} />
      </button>
    </Tooltip>
  )
}
