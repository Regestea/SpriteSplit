import { cx } from '@renderer/lib/cx'

interface StatusBarProps {
  spriteCount: number
  sourceWidth?: number
  sourceHeight?: number
  zoom?: number
  cursor?: { x: number; y: number } | null
  busy?: boolean
  busyLabel?: string
  message?: string
  tone?: 'ready' | 'error'
}

export function StatusBar({
  spriteCount,
  sourceWidth,
  sourceHeight,
  zoom,
  cursor,
  busy = false,
  busyLabel,
  message,
  tone = 'ready'
}: StatusBarProps) {
  return (
    <footer className="statusbar">
      <div className="statusbar-left">
        <span className={cx('statusbar-state', busy && 'is-busy', tone === 'error' && 'is-error')}>
          {busy ? <span className="spinner spinner--tiny" /> : <span className="statusbar-dot" />}
          <span>{busy ? busyLabel ?? 'Processing…' : message ?? 'Ready'}</span>
        </span>

        <span className="statusbar-sep" aria-hidden="true" />
        <span className="statusbar-item">
          <strong>{spriteCount}</strong> {spriteCount === 1 ? 'sprite' : 'sprites'}
        </span>

        {sourceWidth && sourceHeight && (
          <>
            <span className="statusbar-sep" aria-hidden="true" />
            <span className="statusbar-item statusbar-mono">
              {sourceWidth} × {sourceHeight}
            </span>
          </>
        )}

        {zoom !== undefined && (
          <>
            <span className="statusbar-sep" aria-hidden="true" />
            <span className="statusbar-item statusbar-mono">{Math.round(zoom * 100)}%</span>
          </>
        )}

        {cursor && (
          <>
            <span className="statusbar-sep" aria-hidden="true" />
            <span className="statusbar-item statusbar-mono">
              {cursor.x}, {cursor.y}
            </span>
          </>
        )}
      </div>

      <div className="statusbar-right">
        <span className="statusbar-hint">
          <kbd>Space</kbd> drag to pan
        </span>
        <span className="statusbar-hint">
          <kbd>0</kbd> fit
        </span>
        <span className="statusbar-local">
          <span className="statusbar-dot is-accent" />
          Local only
        </span>
      </div>
    </footer>
  )
}
