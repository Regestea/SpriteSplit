export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatZoom(zoom: number): string {
  const percentage = zoom * 100
  if (percentage < 10) return `${percentage.toFixed(1)}%`
  return `${Math.round(percentage)}%`
}

export function formatPercent(ratio: number): string {
  const percentage = ratio * 100
  if (percentage > 0 && percentage < 0.1) return '<0.1%'
  return `${percentage.toFixed(percentage >= 10 ? 0 : 1)}%`
}

export function extensionOf(name: string): string {
  const index = name.lastIndexOf('.')
  if (index < 0 || index === name.length - 1) return ''
  return name.slice(index + 1).toUpperCase()
}
