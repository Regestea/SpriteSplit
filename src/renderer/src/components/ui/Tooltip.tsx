import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface TooltipProps {
  label: ReactNode
  shortcut?: string
  children: ReactNode
}

interface TooltipPosition {
  left: number
  top: number
  below: boolean
}

export function Tooltip({ label, shortcut, children }: TooltipProps) {
  const anchorRef = useRef<HTMLSpanElement>(null)
  const showTimer = useRef<number | null>(null)
  const [position, setPosition] = useState<TooltipPosition | null>(null)

  const clearTimer = (): void => {
    if (showTimer.current !== null) {
      window.clearTimeout(showTimer.current)
      showTimer.current = null
    }
  }

  const hide = (): void => {
    clearTimer()
    setPosition(null)
  }

  const show = (): void => {
    clearTimer()
    showTimer.current = window.setTimeout(() => {
      const anchor = anchorRef.current
      if (!anchor) return
      const rect = anchor.getBoundingClientRect()
      const below = rect.top < 80
      const halfWidth = 110
      const left = Math.min(
        window.innerWidth - halfWidth - 8,
        Math.max(halfWidth + 8, rect.left + rect.width / 2)
      )
      setPosition({
        left,
        top: below ? rect.bottom + 8 : rect.top - 8,
        below
      })
    }, 280)
  }

  useEffect(() => clearTimer, [])

  return (
    <span
      ref={anchorRef}
      className="tooltip-anchor"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {position &&
        createPortal(
          <span
            role="tooltip"
            className={`tooltip${position.below ? ' tooltip--below' : ''}`}
            style={{ left: position.left, top: position.top }}
          >
            <span>{label}</span>
            {shortcut && <kbd>{shortcut}</kbd>}
          </span>,
          document.body
        )}
    </span>
  )
}
