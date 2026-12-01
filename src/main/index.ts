import { app, BrowserWindow, Menu, nativeTheme, screen, shell } from 'electron'
import { join } from 'node:path'
import type { MenuAction, WindowBounds } from '@shared/types'
import { registerIpcHandlers } from './ipc'
import { getAppSettings, patchAppSettings } from './settings'

const GITHUB_URL = 'https://github.com/Regestea/SpriteSplit'

let mainWindow: BrowserWindow | null = null

function sendMenuAction(action: MenuAction): void {
  mainWindow?.webContents.send('menu:action', action)
}

function boundsAreVisible(bounds: WindowBounds): boolean {
  return screen.getAllDisplays().some((display) => {
    const area = display.workArea
    const horizontal = bounds.x < area.x + area.width && bounds.x + bounds.width > area.x
    const vertical = bounds.y < area.y + area.height && bounds.y + bounds.height > area.y
    return horizontal && vertical
  })
}

function buildMenu(): void {
  const isDev = !app.isPackaged

  const template: Electron.MenuItemConstructorOptions[] = [
    ...(process.platform === 'darwin'
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const }
            ]
          }
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Open Image…',
          accelerator: 'CmdOrCtrl+O',
          click: () => sendMenuAction('open-image')
        },
        {
          label: 'Open Project…',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => sendMenuAction('open-project')
        },
        { type: 'separator' },
        {
          label: 'Save Project…',
          accelerator: 'CmdOrCtrl+S',
          click: () => sendMenuAction('save-project')
        },
        {
          label: 'Export PNGs…',
          accelerator: 'CmdOrCtrl+E',
          click: () => sendMenuAction('export')
        },
        { type: 'separator' },
        process.platform === 'darwin' ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        ...(isDev
          ? [
              { role: 'reload' as const },
              { role: 'forceReload' as const },
              { role: 'toggleDevTools' as const },
              { type: 'separator' as const }
            ]
          : []),
        { role: 'togglefullscreen' as const }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Keyboard Shortcuts',
          accelerator: 'CmdOrCtrl+/',
          click: () => sendMenuAction('shortcuts')
        },
        { type: 'separator' },
        {
          label: 'About SpriteSplit',
          click: () => sendMenuAction('about')
        },
        {
          label: 'GitHub Repository',
          click: () => {
            void shell.openExternal(GITHUB_URL)
          }
        }
      ]
    }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

async function createWindow(): Promise<void> {
  const settings = await getAppSettings()
  const savedBounds = settings.windowBounds
  const bounds = savedBounds && boundsAreVisible(savedBounds) ? savedBounds : undefined

  const window = new BrowserWindow({
    width: bounds?.width ?? 1440,
    height: bounds?.height ?? 900,
    x: bounds?.x,
    y: bounds?.y,
    minWidth: 1120,
    minHeight: 720,
    show: false,
    backgroundColor: '#0b0d10',
    title: 'SpriteSplit',
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'win32' ? 'hidden' : 'default',
    titleBarOverlay:
      process.platform === 'win32'
        ? {
            color: '#0b0d10',
            symbolColor: '#e8edf4',
            height: 42
          }
        : undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false
    }
  })

  mainWindow = window
  window.setMenuBarVisibility(false)

  window.once('ready-to-show', () => {
    window.show()
  })

  window.on('close', () => {
    if (!window.isMaximized() && !window.isMinimized()) {
      void patchAppSettings({ windowBounds: window.getBounds() })
    }
  })

  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null
  })

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  window.webContents.on('will-navigate', (event, url) => {
    if (url !== window.webContents.getURL()) {
      event.preventDefault()
      if (url.startsWith('https://') || url.startsWith('http://')) {
        void shell.openExternal(url)
      }
    }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    await window.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    await window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

const gotLock = app.requestSingleInstanceLock()

if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(async () => {
    app.setAppUserModelId('com.regestea.spritesplit')
    nativeTheme.themeSource = 'dark'

    registerIpcHandlers()
    buildMenu()
    await createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        void createWindow()
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
