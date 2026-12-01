import type { AutoSliceSettings, BackgroundSettings } from '@shared/types'
import type {
  DetectResult,
  LoadResult,
  ProcessResult,
  SampleResult,
  WorkerRequest,
  WorkerResponse
} from './types'
import ImagingWorker from './workers/imaging.worker?worker'

interface PendingRequest {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
}

export class ImagingClient {
  private worker: Worker
  private jobId = 0
  private pending = new Map<number, PendingRequest>()
  private dead = false

  constructor() {
    this.worker = new ImagingWorker()
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data
      const request = this.pending.get(message.jobId)
      if (!request) return
      this.pending.delete(message.jobId)

      if (message.type === 'error') {
        request.reject(new Error(message.message))
        return
      }

      request.resolve(message.result)
    }

    this.worker.onerror = (event) => {
      const message = event.message || 'The image engine stopped unexpectedly.'
      this.failAll(new Error(message))
    }
  }

  load(bytes: ArrayBuffer): Promise<LoadResult> {
    return this.request<LoadResult>({ type: 'load', jobId: ++this.jobId, bytes }, [bytes])
  }

  process(sourceId: number, settings: BackgroundSettings): Promise<ProcessResult> {
    return this.request<ProcessResult>({
      type: 'process',
      jobId: ++this.jobId,
      sourceId,
      settings
    })
  }

  async sampleColor(sourceId: number, x: number, y: number): Promise<string> {
    const result = await this.request<SampleResult>({
      type: 'sample',
      jobId: ++this.jobId,
      sourceId,
      x,
      y
    })
    return result.color
  }

  detect(
    sourceId: number,
    background: BackgroundSettings,
    auto: AutoSliceSettings
  ): Promise<DetectResult> {
    return this.request<DetectResult>({
      type: 'detect',
      jobId: ++this.jobId,
      sourceId,
      background,
      auto
    })
  }

  dispose(): void {
    this.dead = true
    this.worker.terminate()
    this.failAll(new Error('The image engine was closed.'))
  }

  private request<T>(message: WorkerRequest, transfer: Transferable[] = []): Promise<T> {
    if (this.dead) return Promise.reject(new Error('The image engine is not running.'))

    return new Promise<T>((resolve, reject) => {
      this.pending.set(message.jobId, {
        resolve: resolve as (value: unknown) => void,
        reject
      })
      this.worker.postMessage(message, transfer)
    })
  }

  private failAll(error: Error): void {
    for (const request of this.pending.values()) {
      request.reject(error)
    }
    this.pending.clear()
  }
}

let client: ImagingClient | null = null

export function getImagingClient(): ImagingClient {
  if (!client) client = new ImagingClient()
  return client
}
