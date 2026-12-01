import { useSyncExternalStore } from 'react'
import { DEFAULT_BACKGROUND, DEFAULT_DETECTION } from '@shared/defaults'
import type { BackgroundSettings, DetectionSettings, SpriteRecord } from '@shared/types'
import type { SourceAnalysis } from '../imaging/core/analysis'

export type EditorTool = 'select' | 'pan'
export type EditorStatus = 'idle' | 'loading' | 'ready'

export interface LoadedSheet {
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
  detection: DetectionSettings
  sprites: SpriteRecord[]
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
    detection: DEFAULT_DETECTION,
    sprites: [],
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

  completeLoad(sheet: LoadedSheet): void {
    if (this.state.sheet) this.state.sheet.preview.close()

    const view = computeFit(sheet, this.state.viewport)
    const background: BackgroundSettings = {
      ...DEFAULT_BACKGROUND,
      mode: sheet.analysis.alphaMode ? 'alpha' : 'auto',
      color: sheet.analysis.color
    }

    this.commit({
      status: 'ready',
      loadingLabel: null,
      error: null,
      sheet,
      background,
      detection: DEFAULT_DETECTION,
      sprites: [],
      view,
      cursor: null
    })
  }

  failLoad(message: string): void {
    this.commit({
      status: this.state.sheet ? 'ready' : 'idle',
      loadingLabel: null,
      error: message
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
