import { useEffect, useRef } from 'react'
import type { LoadedSheet } from '@renderer/state/editorStore'

const THUMB_SIZE = 34

export function SourceThumb({ sheet }: { sheet: LoadedSheet }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(THUMB_SIZE * dpr)
    canvas.height = Math.round(THUMB_SIZE * dpr)

    const context = canvas.getContext('2d')
    if (!context) return

    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    context.clearRect(0, 0, THUMB_SIZE, THUMB_SIZE)

    const scale = Math.min(THUMB_SIZE / sheet.width, THUMB_SIZE / sheet.height)
    const width = sheet.width * scale
    const height = sheet.height * scale
    context.imageSmoothingEnabled = sheet.analysis.suggestedEdge !== 'hard'
    context.imageSmoothingQuality = 'high'
    context.drawImage(sheet.preview, (THUMB_SIZE - width) / 2, (THUMB_SIZE - height) / 2, width, height)
  }, [sheet])

  return (
    <canvas
      ref={canvasRef}
      className="source-thumb-canvas"
      aria-hidden="true"
      style={{ width: THUMB_SIZE, height: THUMB_SIZE }}
    />
  )
}
