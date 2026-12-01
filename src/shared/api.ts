import type {
  AppInfo,
  AppSettings,
  ExportFile,
  MenuAction,
  OpenedImage,
  OpenedProject,
  SaveProjectResult
} from './types'

export interface SpriteSplitApi {
  openImageDialog: () => Promise<OpenedImage | null>
  readImage: (path: string) => Promise<OpenedImage>
  getPathForFile: (file: File) => string
  chooseExportDirectory: () => Promise<string | null>
  writePngs: (directory: string, files: ExportFile[]) => Promise<{ written: number }>
  saveProject: (json: string, suggestedName: string) => Promise<SaveProjectResult>
  openProject: () => Promise<OpenedProject | null>
  openFolder: (path: string) => Promise<void>
  showItemInFolder: (path: string) => Promise<void>
  getSettings: () => Promise<AppSettings>
  patchSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>
  getAppInfo: () => Promise<AppInfo>
  onMenuAction: (callback: (action: MenuAction) => void) => () => void
}
