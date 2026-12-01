import type { AutoSliceSettings, BackgroundSettings, Rect } from '@shared/types'
import type { SourceAnalysis } from './core/analysis'
import type { BackgroundStats } from './core/background'
import type { DetectionStats } from './core/detection'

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

export interface DetectResult {
  sprites: Rect[]
  stats: DetectionStats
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

export interface WorkerDetectRequest {
  type: 'detect'
  jobId: number
  sourceId: number
  background: BackgroundSettings
  auto: AutoSliceSettings
}

export type WorkerRequest =
  | WorkerLoadRequest
  | WorkerProcessRequest
  | WorkerSampleRequest
  | WorkerDetectRequest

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
