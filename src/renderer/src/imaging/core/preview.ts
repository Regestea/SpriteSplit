const MAX_PREVIEW_EDGE = 2048

export async function createPreviewBitmap(source: ImageData): Promise<ImageBitmap> {
  const scale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(source.width, source.height))
  const previewWidth = Math.max(1, Math.round(source.width * scale))
  const previewHeight = Math.max(1, Math.round(source.height * scale))

  if (scale === 1) {
    return createImageBitmap(source)
  }

  const sourceCanvas = new OffscreenCanvas(source.width, source.height)
  const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true })
  if (!sourceContext) throw new Error('Could not prepare the preview canvas.')
  sourceContext.putImageData(source, 0, 0)

  const previewCanvas = new OffscreenCanvas(previewWidth, previewHeight)
  const previewContext = previewCanvas.getContext('2d')
  if (!previewContext) throw new Error('Could not prepare the preview canvas.')
  previewContext.imageSmoothingEnabled = true
  previewContext.imageSmoothingQuality = 'high'
  previewContext.drawImage(sourceCanvas, 0, 0, previewWidth, previewHeight)

  return createImageBitmap(previewCanvas)
}
