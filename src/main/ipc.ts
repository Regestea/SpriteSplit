import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { promises as fs } from 'node:fs'
import { basename, extname, isAbsolute, join } from 'node:path'
import type {
  AppInfo,
  AppSettings,
  ExportFile,
  OpenedImage,
  OpenedProject,
  SaveProjectResult
} from '@shared/types'
import {
  getAppSettings,
  patchAppSettings,
  recordRecentImage,
  recordRecentProject
} from './settings'

const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'bmp']
const IMAGE_EXTENSION_SET = new Set(IMAGE_EXTENSIONS.map((extension) => `.${extension}`))
const MAX_IMAGE_BYTES = 100 * 1024 * 1024
const MAX_PROJECT_BYTES = 20 * 1024 * 1024
const GITHUB_URL = 'https://github.com/Regestea/SpriteSplit'

function getWindow(): BrowserWindow | null {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null
}

function showOpenDialog(
  options: Electron.OpenDialogOptions
): Promise<Electron.OpenDialogReturnValue> {
  const window = getWindow()
  return window ? dialog.showOpenDialog(window, options) : dialog.showOpenDialog(options)
}

function showSaveDialog(
  options: Electron.SaveDialogOptions
): Promise<Electron.SaveDialogReturnValue> {
  const window = getWindow()
  return window ? dialog.showSaveDialog(window, options) : dialog.showSaveDialog(options)
}

async function readImageFile(filePath: string): Promise<OpenedImage> {
  const extension = extname(filePath).toLowerCase()

  if (!IMAGE_EXTENSION_SET.has(extension)) {
    throw new Error(`Unsupported image format "${extension || 'unknown'}".`)
  }

  const stat = await fs.stat(filePath)
  if (!stat.isFile()) throw new Error('The selected path is not a file.')
  if (stat.size > MAX_IMAGE_BYTES) throw new Error('Image is larger than the 100 MB limit.')

  const buffer = await fs.readFile(filePath)
  const bytes = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  ) as ArrayBuffer

  await recordRecentImage(filePath, basename(filePath))

  return { path: filePath, name: basename(filePath), bytes }
}

function sanitizeProjectName(name: string): string {
  const cleaned = Array.from(basename(name))
    .filter((character) => character.charCodeAt(0) >= 32)
    .join('')
  const base = cleaned
    .replace(/\.sprsplit$/i, '')
    .replace(/[<>:"/\\|?*]/g, '-')
    .trim()

  return `${base || 'untitled'}.sprsplit`
}

export function registerIpcHandlers(): void {
  ipcMain.handle('dialog:open-image', async (): Promise<OpenedImage | null> => {
    const settings = await getAppSettings()
    const result = await showOpenDialog({
      title: 'Open sprite sheet',
      buttonLabel: 'Open',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: IMAGE_EXTENSIONS }],
      defaultPath: settings.recentImages[0]?.path
    })

    if (result.canceled || !result.filePaths[0]) return null
    return readImageFile(result.filePaths[0])
  })

  ipcMain.handle('file:read-image', async (_event, filePath: string): Promise<OpenedImage> => {
    if (typeof filePath !== 'string' || !isAbsolute(filePath)) {
      throw new Error('Invalid image path.')
    }
    return readImageFile(filePath)
  })

  ipcMain.handle('dialog:choose-export-directory', async (): Promise<string | null> => {
    const settings = await getAppSettings()
    const result = await showOpenDialog({
      title: 'Choose export folder',
      buttonLabel: 'Choose folder',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: settings.lastExportDir
    })

    return result.canceled ? null : (result.filePaths[0] ?? null)
  })

  ipcMain.handle(
    'fs:write-pngs',
    async (_event, directory: string, files: ExportFile[]): Promise<{ written: number }> => {
      if (typeof directory !== 'string' || !isAbsolute(directory)) {
        throw new Error('Invalid export directory.')
      }
      if (!Array.isArray(files) || files.length === 0) {
        throw new Error('No files to export.')
      }

      await fs.mkdir(directory, { recursive: true })
      let written = 0

      for (const file of files) {
        if (!file || typeof file.name !== 'string' || !/^\d{1,6}\.png$/i.test(file.name)) {
          throw new Error('Invalid export filename.')
        }
        const raw = file.bytes as unknown
        let data: Buffer
        if (raw instanceof ArrayBuffer) {
          data = Buffer.from(raw)
        } else if (ArrayBuffer.isView(raw)) {
          data = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
        } else {
          throw new Error('Invalid export file data.')
        }
        await fs.writeFile(join(directory, file.name), data)
        written += 1
      }

      await patchAppSettings({ lastExportDir: directory })
      return { written }
    }
  )

  ipcMain.handle(
    'project:save',
    async (_event, json: string, suggestedName: string): Promise<SaveProjectResult> => {
      if (typeof json !== 'string' || json.length > MAX_PROJECT_BYTES) {
        throw new Error('Project data is too large.')
      }

      const result = await showSaveDialog({
        title: 'Save project',
        defaultPath: join(app.getPath('documents'), sanitizeProjectName(suggestedName)),
        filters: [{ name: 'SpriteSplit project', extensions: ['sprsplit'] }]
      })

      if (result.canceled || !result.filePath) return { canceled: true }

      await fs.writeFile(result.filePath, json, 'utf8')
      await recordRecentProject(result.filePath, basename(result.filePath))

      return { canceled: false, path: result.filePath }
    }
  )

  ipcMain.handle('project:open', async (): Promise<OpenedProject | null> => {
    const result = await showOpenDialog({
      title: 'Open project',
      properties: ['openFile'],
      filters: [{ name: 'SpriteSplit project', extensions: ['sprsplit'] }]
    })

    if (result.canceled || !result.filePaths[0]) return null

    const filePath = result.filePaths[0]
    const stat = await fs.stat(filePath)
    if (stat.size > MAX_PROJECT_BYTES) throw new Error('Project file is too large.')

    const content = await fs.readFile(filePath, 'utf8')
    await recordRecentProject(filePath, basename(filePath))

    return { path: filePath, content }
  })

  ipcMain.handle('shell:open-folder', async (_event, folderPath: string): Promise<void> => {
    if (typeof folderPath !== 'string' || !isAbsolute(folderPath)) {
      throw new Error('Invalid folder path.')
    }
    const error = await shell.openPath(folderPath)
    if (error) throw new Error(error)
  })

  ipcMain.handle('shell:show-item', async (_event, itemPath: string): Promise<void> => {
    shell.showItemInFolder(itemPath)
  })

  ipcMain.handle('settings:get', async (): Promise<AppSettings> => getAppSettings())

  ipcMain.handle(
    'settings:patch',
    async (_event, patch: Partial<AppSettings>): Promise<AppSettings> => {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
        throw new Error('Invalid settings update.')
      }
      return patchAppSettings(patch)
    }
  )

  ipcMain.handle('app:get-info', async (): Promise<AppInfo> => {
    return {
      version: app.getVersion(),
      platform: process.platform,
      githubUrl: GITHUB_URL
    }
  })
}
