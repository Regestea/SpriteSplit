import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from 'react'
import type { SpriteRecord } from '@shared/types'
import { cx } from '@renderer/lib/cx'
import { formatZoom } from '@renderer/lib/format'
import {
  editorStore,
  useEditorSelector,
  type LoadedSheet,
  type PixelPoint,
  type ViewState,
  type ViewportSize
} from '@renderer/state/editorStore'
import { pickBackgroundColor } from '@renderer/state/background'
import { IconButton } from '../ui/Button'

const ZOOM_STEP = 1.4
const ACCENT = '45, 212, 163'

function drawBadge(
  context: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  selected: boolean
): void {
  context.font = '600 9px "Cascadia Mono", "SFMono-Regular", monospace'
  context.textBaseline = 'middle'

  const width = Math.ceil(context.measureText(label).width) + 8
  const height = 14
  const left = Math.round(x)
  const top = Math.round(y)

  context.beginPath()
  context.roundRect(left, top, width, height, 3)
  context.fillStyle = selected ? `rgba(${ACCENT}, 0.92)` : 'rgba(9, 11, 15, 0.74)'
  context.fill()
  context.strokeStyle = selected ? 'rgba(9, 11, 15, 0.35)' : `rgba(${ACCENT}, 0.35)`
  context.lineWidth = 1
  context.stroke()

  context.fillStyle = selected ? '#04120d' : 'rgba(233, 238, 246, 0.9)'
  context.fillText(label, left + 4, top + height / 2 + 0.5)
}

function drawScene(
  canvas: HTMLCanvasElement,
  sheet: LoadedSheet | null,
  view: ViewState,
  viewport: ViewportSize,
  sprites: SpriteRecord[],
  selectedIndex: number | null,
  hoveredIndex: number | null
): void {
  const dpr = window.devicePixelRatio || 1
  const backingWidth = Math.max(1, Math.round(viewport.width * dpr))
  const backingHeight = Math.max(1, Math.round(viewport.height * dpr))

  if (canvas.width !== backingWidth) canvas.width = backingWidth
  if (canvas.height !== backingHeight) canvas.height = backingHeight

  const context = canvas.getContext('2d')
  if (!context) return

  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, canvas.width, canvas.height)
  if (!sheet) return

  context.setTransform(dpr, 0, 0, dpr, 0, 0)
  context.save()
  context.translate(view.x, view.y)
  context.scale(view.zoom, view.zoom)

  const pixelArt = sheet.analysis.suggestedEdge === 'hard'
  context.imageSmoothingEnabled = !pixelArt || view.zoom < 1
  context.imageSmoothingQuality = 'high'
  context.drawImage(sheet.preview, 0, 0, sheet.width, sheet.height)

  const line = 1 / view.zoom
  context.lineWidth = line
  context.strokeStyle = 'rgba(255, 255, 255, 0.18)'
  context.strokeRect(-line / 2, -line / 2, sheet.width + line, sheet.height + line)

  if (pixelArt && view.zoom >= 8) {
    const startX = Math.max(0, Math.floor(-view.x / view.zoom))
    const endX = Math.min(sheet.width, Math.ceil((viewport.width - view.x) / view.zoom))
    const startY = Math.max(0, Math.floor(-view.y / view.zoom))
    const endY = Math.min(sheet.height, Math.ceil((viewport.height - view.y) / view.zoom))

    context.beginPath()
    for (let x = startX; x <= endX; x += 1) {
      context.moveTo(x, startY)
      context.lineTo(x, endY)
    }
    for (let y = startY; y <= endY; y += 1) {
      context.moveTo(startX, y)
      context.lineTo(endX, y)
    }
    context.strokeStyle = 'rgba(255, 255, 255, 0.06)'
    context.stroke()
  }

  context.restore()

  const bounds = {
    left: 0,
    top: 0,
    right: viewport.width,
    bottom: viewport.height
  }

  context.save()
  context.setLineDash([])

  for (let index = 0; index < sprites.length; index += 1) {
    const sprite = sprites[index]
    const x = view.x + sprite.x * view.zoom
    const y = view.y + sprite.y * view.zoom
    const width = sprite.w * view.zoom
    const height = sprite.h * view.zoom

    if (
      x + width < bounds.left ||
      y + height < bounds.top ||
      x > bounds.right ||
      y > bounds.bottom
    ) {
      continue
    }

    const selected = index === selectedIndex
    const hovered = index === hoveredIndex
    const excluded = sprite.excluded

    if (excluded) {
      context.setLineDash([4, 3])
      context.strokeStyle = 'rgba(111, 124, 141, 0.6)'
      context.lineWidth = 1
    } else if (selected) {
      context.strokeStyle = `rgba(${ACCENT}, 0.98)`
      context.lineWidth = 1.6
      context.setLineDash([])
    } else if (hovered) {
      context.strokeStyle = `rgba(${ACCENT}, 0.7)`
      context.lineWidth = 1.2
      context.setLineDash([])
    } else {
      context.strokeStyle = `rgba(${ACCENT}, 0.3)`
      context.lineWidth = 1
      context.setLineDash([])
    }

    context.strokeRect(
      Math.round(x) + 0.5,
      Math.round(y) + 0.5,
      Math.max(0, Math.round(width) - 1),
      Math.max(0, Math.round(height) - 1)
    )

    if ((selected || hovered || (width >= 26 && height >= 20)) && !excluded) {
      drawBadge(context, String(index + 1), x + 3, y + 3, selected)
    }
  }

  context.restore()
}

function isEditableTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  if (!element) return false
  if (element.isContentEditable) return true
  return element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT'
}

function sourcePointAt(event: ReactPointerEvent<HTMLCanvasElement>): PixelPoint | null {
  const state = editorStore.getState()
  if (!state.sheet) return null

  const rect = event.currentTarget.getBoundingClientRect()
  const x = Math.floor((event.clientX - rect.left - state.view.x) / state.view.zoom)
  const y = Math.floor((event.clientY - rect.top - state.view.y) / state.view.zoom)

  if (x < 0 || y < 0 || x >= state.sheet.width || y >= state.sheet.height) return null
  return { x, y }
}

function spriteIndexAt(point: PixelPoint): number | null {
  const { sprites } = editorStore.getState()

  for (let index = sprites.length - 1; index >= 0; index -= 1) {
    const sprite = sprites[index]
    if (
      point.x >= sprite.x &&
      point.y >= sprite.y &&
      point.x < sprite.x + sprite.w &&
      point.y < sprite.y + sprite.h
    ) {
      return index
    }
  }

  return null
}

export function CanvasStage() {
  const sheet = useEditorSelector((state) => state.sheet)
  const view = useEditorSelector((state) => state.view)
  const viewport = useEditorSelector((state) => state.viewport)
  const tool = useEditorSelector((state) => state.tool)
  const sprites = useEditorSelector((state) => state.sprites)
  const selectedIndex = useEditorSelector((state) => state.selectedIndex)
  const loading = useEditorSelector((state) => state.status === 'loading')
  const loadingLabel = useEditorSelector((state) => state.loadingLabel)

  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const panRef = useRef<{ pointerId: number; x: number; y: number } | null>(null)
  const hoveredRef = useRef(false)

  const [panning, setPanning] = useState(false)
  const [spaceHeld, setSpaceHeld] = useState(false)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const activeHover = tool === 'select' ? hoveredIndex : null

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const measure = (): void => {
      const rect = container.getBoundingClientRect()
      editorStore.setViewport(rect.width, rect.height)
    }

    const observer = new ResizeObserver(measure)
    observer.observe(container)
    window.addEventListener('resize', measure)
    measure()

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas) drawScene(canvas, sheet, view, viewport, sprites, selectedIndex, activeHover)
  }, [sheet, view, viewport, sprites, selectedIndex, activeHover])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleWheel = (event: WheelEvent): void => {
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
      editorStore.zoomBy(Math.exp(-delta * 0.0016), {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
      })
    }

    canvas.addEventListener('wheel', handleWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', handleWheel)
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (isEditableTarget(event.target)) return

      if (event.code === 'Space') {
        if (hoveredRef.current) {
          event.preventDefault()
          setSpaceHeld(true)
        }
        return
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return

      if (event.key === '0') {
        editorStore.fitView()
      } else if (event.key === '1') {
        editorStore.actualSize()
      } else if (event.key === '+' || event.key === '=') {
        editorStore.zoomBy(ZOOM_STEP)
      } else if (event.key === '-' || event.key === '_') {
        editorStore.zoomBy(1 / ZOOM_STEP)
      }
    }

    const handleKeyUp = (event: KeyboardEvent): void => {
      if (event.code === 'Space') setSpaceHeld(false)
    }

    const handleBlur = (): void => setSpaceHeld(false)

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [])

  const updateCursor = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    const state = editorStore.getState()
    const point = sourcePointAt(event)
    editorStore.setCursor(point)

    const next = state.tool === 'select' && point ? spriteIndexAt(point) : null
    setHoveredIndex((current) => (current === next ? current : next))
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (event.button !== 0 && event.button !== 1) return

    const state = editorStore.getState()
    const wantPan = event.button === 1 || spaceHeld || state.tool === 'pan'

    if (!wantPan) {
      if (event.button === 0 && state.tool === 'eyedropper') {
        const point = sourcePointAt(event)
        if (point) {
          event.preventDefault()
          event.currentTarget.focus({ preventScroll: true })
          void pickBackgroundColor(point.x, point.y)
        }
      } else if (event.button === 0 && state.tool === 'select') {
        const point = sourcePointAt(event)
        editorStore.selectSprite(point ? spriteIndexAt(point) : null)
      }
      return
    }

    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    panRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
    setPanning(true)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    const pan = panRef.current
    if (pan && pan.pointerId === event.pointerId) {
      const deltaX = event.clientX - pan.x
      const deltaY = event.clientY - pan.y
      pan.x = event.clientX
      pan.y = event.clientY
      if (deltaX !== 0 || deltaY !== 0) editorStore.panBy(deltaX, deltaY)
    }

    updateCursor(event)
  }

  const endPan = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (panRef.current?.pointerId !== event.pointerId) return
    panRef.current = null
    setPanning(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const panMode = panning || spaceHeld || tool === 'pan'

  return (
    <div ref={containerRef} className="canvas-stage checkerboard">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        className={cx(
          'canvas-surface',
          panMode
            ? 'is-pan'
            : tool === 'eyedropper'
              ? 'is-pick'
              : cx('is-select', activeHover !== null && 'is-over'),
          panning && 'is-grabbing'
        )}
        aria-label="Sprite sheet canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        onPointerEnter={() => {
          hoveredRef.current = true
        }}
        onPointerLeave={() => {
          hoveredRef.current = false
          editorStore.setCursor(null)
          setHoveredIndex(null)
        }}
        onDoubleClick={() => editorStore.actualSize()}
        onContextMenu={(event) => event.preventDefault()}
      />

      <div className="canvas-zoom-controls" aria-label="Zoom controls">
        <IconButton
          icon="zoom-out"
          label="Zoom out"
          size="sm"
          onClick={() => editorStore.zoomBy(1 / ZOOM_STEP)}
        />
        <button
          type="button"
          className="canvas-zoom-value"
          title="Zoom to 100%"
          onClick={() => editorStore.actualSize()}
        >
          {formatZoom(view.zoom)}
        </button>
        <IconButton
          icon="zoom-in"
          label="Zoom in"
          size="sm"
          onClick={() => editorStore.zoomBy(ZOOM_STEP)}
        />
        <span className="toolbar-divider" />
        <IconButton icon="fit" label="Fit to view" shortcut="0" size="sm" onClick={() => editorStore.fitView()} />
      </div>

      {loading && (
        <div className="canvas-loading" role="status">
          <span className="spinner" />
          <span>{loadingLabel ?? 'Processing…'}</span>
        </div>
      )}
    </div>
  )
}
