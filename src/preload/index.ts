import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { SpriteSplitApi } from '@shared/api'
import type { MenuAction } from '@shared/types'

const api: SpriteSplitApi = {
  openImageDialog: () => ipcRenderer.invoke('dialog:open-image'),
  readImage: (path) => ipcRenderer.invoke('file:read-image', path),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  chooseExportDirectory: () => ipcRenderer.invoke('dialog:choose-export-directory'),
  writePngs: (directory, files) => ipcRenderer.invoke('fs:write-pngs', directory, files),
  saveProject: (json, suggestedName) => ipcRenderer.invoke('project:save', json, suggestedName),
  openProject: () => ipcRenderer.invoke('project:open'),
  openFolder: (path) => ipcRenderer.invoke('shell:open-folder', path),
  showItemInFolder: (path) => ipcRenderer.invoke('shell:show-item', path),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  patchSettings: (patch) => ipcRenderer.invoke('settings:patch', patch),
  getAppInfo: () => ipcRenderer.invoke('app:get-info'),
  onMenuAction: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, action: MenuAction): void => {
      callback(action)
    }
    ipcRenderer.on('menu:action', listener)
    return () => {
      ipcRenderer.removeListener('menu:action', listener)
    }
  }
}

contextBridge.exposeInMainWorld('spriteSplit', api)
