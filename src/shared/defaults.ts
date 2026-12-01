import type { AutoSliceSettings, BackgroundSettings, DetectionSettings, GridSliceSettings } from './types'

export const DEFAULT_BACKGROUND: BackgroundSettings = {
  mode: 'auto',
  color: '#ffffff',
  tolerance: 16,
  softness: 35,
  contiguous: true,
  removeEnclosed: false,
  edgeShrink: 0,
  feather: 0,
  despeckle: 0,
  spill: true,
  edgeStyle: 'auto'
}

export const DEFAULT_AUTO_SLICE: AutoSliceSettings = {
  mergeGap: 2,
  minSize: 4,
  padding: 0,
  trim: true
}

export const DEFAULT_GRID_SLICE: GridSliceSettings = {
  cellWidth: 64,
  cellHeight: 64,
  offsetX: 0,
  offsetY: 0,
  gapX: 0,
  gapY: 0,
  padding: 0,
  trim: true
}

export const DEFAULT_DETECTION: DetectionSettings = {
  mode: 'auto',
  auto: DEFAULT_AUTO_SLICE,
  grid: DEFAULT_GRID_SLICE
}
