import { useState, type ReactNode } from 'react'
import { cx } from '@renderer/lib/cx'
import { Icon, type IconName } from '../Icon'

interface PanelSectionProps {
  title: string
  icon?: IconName
  children: ReactNode
  defaultOpen?: boolean
  actions?: ReactNode
  badge?: ReactNode
}

export function PanelSection({
  title,
  icon,
  children,
  defaultOpen = true,
  actions,
  badge
}: PanelSectionProps) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <section className={cx('panel-section', open && 'is-open')}>
      <header className="panel-section-head">
        <button
          type="button"
          className="panel-section-toggle"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          <Icon
            name="chevron-right"
            size={14}
            className={cx('panel-section-chevron', open && 'is-open')}
          />
          {icon && <Icon name={icon} size={15} className="panel-section-icon" />}
          <span>{title}</span>
          {badge && <span className="panel-section-badge">{badge}</span>}
        </button>
        {actions && <div className="panel-section-actions">{actions}</div>}
      </header>
      {open && <div className="panel-section-body">{children}</div>}
    </section>
  )
}
