import type { AutoSliceSettings, BackgroundSettings } from '@shared/types'
import { analyzeSource, type SourceAnalysis } from '../core/analysis'
import {
  createDefaultBackground,
  removeBackground,
  type BackgroundStats
} from '../core/background'
import { rgbToHex } from '../core/color'
import { detectAutoSprites } from '../core/detection'
import { createPreviewBitmap } from '../core/preview'
import type {
  DetectResult,
  LoadResult,
  ProcessResult,
  WorkerRequest,
  WorkerResponse
} from '../types'

interface WorkerScope {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage: (message: WorkerResponse, transfer?: Transferable[]) => void
}

interface SourceBuffer {
  id: number
  width: number
  height: number
  data: Uint8ClampedArray
  analysis: SourceAnalysis
}

interface MatteCache {
  sourceId: number
  key: string
  data: Uint8ClampedArray
  stats: BackgroundStats
}

const scope = self as unknown as WorkerScope

const MAX_DIMENSION = 16384
const MAX_PIXELS = 100_000_000

let source: SourceBuffer | null = null
let matteCache: MatteCache | null = null
let nextSourceId = 0
let queue: Promise<void> = Promise.resolve()

function backgroundKey(settings: BackgroundSettings): string {
  return [
    settings.mode,
    settings.color,
    settings.tolerance,
    settings.softness,
    settings.contiguous ? 1 : 0,
    settings.removeEnclosed ? 1 : 0,
    settings.edgeShrink,
    settings.feather,
    settings.despeckle,
    settings.spill ? 1 : 0,
    settings.edgeStyle
  ].join('|')
}

function getMatte(
  current: SourceBuffer,
  settings: BackgroundSettings
): { data: Uint8ClampedArray; stats: BackgroundStats } {
  const key = backgroundKey(settings)

  if (matteCache && matteCache.sourceId === current.id && matteCache.key === key) {
    return { data: matteCache.data, stats: matteCache.stats }
  }

  const matte = removeBackground(
    current.data,
    current.width,
    current.height,
    settings,
    current.analysis
  )

  matteCache = {
    sourceId: current.id,
    key,
    data: matte.data,
    stats: matte.stats
  }

  return matte
}

function respond(message: WorkerResponse, transfer: Transferable[] = []): void {
  scope.postMessage(message, transfer)
}

function toMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

function requireSource(sourceId: number): SourceBuffer {
  if (!source || source.id !== sourceId) {
    throw new Error('The sprite sheet is no longer available. Import it again.')
  }
  return source
}

function enqueue(task: () => Promise<void>): void {
  queue = queue.then(task, task).catch(() => undefined)
}

async function handleLoad(jobId: number, bytes: ArrayBuffer): Promise<void> {
  const bitmap = await createImageBitmap(new Blob([bytes]))

  try {
    if (bitmap.width > MAX_DIMENSION || bitmap.height > MAX_DIMENSION) {
      throw new Error(`Image is too large. Maximum dimension is ${MAX_DIMENSION}px.`)
    }
    if (bitmap.width * bitmap.height > MAX_PIXELS) {
      throw new Error('Image is too large to process safely (over 100 megapixels).')
    }

    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('Could not read the image data.')

    context.drawImage(bitmap, 0, 0)
    const imageData = context.getImageData(0, 0, bitmap.width, bitmap.height)
    const analysis = analyzeSource(imageData.data, imageData.width, imageData.height)
    const background = createDefaultBackground(analysis)
    const matte = removeBackground(
      imageData.data,
      imageData.width,
      imageData.height,
      background,
      analysis
    )
    const preview = await createPreviewBitmap(
      new ImageData(
        matte.data as Uint8ClampedArray<ArrayBuffer>,
        imageData.width,
        imageData.height
      )
    )

    const sourceId = (nextSourceId += 1)
    source = {
      id: sourceId,
      width: imageData.width,
      height: imageData.height,
      data: imageData.data,
      analysis
    }
    matteCache = {
      sourceId,
      key: backgroundKey(background),
      data: matte.data,
      stats: matte.stats
    }

    const result: LoadResult = {
      sourceId,
      width: imageData.width,
      height: imageData.height,
      preview,
      analysis,
      background,
      stats: matte.stats
    }

    respond({ type: 'result', jobId, result }, [preview])
  } finally {
    bitmap.close()
  }
}

async function handleProcess(
  jobId: number,
  sourceId: number,
  settings: BackgroundSettings
): Promise<void> {
  const current = requireSource(sourceId)
  const matte = getMatte(current, settings)
  const preview = await createPreviewBitmap(
    new ImageData(matte.data as Uint8ClampedArray<ArrayBuffer>, current.width, current.height)
  )

  const result: ProcessResult = {
    sourceId,
    preview,
    stats: matte.stats
  }

  respond({ type: 'result', jobId, result }, [preview])
}

function handleSample(jobId: number, sourceId: number, x: number, y: number): void {
  const current = requireSource(sourceId)
  const px = Math.round(x)
  const py = Math.round(y)

  if (px < 0 || py < 0 || px >= current.width || py >= current.height) {
    throw new Error('The picked point is outside the sprite sheet.')
  }

  const offset = (py * current.width + px) * 4
  respond({
    type: 'result',
    jobId,
    result: {
      color: rgbToHex(current.data[offset], current.data[offset + 1], current.data[offset + 2])
    }
  })
}

function handleDetect(
  jobId: number,
  sourceId: number,
  background: BackgroundSettings,
  auto: AutoSliceSettings
): void {
  const current = requireSource(sourceId)
  const matte = getMatte(current, background)
  const result: DetectResult = detectAutoSprites(matte.data, current.width, current.height, auto)
  respond({ type: 'result', jobId, result })
}

scope.onmessage = (event: MessageEvent<WorkerRequest>): void => {
  const message = event.data

  enqueue(async () => {
    try {
      if (message.type === 'load') {
        await handleLoad(message.jobId, message.bytes)
      } else if (message.type === 'process') {
        await handleProcess(message.jobId, message.sourceId, message.settings)
      } else if (message.type === 'detect') {
        handleDetect(message.jobId, message.sourceId, message.background, message.auto)
      } else {
        handleSample(message.jobId, message.sourceId, message.x, message.y)
      }
    } catch (error) {
      respond({ type: 'error', jobId: message.jobId, message: toMessage(error) })
    }
  })
}
