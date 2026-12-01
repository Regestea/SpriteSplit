import type { BackgroundSettings } from '@shared/types'
import type { SourceAnalysis } from './core/analysis'
import type { BackgroundStats } from './core/background'

export interface LoadResult {
  sourceId: number
  width: number
  height: number
  preview: ImageBitmap
  analysis: SourceAnalysis
  background: BackgroundSettings
  stats: BackgroundStats
}

export interface ProcessResult {
  sourceId: number
  preview: ImageBitmap
  stats: BackgroundStats
}

export interface SampleResult {
  color: string
}

export interface WorkerLoadRequest {
  type: 'load'
  jobId: number
  bytes: ArrayBuffer
}

export interface WorkerProcessRequest {
  type: 'process'
  jobId: number
  sourceId: number
  settings: BackgroundSettings
}

export interface WorkerSampleRequest {
  type: 'sample'
  jobId: number
  sourceId: number
  x: number
  y: number
}

export type WorkerRequest = WorkerLoadRequest | WorkerProcessRequest | WorkerSampleRequest

export interface WorkerResultMessage {
  type: 'result'
  jobId: number
  result: unknown
}

export interface WorkerErrorMessage {
  type: 'error'
  jobId: number
  message: string
}

export type WorkerResponse = WorkerResultMessage | WorkerErrorMessage
