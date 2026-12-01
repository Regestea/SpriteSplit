import type { BackgroundAnalysis, ResolvedEdgeStyle } from '@shared/types'
import { colorDistanceSq, rgbToHex } from './color'

export interface SourceAnalysis extends BackgroundAnalysis {
  uniqueColors: number
  partialAlphaRatio: number
  borderTransparentRatio: number
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  values.sort((a, b) => a - b)
  return values[Math.floor(values.length / 2)] ?? 0
}

function estimateBackgroundColor(
  data: Uint8ClampedArray,
  width: number,
  height: number
): string {
  const border = Math.max(1, Math.min(3, Math.floor(Math.min(width, height) * 0.01)))
  const reds: number[] = []
  const greens: number[] = []
  const blues: number[] = []

  const addPixel = (x: number, y: number): void => {
    const index = (y * width + x) * 4
    if (data[index + 3] < 200) return
    reds.push(data[index])
    greens.push(data[index + 1])
    blues.push(data[index + 2])
  }

  for (let y = 0; y < height; y += 1) {
    for (let offset = 0; offset < border && offset < width; offset += 1) {
      addPixel(offset, y)
      addPixel(width - 1 - offset, y)
    }
  }

  for (let x = 0; x < width; x += 1) {
    for (let offset = 0; offset < border && offset < height; offset += 1) {
      addPixel(x, offset)
      addPixel(x, height - 1 - offset)
    }
  }

  if (reds.length === 0) return '#ffffff'

  const baseR = median(reds)
  const baseG = median(greens)
  const baseB = median(blues)

  let sumR = 0
  let sumG = 0
  let sumB = 0
  let count = 0

  for (let index = 0; index < reds.length; index += 1) {
    if (colorDistanceSq(reds[index], greens[index], blues[index], baseR, baseG, baseB) <= 65 * 65) {
      sumR += reds[index]
      sumG += greens[index]
      sumB += blues[index]
      count += 1
    }
  }

  if (count === 0) return rgbToHex(baseR, baseG, baseB)
  return rgbToHex(sumR / count, sumG / count, sumB / count)
}

export function analyzeSource(
  data: Uint8ClampedArray,
  width: number,
  height: number
): SourceAnalysis {
  const pixels = width * height
  let transparent = 0
  let partial = 0
  let borderTransparent = 0
  let borderSamples = 0

  const sampled = new Set<number>()
  const step = Math.max(1, Math.floor(pixels / 24000))

  const sampleBorder = (x: number, y: number): void => {
    const alpha = data[(y * width + x) * 4 + 3]
    borderSamples += 1
    if (alpha < 32) borderTransparent += 1
  }

  for (let x = 0; x < width; x += 1) {
    sampleBorder(x, 0)
    if (height > 1) sampleBorder(x, height - 1)
  }

  for (let y = 0; y < height; y += 1) {
    sampleBorder(0, y)
    if (width > 1) sampleBorder(width - 1, y)
  }

  for (let pixel = 0; pixel < pixels; pixel += 1) {
    const offset = pixel * 4
    const alpha = data[offset + 3]
    if (alpha < 250) transparent += 1
    if (alpha > 0 && alpha < 250) partial += 1

    if (alpha > 0 && pixel % step === 0 && sampled.size <= 4096) {
      const packed = (data[offset] << 16) | (data[offset + 1] << 8) | data[offset + 2]
      sampled.add(packed)
    }
  }

  const uniqueColors = sampled.size
  const transparentRatio = transparent / pixels
  const partialAlphaRatio = partial / pixels
  const borderTransparentRatio = borderSamples > 0 ? borderTransparent / borderSamples : 0

  const alphaMode = borderTransparentRatio > 0.3 || transparentRatio > 0.4
  const suggestedEdge: ResolvedEdgeStyle =
    uniqueColors <= 320 && !(alphaMode && partialAlphaRatio > 0.002) ? 'hard' : 'soft'

  return {
    alphaMode,
    color: estimateBackgroundColor(data, width, height),
    suggestedEdge,
    transparentRatio,
    uniqueColors,
    partialAlphaRatio,
    borderTransparentRatio
  }
}
