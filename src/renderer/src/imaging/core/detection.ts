import type { AutoSliceSettings, Rect } from '@shared/types'
import { clamp } from './color'

export interface DetectionStats {
  count: number
  merged: number
  durationMs: number
}

export interface DetectionResult {
  sprites: Rect[]
  stats: DetectionStats
}

interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

const VISIBLE_ALPHA = 4
const SOLID_ALPHA = 24
const MAX_COMPONENTS = 20_000
const MAX_SPRITES = 4_000

function createBounds(): Bounds {
  return {
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxX: -1,
    maxY: -1
  }
}

function includePixel(bounds: Bounds, x: number, y: number): void {
  if (x < bounds.minX) bounds.minX = x
  if (y < bounds.minY) bounds.minY = y
  if (x > bounds.maxX) bounds.maxX = x
  if (y > bounds.maxY) bounds.maxY = y
}

function collectComponents(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  trim: boolean
): Rect[] {
  const total = width * height
  const visited = new Uint8Array(total)
  const boxes: Rect[] = []
  const stack: number[] = []

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const startIndex = y * width + x
      if (visited[startIndex] === 1 || data[startIndex * 4 + 3] <= VISIBLE_ALPHA) continue

      const weak = createBounds()
      const strong = createBounds()
      stack.length = 0
      stack.push(x, y)

      while (stack.length > 0) {
        const seedY = stack.pop() as number
        const seedX = stack.pop() as number
        const seedIndex = seedY * width + seedX

        if (visited[seedIndex] === 1) continue
        if (data[seedIndex * 4 + 3] <= VISIBLE_ALPHA) continue

        let left = seedX
        while (left > 0) {
          const index = seedY * width + left - 1
          if (visited[index] === 1 || data[index * 4 + 3] <= VISIBLE_ALPHA) break
          left -= 1
        }

        let right = seedX
        while (right < width - 1) {
          const index = seedY * width + right + 1
          if (visited[index] === 1 || data[index * 4 + 3] <= VISIBLE_ALPHA) break
          right += 1
        }

        for (let spanX = left; spanX <= right; spanX += 1) {
          const index = seedY * width + spanX
          visited[index] = 1
          includePixel(weak, spanX, seedY)

          if (data[index * 4 + 3] > SOLID_ALPHA) includePixel(strong, spanX, seedY)
        }

        const fromX = Math.max(0, left - 1)
        const toX = Math.min(width - 1, right + 1)

        for (const nextY of [seedY - 1, seedY + 1]) {
          if (nextY < 0 || nextY >= height) continue

          let runStart = -1
          for (let nextX = fromX; nextX <= toX; nextX += 1) {
            const index = nextY * width + nextX
            const eligible =
              visited[index] === 0 && data[index * 4 + 3] > VISIBLE_ALPHA

            if (eligible && runStart < 0) {
              runStart = nextX
            } else if (!eligible && runStart >= 0) {
              stack.push(runStart, nextY)
              runStart = -1
            }
          }

          if (runStart >= 0) stack.push(runStart, nextY)
        }
      }

      const bounds = trim && strong.maxX >= 0 ? strong : weak
      if (bounds.maxX < bounds.minX) continue

      boxes.push({
        x: bounds.minX,
        y: bounds.minY,
        w: bounds.maxX - bounds.minX + 1,
        h: bounds.maxY - bounds.minY + 1
      })

      if (boxes.length > MAX_COMPONENTS) {
        throw new Error(
          'Too many regions detected. Increase the minimum size or clean up the background.'
        )
      }
    }
  }

  return boxes
}

function mergeGapX(a: Rect, b: Rect): number {
  return Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w))
}

function mergeGapY(a: Rect, b: Rect): number {
  return Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h))
}

function union(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return {
    x,
    y,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y
  }
}

function mergeBoxes(boxes: Rect[], gap: number): { boxes: Rect[]; merged: number } {
  if (gap < 0 || boxes.length < 2) return { boxes, merged: 0 }

  let current = boxes
  let merged = 0
  let changed = true

  while (changed) {
    changed = false
    const result: Rect[] = []
    const used = new Array<boolean>(current.length).fill(false)

    for (let index = 0; index < current.length; index += 1) {
      if (used[index]) continue

      let box = { ...current[index] }
      used[index] = true
      let grew = true

      while (grew) {
        grew = false
        for (let other = index + 1; other < current.length; other += 1) {
          if (used[other]) continue
          const candidate = current[other]
          if (mergeGapX(box, candidate) <= gap && mergeGapY(box, candidate) <= gap) {
            box = union(box, candidate)
            used[other] = true
            merged += 1
            changed = true
            grew = true
          }
        }
      }

      result.push(box)
    }

    current = result
  }

  return { boxes: current, merged }
}

function medianHeight(boxes: Rect[]): number {
  const heights = boxes.map((box) => box.h).sort((a, b) => a - b)
  return heights[Math.floor(heights.length / 2)] ?? 0
}

function sortRowMajor(boxes: Rect[]): Rect[] {
  if (boxes.length < 2) return boxes

  const tolerance = Math.max(3, medianHeight(boxes) * 0.65)
  const sorted = [...boxes].sort((a, b) => {
    const centerA = a.y + a.h / 2
    const centerB = b.y + b.h / 2
    return centerA - centerB || a.x - b.x
  })

  const rows: Rect[][] = []
  let row: Rect[] = []
  let anchor = 0

  for (const box of sorted) {
    const center = box.y + box.h / 2

    if (row.length === 0) {
      row = [box]
      anchor = center
    } else if (center - anchor <= tolerance) {
      row.push(box)
    } else {
      rows.push(row)
      row = [box]
      anchor = center
    }
  }

  if (row.length > 0) rows.push(row)

  for (const entry of rows) {
    entry.sort((a, b) => a.x - b.x)
  }

  return rows.flat()
}

function padBoxes(boxes: Rect[], padding: number, width: number, height: number): Rect[] {
  if (padding <= 0) return boxes

  return boxes.map((box) => {
    const x = clamp(box.x - padding, 0, width - 1)
    const y = clamp(box.y - padding, 0, height - 1)
    const right = clamp(box.x + box.w + padding, 1, width)
    const bottom = clamp(box.y + box.h + padding, 1, height)
    return { x, y, w: right - x, h: bottom - y }
  })
}

export function detectAutoSprites(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  settings: AutoSliceSettings
): DetectionResult {
  const started = performance.now()
  const minSize = clamp(Math.round(settings.minSize), 1, 512)
  const mergeGap = clamp(Math.round(settings.mergeGap), 0, 64)
  const padding = clamp(Math.round(settings.padding), 0, 64)

  const raw = collectComponents(data, width, height, settings.trim)
  const merged = mergeBoxes(raw, mergeGap)
  const filtered = merged.boxes.filter((box) => box.w >= minSize && box.h >= minSize)

  if (filtered.length > MAX_SPRITES) {
    throw new Error(
      `Detected more than ${MAX_SPRITES} sprites. Increase the minimum size or clean up the background.`
    )
  }

  const ordered = sortRowMajor(filtered)
  const sprites = padBoxes(ordered, padding, width, height)

  return {
    sprites,
    stats: {
      count: sprites.length,
      merged: merged.merged,
      durationMs: performance.now() - started
    }
  }
}
