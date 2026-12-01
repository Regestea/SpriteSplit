import type { BackgroundSettings } from '@shared/types'
import { createDefaultBackground } from '../imaging/core/background'
import { getImagingClient } from '../imaging/workerClient'
import { scheduleDetection } from './detection'
import { editorStore } from './editorStore'

const DEBOUNCE_MS = 90

let timer: number | null = null
let generation = 0
let running = false

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function updateBackground(patch: Partial<BackgroundSettings>): void {
  if (!editorStore.getState().sheet) return
  editorStore.setBackground(patch)
  schedule()
}

export function resetBackground(): void {
  const state = editorStore.getState()
  if (!state.sheet) return
  editorStore.setBackground(createDefaultBackground(state.sheet.analysis))
  schedule()
}

export async function pickBackgroundColor(x: number, y: number): Promise<void> {
  const state = editorStore.getState()
  if (!state.sheet || state.background.mode === 'alpha') return
  const sourceId = state.sheet.sourceId

  try {
    const color = await getImagingClient().sampleColor(sourceId, x, y)
    const latest = editorStore.getState()
    if (!latest.sheet || latest.sheet.sourceId !== sourceId) return
    updateBackground({ mode: 'color', color })
  } catch (error) {
    const latest = editorStore.getState()
    if (latest.sheet?.sourceId === sourceId) editorStore.failMatte(messageOf(error))
  } finally {
    if (editorStore.getState().tool === 'eyedropper') editorStore.setTool('select')
  }
}

export function cancelBackgroundWork(): void {
  generation += 1
  if (timer !== null) {
    window.clearTimeout(timer)
    timer = null
  }
  editorStore.setMattePending(false)
}

function schedule(): void {
  if (timer !== null) window.clearTimeout(timer)
  editorStore.setMattePending(true)

  const ticket = generation
  timer = window.setTimeout(() => {
    timer = null
    void runLatest(ticket)
  }, DEBOUNCE_MS)
}

async function runLatest(ticket: number): Promise<void> {
  if (ticket !== generation) return
  if (running) return

  const state = editorStore.getState()
  if (!state.sheet) {
    editorStore.setMattePending(false)
    return
  }

  const sourceId = state.sheet.sourceId
  const settings = state.background
  running = true

  try {
    const result = await getImagingClient().process(sourceId, settings)

    if (editorStore.getState().sheet?.sourceId !== sourceId) {
      result.preview.close()
      return
    }

    editorStore.applyMatte(result.preview, result.stats)
    scheduleDetection()
  } catch (error) {
    if (editorStore.getState().sheet?.sourceId === sourceId) {
      editorStore.failMatte(messageOf(error))
    }
  } finally {
    running = false
    const latest = editorStore.getState()

    if (
      ticket === generation &&
      latest.sheet?.sourceId === sourceId &&
      latest.background !== settings
    ) {
      if (timer !== null) {
        window.clearTimeout(timer)
        timer = null
      }
      void runLatest(ticket)
    }
  }
}
