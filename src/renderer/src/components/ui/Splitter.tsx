import { useRef, useState } from 'react'
import { cx } from '@renderer/lib/cx'

interface SplitterProps {
  side: 'left' | 'right'
  onResize: (deltaX: number) => void
  onReset?: () => void
}

export function Splitter({ side, onResize, onReset }: SplitterProps) {
  const lastX = useRef<number | null>(null)
  const [dragging, setDragging] = useState(false)

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      className={cx('splitter', `splitter--${side}`, dragging && 'is-dragging')}
      onDoubleClick={onReset}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        lastX.current = event.clientX
        setDragging(true)
      }}
      onPointerMove={(event) => {
        if (lastX.current === null) return
        const delta = event.clientX - lastX.current
        lastX.current = event.clientX
        if (delta !== 0) onResize(delta)
      }}
      onPointerUp={(event) => {
        event.currentTarget.releasePointerCapture(event.pointerId)
        lastX.current = null
        setDragging(false)
      }}
      onPointerCancel={() => {
        lastX.current = null
        setDragging(false)
      }}
    >
      <span className="splitter-grip" />
    </div>
  )
}
