export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export type BackgroundMode = 'auto' | 'alpha' | 'color'
export type EdgeStyle = 'auto' | 'hard' | 'soft'
export type ResolvedEdgeStyle = 'hard' | 'soft'

export interface BackgroundSettings {
  mode: BackgroundMode
  color: string
  tolerance: number
  softness: number
  contiguous: boolean
  removeEnclosed: boolean
  edgeShrink: number
  feather: number
  despeckle: number
  spill: boolean
  edgeStyle: EdgeStyle
}

export type DetectionMode = 'auto' | 'grid' | 'manual'

export interface AutoSliceSettings {
  mergeGap: number
  minSize: number
  padding: number
  trim: boolean
}

export interface GridSliceSettings {
  cellWidth: number
  cellHeight: number
  offsetX: number
  offsetY: number
  gapX: number
  gapY: number
  padding: number
  trim: boolean
}

export interface DetectionSettings {
  mode: DetectionMode
  auto: AutoSliceSettings
  grid: GridSliceSettings
}

export interface SpriteRecord extends Rect {
  excluded: boolean
}

export interface SourceInfo {
  path: string | null
  name: string
  width: number
  height: number
}

export interface BackgroundAnalysis {
  alphaMode: boolean
  color: string
  suggestedEdge: ResolvedEdgeStyle
  transparentRatio: number
}

export interface OpenedImage {
  path: string
  name: string
  bytes: ArrayBuffer
}

export interface RecentEntry {
  path: string
  name: string
  openedAt: number
}

export interface WindowBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface AppSettings {
  recentImages: RecentEntry[]
  recentProjects: RecentEntry[]
  lastExportDir?: string
  windowBounds?: WindowBounds
}

export interface ExportFile {
  name: string
  bytes: ArrayBuffer
}

export interface ExportOptions {
  start: number
  digits: number
  padding: number
  createSubfolder: boolean
  subfolder: string
}

export interface ProjectSource {
  path: string | null
  name: string
  width: number
  height: number
}

export interface ProjectFile {
  app: 'SpriteSplit'
  version: 1
  savedAt: string
  source: ProjectSource
  background: BackgroundSettings
  detection: DetectionSettings
  sprites: SpriteRecord[]
}

export type MenuAction =
  | 'open-image'
  | 'open-project'
  | 'save-project'
  | 'export'
  | 'shortcuts'
  | 'about'

export interface AppInfo {
  version: string
  platform: string
  githubUrl: string
}

export interface OpenedProject {
  path: string
  content: string
}

export interface SaveProjectResult {
  canceled: boolean
  path?: string
}
