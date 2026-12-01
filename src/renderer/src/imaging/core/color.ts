export interface RGB {
  r: number
  g: number
  b: number
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function hexToRgb(hex: string): RGB {
  let value = hex.trim().replace(/^#/, '')
  if (value.length === 3) {
    value = value
      .split('')
      .map((character) => character + character)
      .join('')
  }
  if (!/^[0-9a-fA-F]{6}$/.test(value)) {
    return { r: 255, g: 255, b: 255 }
  }
  const parsed = Number.parseInt(value, 16)
  return {
    r: (parsed >> 16) & 255,
    g: (parsed >> 8) & 255,
    b: parsed & 255
  }
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (channel: number): string =>
    Math.round(clamp(channel, 0, 255))
      .toString(16)
      .padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export function colorDistanceSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2
  const dg = g1 - g2
  const db = b1 - b2
  return 0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db
}

export function colorDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  return Math.sqrt(colorDistanceSq(r1, g1, b1, r2, g2, b2))
}
