import { DEFAULT_BACKGROUND } from '@shared/defaults'
import type { BackgroundSettings, EdgeStyle, ResolvedEdgeStyle } from '@shared/types'
import type { SourceAnalysis } from './analysis'
import { clamp, colorDistance, hexToRgb, type RGB } from './color'

export interface BackgroundStats {
  removedRatio: number
  durationMs: number
  edge: ResolvedEdgeStyle
}

export interface BackgroundMatte {
  data: Uint8ClampedArray
  stats: BackgroundStats
}

export function createDefaultBackground(analysis: SourceAnalysis): BackgroundSettings {
  return {
    ...DEFAULT_BACKGROUND,
    mode: analysis.alphaMode ? 'alpha' : 'auto',
    color: analysis.color
  }
}

export function resolveEdgeStyle(style: EdgeStyle, analysis: SourceAnalysis): ResolvedEdgeStyle {
  return style === 'auto' ? analysis.suggestedEdge : style
}

function buildFactor(
  source: Uint8ClampedArray,
  total: number,
  background: RGB,
  tolerance: number,
  softness: number,
  hard: boolean
): Uint8Array {
  const factor = new Uint8Array(total)
  const toleranceDistance = clamp(tolerance, 0, 100) * 2.55
  const softnessDistance = clamp(softness, 0, 100) * 2.55

  for (let pixel = 0; pixel < total; pixel += 1) {
    const offset = pixel * 4
    const distance = colorDistance(
      source[offset],
      source[offset + 1],
      source[offset + 2],
      background.r,
      background.g,
      background.b
    )

    if (hard || softnessDistance < 0.5) {
      factor[pixel] = distance <= toleranceDistance ? 0 : 255
      continue
    }

    if (distance <= toleranceDistance) {
      factor[pixel] = 0
    } else if (distance >= toleranceDistance + softnessDistance) {
      factor[pixel] = 255
    } else {
      factor[pixel] = Math.round(((distance - toleranceDistance) / softnessDistance) * 255)
    }
  }

  return factor
}

function markConnected(factor: Uint8Array, width: number, height: number): Uint8Array {
  const total = width * height
  const connected = new Uint8Array(total)
  const stack: number[] = []

  const push = (index: number): void => {
    if (factor[index] < 255 && connected[index] === 0) {
      connected[index] = 1
      stack.push(index)
    }
  }

  for (let x = 0; x < width; x += 1) {
    push(x)
    if (height > 1) push((height - 1) * width + x)
  }

  for (let y = 0; y < height; y += 1) {
    push(y * width)
    if (width > 1) push(y * width + width - 1)
  }

  while (stack.length > 0) {
    const index = stack.pop() as number
    const x = index % width
    if (x > 0) push(index - 1)
    if (x < width - 1) push(index + 1)
    if (index >= width) push(index - width)
    if (index < total - width) push(index + width)
  }

  return connected
}

function despeckleAlpha(data: Uint8ClampedArray, width: number, height: number, passes: number): void {
  const iterations = clamp(Math.round(passes), 0, 4)
  if (iterations === 0) return

  for (let pass = 0; pass < iterations; pass += 1) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4
        if (data[offset + 3] < 24) continue

        let neighbors = 0
        for (let dy = -1; dy <= 1 && neighbors <= 1; dy += 1) {
          const ny = y + dy
          if (ny < 0 || ny >= height) continue
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue
            const nx = x + dx
            if (nx < 0 || nx >= width) continue
            if (data[(ny * width + nx) * 4 + 3] > 24) {
              neighbors += 1
              if (neighbors > 1) break
            }
          }
        }

        if (neighbors <= 1) data[offset + 3] = 0
      }
    }
  }
}

function shrinkAlpha(data: Uint8ClampedArray, width: number, height: number, passes: number): void {
  const iterations = clamp(Math.round(passes), 0, 8)
  if (iterations === 0) return

  const total = width * height
  let alpha = new Uint8ClampedArray(total)
  let next = new Uint8ClampedArray(total)

  for (let pixel = 0; pixel < total; pixel += 1) {
    alpha[pixel] = data[pixel * 4 + 3]
  }

  for (let pass = 0; pass < iterations; pass += 1) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let minimum = 255

        for (let dy = -1; dy <= 1 && minimum > 0; dy += 1) {
          const ny = y + dy
          if (ny < 0 || ny >= height) {
            minimum = 0
            break
          }
          const row = ny * width
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx
            const value = nx < 0 || nx >= width ? 0 : alpha[row + nx]
            if (value < minimum) minimum = value
            if (minimum === 0) break
          }
        }

        next[y * width + x] = minimum
      }
    }

    const swap = alpha
    alpha = next
    next = swap
  }

  for (let pixel = 0; pixel < total; pixel += 1) {
    data[pixel * 4 + 3] = alpha[pixel]
  }
}

