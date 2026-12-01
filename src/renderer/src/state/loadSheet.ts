import { cancelBackgroundWork } from './background'
import { cancelDetection, scheduleDetection } from './detection'
import { getImagingClient } from '../imaging/workerClient'
import { editorStore } from './editorStore'

export interface SheetInput {
  path: string | null
  name: string
  bytes: ArrayBuffer
}

export type LoadOutcome =
  | { status: 'loaded' }
  | { status: 'failed'; message: string }
  | { status: 'superseded' }

let requestToken = 0

export async function loadSheet(input: SheetInput): Promise<LoadOutcome> {
  cancelBackgroundWork()
  cancelDetection()
  const token = ++requestToken
  const sizeBytes = input.bytes.byteLength
  editorStore.beginLoad(`Decoding ${input.name}…`)

  try {
    const result = await getImagingClient().load(input.bytes)

    if (token !== requestToken) {
      result.preview.close()
      return { status: 'superseded' }
    }

    editorStore.completeLoad(
      {
        sourceId: result.sourceId,
        path: input.path,
        name: input.name,
        width: result.width,
        height: result.height,
        sizeBytes,
        preview: result.preview,
        analysis: result.analysis
      },
      result.background,
      result.stats
    )

    scheduleDetection(20)

    return { status: 'loaded' }
  } catch (error) {
    if (token !== requestToken) return { status: 'superseded' }

    const message = error instanceof Error ? error.message : String(error)
    editorStore.failLoad(message)
    return { status: 'failed', message }
  }
}
