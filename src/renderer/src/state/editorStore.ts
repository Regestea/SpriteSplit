import { useSyncExternalStore } from 'react'
import { DEFAULT_BACKGROUND, DEFAULT_DETECTION } from '@shared/defaults'
import type {
  AutoSliceSettings,
  BackgroundSettings,
  DetectionSettings,
  Rect,
  SpriteRecord
} from '@shared/types'
import type { SourceAnalysis } from '../imaging/core/analysis'
import type { BackgroundStats } from '../imaging/core/background'
import type { DetectionStats } from '../imaging/core/detection'

export type EditorTool = 'select' | 'pan' | 'eyedropper'
export type EditorStatus = 'idle' | 'loading' | 'ready'

export interface LoadedSheet {
  sourceId: number
  path: string | null
  name: string
  width: number
  height: number
  sizeBytes: number
  preview: ImageBitmap
  analysis: SourceAnalysis
}

export interface PixelPoint {
  x: number
  y: number
}

export interface ViewportSize {
  width: number
  height: number
}

export interface ViewState {
  zoom: number
  x: number
  y: number
  fitted: boolean
}

export interface EditorState {
  status: EditorStatus
  loadingLabel: string | null
  error: string | null
  sheet: LoadedSheet | null
  background: BackgroundSettings
  backgroundStats: BackgroundStats | null
  mattePending: boolean
  matteError: string | null
  detection: DetectionSettings
  detectionStats: DetectionStats | null
  detecting: boolean
  detectionError: string | null
  sprites: SpriteRecord[]
  excludedKeys: string[]
  selectedIndex: number | null
  view: ViewState
  viewport: ViewportSize
  cursor: PixelPoint | null
  tool: EditorTool
}

const MIN_ZOOM = 0.02
const MAX_ZOOM = 32
const MIN_FIT_ZOOM = 0.02
const MAX_FIT_ZOOM = 8
const FIT_PADDING = 64

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function computeFit(sheet: LoadedSheet, viewport: ViewportSize): ViewState {
  if (viewport.width < 8 || viewport.height < 8) {
    return { zoom: 1, x: 0, y: 0, fitted: false }
  }

  const availableWidth = Math.max(32, viewport.width - FIT_PADDING * 2)
  const availableHeight = Math.max(32, viewport.height - FIT_PADDING * 2)
  const zoom = clamp(
    Math.min(availableWidth / sheet.width, availableHeight / sheet.height),
    MIN_FIT_ZOOM,
    MAX_FIT_ZOOM
  )

  return {
    zoom,
    x: (viewport.width - sheet.width * zoom) / 2,
    y: (viewport.height - sheet.height * zoom) / 2,
    fitted: true
  }
}

function createInitialState(): EditorState {
  return {
    status: 'idle',
    loadingLabel: null,
    error: null,
    sheet: null,
    background: DEFAULT_BACKGROUND,
    backgroundStats: null,
    mattePending: false,
    matteError: null,
    detection: DEFAULT_DETECTION,
    detectionStats: null,
    detecting: false,
    detectionError: null,
    sprites: [],
    excludedKeys: [],
    selectedIndex: null,
    view: { zoom: 1, x: 0, y: 0, fitted: false },
    viewport: { width: 0, height: 0 },
    cursor: null,
    tool: 'select'
  }
}

class EditorStore {
  private state = createInitialState()
  private listeners = new Set<() => void>()

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getState = (): EditorState => this.state

  beginLoad(label: string): void {
    this.commit({ status: 'loading', loadingLabel: label, error: null })
  }

  completeLoad(
    sheet: LoadedSheet,
    background: BackgroundSettings,
    stats: BackgroundStats
  ): void {
    if (this.state.sheet) this.state.sheet.preview.close()

    const view = computeFit(sheet, this.state.viewport)

    this.commit({
      status: 'ready',
      loadingLabel: null,
      error: null,
      sheet,
      background,
      backgroundStats: stats,
      mattePending: false,
      matteError: null,
      detection: DEFAULT_DETECTION,
      detectionStats: null,
      detecting: false,
      detectionError: null,
      sprites: [],
      excludedKeys: [],
      selectedIndex: null,
      view,
      cursor: null,
      tool: 'select'
    })
  }

  failLoad(message: string): void {
    this.commit({
      status: this.state.sheet ? 'ready' : 'idle',
      loadingLabel: null,
      error: message
    })
  }

  setBackground(patch: Partial<BackgroundSettings>): void {
    this.commit({
      background: { ...this.state.background, ...patch },
      matteError: null
    })
  }

  applyMatte(preview: ImageBitmap, stats: BackgroundStats): void {
    const sheet = this.state.sheet
    if (!sheet) {
      preview.close()
      return
    }

    sheet.preview.close()
    this.commit({
      sheet: { ...sheet, preview },
      backgroundStats: stats,
      mattePending: false,
      matteError: null
    })
  }

