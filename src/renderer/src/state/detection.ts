import type { AutoSliceSettings } from '@shared/types'
import { getImagingClient } from '../imaging/workerClient'
import { editorStore } from './editorStore'

const DEBOUNCE_MS = 140

let timer: number | null = null
let generation = 0
let running = false

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function requestKey(): string | null {
  const state = editorStore.getState()
  if (!state.sheet) return null
  const { background, detection } = state
  const auto = detection.auto

  return [
    state.sheet.sourceId,
    detection.mode,
    background.mode,
    background.color,
    background.tolerance,
    background.softness,
    background.contiguous ? 1 : 0,
    background.removeEnclosed ? 1 : 0,
    background.edgeShrink,
    background.feather,
    background.despeckle,
    background.spill ? 1 : 0,
    background.edgeStyle,
    auto.mergeGap,
    auto.minSize,
    auto.padding,
    auto.trim ? 1 : 0
  ].join('|')
}

export function updateAutoSettings(patch: Partial<AutoSliceSettings>): void {
  if (!editorStore.getState().sheet) return
  editorStore.setAutoSettings(patch)
  scheduleDetection()
}

export function detectNow(): void {
  if (!editorStore.getState().sheet) return
  if (timer !== null) {
    window.clearTimeout(timer)
    timer = null
  }
  editorStore.setDetecting(true)
  void run(generation)
}

export function scheduleDetection(delay = DEBOUNCE_MS): void {
  if (!editorStore.getState().sheet) return
  if (timer !== null) window.clearTimeout(timer)
  editorStore.setDetecting(true)

  const ticket = generation
  timer = window.setTimeout(() => {
    timer = null
    void run(ticket)
  }, delay)
}

export function cancelDetection(): void {
  generation += 1
  if (timer !== null) {
    window.clearTimeout(timer)
    timer = null
  }
  editorStore.setDetecting(false)
}

async function run(ticket: number): Promise<void> {
  if (ticket !== generation || running) return

  const state = editorStore.getState()
  const sheet = state.sheet
  if (!sheet || state.detection.mode !== 'auto') {
    editorStore.setDetecting(false)
    return
  }

  const sourceId = sheet.sourceId
  const background = state.background
  const auto = state.detection.auto
  const key = requestKey()
  running = true

  try {
    const result = await getImagingClient().detect(sourceId, background, auto)

    const latest = editorStore.getState()
    if (ticket !== generation || latest.sheet?.sourceId !== sourceId) return
    if (requestKey() !== key) return

    editorStore.applyDetection(result.sprites, result.stats)
  } catch (error) {
    const latest = editorStore.getState()
    if (ticket === generation && latest.sheet?.sourceId === sourceId) {
      editorStore.failDetection(messageOf(error))
    }
  } finally {
    running = false
    const latest = editorStore.getState()
    const pending = ticket === generation && latest.sheet?.sourceId === sourceId

    if (pending && (latest.detecting || latest.detectionError) && requestKey() !== key) {
      if (timer !== null) {
        window.clearTimeout(timer)
        timer = null
      }
      void run(ticket)
    } else if (pending) {
      editorStore.setDetecting(false)
    }
  }
}