function featherAlpha(data: Uint8ClampedArray, width: number, height: number, radiusSetting: number): void {
  const radius = clamp(Math.round(radiusSetting), 0, 8)
  if (radius === 0) return

  const total = width * height
  const alpha = new Uint8ClampedArray(total)
  const horizontal = new Uint8ClampedArray(total)
  const result = new Uint8ClampedArray(total)
  const window = radius * 2 + 1

  for (let pixel = 0; pixel < total; pixel += 1) {
    alpha[pixel] = data[pixel * 4 + 3]
  }

  for (let y = 0; y < height; y += 1) {
    const row = y * width
    let sum = 0

    for (let offset = -radius; offset <= radius; offset += 1) {
      sum += alpha[row + clamp(offset, 0, width - 1)]
    }

    for (let x = 0; x < width; x += 1) {
      horizontal[row + x] = Math.round(sum / window)
      sum +=
        alpha[row + clamp(x + radius + 1, 0, width - 1)] -
        alpha[row + clamp(x - radius, 0, width - 1)]
    }
  }

  for (let x = 0; x < width; x += 1) {
    let sum = 0

    for (let offset = -radius; offset <= radius; offset += 1) {
      sum += horizontal[clamp(offset, 0, height - 1) * width + x]
    }

    for (let y = 0; y < height; y += 1) {
      result[y * width + x] = Math.round(sum / window)
      sum +=
        horizontal[clamp(y + radius + 1, 0, height - 1) * width + x] -
        horizontal[clamp(y - radius, 0, height - 1) * width + x]
    }
  }

  for (let pixel = 0; pixel < total; pixel += 1) {
    data[pixel * 4 + 3] = result[pixel]
  }
}

function suppressSpill(
  data: Uint8ClampedArray,
  source: Uint8ClampedArray,
  total: number,
  background: RGB
): void {
  for (let pixel = 0; pixel < total; pixel += 1) {
    const offset = pixel * 4
    const alpha = data[offset + 3]

    if (alpha === 0) {
      data[offset] = 0
      data[offset + 1] = 0
      data[offset + 2] = 0
      continue
    }

    if (alpha === 255 || source[offset + 3] < 250) continue

    const ratio = alpha / 255
    const inverse = 1 - ratio
    data[offset] = Math.round(clamp((source[offset] - inverse * background.r) / ratio, 0, 255))
    data[offset + 1] = Math.round(clamp((source[offset + 1] - inverse * background.g) / ratio, 0, 255))
    data[offset + 2] = Math.round(clamp((source[offset + 2] - inverse * background.b) / ratio, 0, 255))
  }
}

export function removeBackground(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  settings: BackgroundSettings,
  analysis: SourceAnalysis
): BackgroundMatte {
  const started = performance.now()
  const total = width * height
  const data = new Uint8ClampedArray(source)
  const edge = resolveEdgeStyle(settings.edgeStyle, analysis)
  const background = hexToRgb(settings.color)

  if (settings.mode !== 'alpha') {
    const factor = buildFactor(
      source,
      total,
      background,
      settings.tolerance,
      settings.softness,
      edge === 'hard'
    )

    if (settings.contiguous && !settings.removeEnclosed) {
      const connected = markConnected(factor, width, height)
      for (let pixel = 0; pixel < total; pixel += 1) {
        if (factor[pixel] < 255 && connected[pixel] === 0) factor[pixel] = 255
      }
    }

    for (let pixel = 0; pixel < total; pixel += 1) {
      const value = factor[pixel]
      if (value === 255) continue
      const offset = pixel * 4
      const alpha = data[offset + 3]
      data[offset + 3] = value === 0 || alpha === 0 ? 0 : Math.round((alpha * value) / 255)
    }
  }

  despeckleAlpha(data, width, height, settings.despeckle)
  shrinkAlpha(data, width, height, settings.edgeShrink)
  featherAlpha(data, width, height, settings.feather)

  if (settings.spill && settings.mode !== 'alpha') {
    suppressSpill(data, source, total, background)
  }

  let removed = 0
  for (let pixel = 0; pixel < total; pixel += 1) {
    if (data[pixel * 4 + 3] === 0) removed += 1
  }

  return {
    data,
    stats: {
      removedRatio: total > 0 ? removed / total : 0,
      durationMs: performance.now() - started,
      edge
    }
  }
}
