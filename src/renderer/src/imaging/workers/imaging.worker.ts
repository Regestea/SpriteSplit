import { analyzeSource } from '../core/analysis'
import { createPreviewBitmap } from '../core/preview'
import type { LoadResult, WorkerRequest, WorkerResponse } from '../types'

interface WorkerScope {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage: (message: WorkerResponse, transfer?: Transferable[]) => void
}

const scope = self as unknown as WorkerScope

const MAX_DIMENSION = 16384
const MAX_PIXELS = 100_000_000

function respond(message: WorkerResponse, transfer: Transferable[] = []): void {
  scope.postMessage(message, transfer)
}

function toMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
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
    const preview = await createPreviewBitmap(imageData)

    const result: LoadResult = {
      width: bitmap.width,
      height: bitmap.height,
      preview,
      analysis
    }

    respond({ type: 'result', jobId, result }, [preview])
  } finally {
    bitmap.close()
  }
}

scope.onmessage = (event: MessageEvent<WorkerRequest>): void => {
  const message = event.data

  if (message.type === 'load') {
    void handleLoad(message.jobId, message.bytes).catch((error: unknown) => {
      respond({ type: 'error', jobId: message.jobId, message: toMessage(error) })
    })
  }
}
