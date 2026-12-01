import type { SourceAnalysis } from './core/analysis'

export interface LoadResult {
  width: number
  height: number
  preview: ImageBitmap
  analysis: SourceAnalysis
}

export interface WorkerLoadRequest {
  type: 'load'
  jobId: number
  bytes: ArrayBuffer
}

export type WorkerRequest = WorkerLoadRequest

export interface WorkerResultMessage {
  type: 'result'
  jobId: number
  result: unknown
  transfer?: Transferable[]
}

export interface WorkerErrorMessage {
  type: 'error'
  jobId: number
  message: string
}

export type WorkerResponse = WorkerResultMessage | WorkerErrorMessage