  setMattePending(pending: boolean): void {
    if (this.state.mattePending === pending) return
    this.commit({ mattePending: pending })
  }

  failMatte(message: string): void {
    this.commit({ mattePending: false, matteError: message })
  }

  setAutoSettings(patch: Partial<AutoSliceSettings>): void {
    this.commit({
      detection: {
        ...this.state.detection,
        auto: { ...this.state.detection.auto, ...patch }
      },
      detectionError: null
    })
  }

  applyDetection(boxes: Rect[], stats: DetectionStats): void {
    const excluded = new Set(this.state.excludedKeys)

    const sprites: SpriteRecord[] = boxes.map((box) => ({
      ...box,
      excluded: excluded.has(`${box.x}:${box.y}:${box.w}:${box.h}`)
    }))

    const selectedIndex =
      this.state.selectedIndex !== null && this.state.selectedIndex < sprites.length
        ? this.state.selectedIndex
        : null

    this.commit({
      sprites,
      detectionStats: stats,
      detecting: false,
      detectionError: null,
      selectedIndex
    })
  }

  setDetecting(detecting: boolean): void {
    if (this.state.detecting === detecting) return
    this.commit({ detecting })
  }

  failDetection(message: string): void {
    this.commit({ detecting: false, detectionError: message })
  }

  selectSprite(index: number | null): void {
    const next =
      index !== null && index >= 0 && index < this.state.sprites.length ? index : null
    if (this.state.selectedIndex === next) return
    this.commit({ selectedIndex: next })
  }

  toggleSpriteExcluded(index: number): void {
    const sprite = this.state.sprites[index]
    if (!sprite) return

    const key = `${sprite.x}:${sprite.y}:${sprite.w}:${sprite.h}`
    const excludedKeys = new Set(this.state.excludedKeys)

    if (sprite.excluded) excludedKeys.delete(key)
    else excludedKeys.add(key)

    this.commit({
      sprites: this.state.sprites.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, excluded: !entry.excluded } : entry
      ),
      excludedKeys: [...excludedKeys]
    })
  }

  setViewport(width: number, height: number): void {
    const viewport = {
      width: Math.round(width),
      height: Math.round(height)
    }
    const current = this.state.viewport

    if (viewport.width === current.width && viewport.height === current.height) return

    if (this.state.sheet && !this.state.view.fitted) {
      this.commit({
        viewport,
        view: computeFit(this.state.sheet, viewport)
      })
      return
    }

    this.commit({ viewport })
  }

  fitView(): void {
    if (!this.state.sheet) return
    this.commit({ view: computeFit(this.state.sheet, this.state.viewport) })
  }

  actualSize(): void {
    if (!this.state.sheet) return
    const { viewport, view } = this.state
    const anchorX = viewport.width / 2
    const anchorY = viewport.height / 2
    const ratio = 1 / view.zoom
    this.commit({
      view: {
        zoom: 1,
        x: anchorX - (anchorX - view.x) * ratio,
        y: anchorY - (anchorY - view.y) * ratio,
        fitted: true
      }
    })
  }

  zoomBy(factor: number, anchor?: PixelPoint): void {
    const { sheet, view, viewport } = this.state
    if (!sheet) return

    const nextZoom = clamp(view.zoom * factor, MIN_ZOOM, MAX_ZOOM)
    if (nextZoom === view.zoom) return

    const anchorX = anchor?.x ?? viewport.width / 2
    const anchorY = anchor?.y ?? viewport.height / 2
    const ratio = nextZoom / view.zoom

    this.commit({
      view: {
        zoom: nextZoom,
        x: anchorX - (anchorX - view.x) * ratio,
        y: anchorY - (anchorY - view.y) * ratio,
        fitted: true
      }
    })
  }

  panBy(deltaX: number, deltaY: number): void {
    if (!this.state.sheet) return
    this.commit({
      view: {
        ...this.state.view,
        x: this.state.view.x + deltaX,
        y: this.state.view.y + deltaY,
        fitted: true
      }
    })
  }

  setTool(tool: EditorTool): void {
    if (this.state.tool === tool) return
    this.commit({ tool })
  }

  setCursor(cursor: PixelPoint | null): void {
    const current = this.state.cursor
    if (current === cursor) return
    if (current && cursor && current.x === cursor.x && current.y === cursor.y) return
    this.commit({ cursor })
  }

  private commit(patch: Partial<EditorState>): void {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }
}

export const editorStore = new EditorStore()

export function useEditor(): EditorState {
  return useSyncExternalStore(editorStore.subscribe, editorStore.getState, editorStore.getState)
}

export function useEditorSelector<T>(selector: (state: EditorState) => T): T {
  return useSyncExternalStore(
    editorStore.subscribe,
    () => selector(editorStore.getState()),
    () => selector(editorStore.getState())
  )
}
