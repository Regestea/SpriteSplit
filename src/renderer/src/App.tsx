import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent
} from 'react'
import type { AppSettings, MenuAction, OpenedImage } from '@shared/types'
import { cx } from './lib/cx'
import { humanizeError } from './lib/errors'
import { useEditorSelector } from './state/editorStore'
import { loadSheet } from './state/loadSheet'
import { Icon } from './components/Icon'
import { LogoMark } from './components/Logo'
import { Workspace } from './components/layout/Workspace'
import { TitleBar } from './components/layout/TitleBar'
import { WelcomeScreen } from './components/WelcomeScreen'
import { Button } from './components/ui/Button'
import { Modal } from './components/ui/Modal'
import { ToastProvider, useToast } from './components/ui/Toast'

const EMPTY_SETTINGS: AppSettings = { recentImages: [], recentProjects: [] }
const FALLBACK_INFO = {
  version: '0.1.0',
  platform: 'win32',
  githubUrl: 'https://github.com/Regestea/SpriteSplit'
}

const IMAGE_FILE_PATTERN = /\.(png|jpe?g|webp|bmp)$/i
const MAX_IMAGE_BYTES = 100 * 1024 * 1024

const SHORTCUT_GROUPS = [
  {
    title: 'File',
    items: [
      ['Open sprite sheet', 'Ctrl O'],
      ['Open project', 'Ctrl Shift O'],
      ['Save project', 'Ctrl S'],
      ['Export PNGs', 'Ctrl E']
    ]
  },
  {
    title: 'Canvas',
    items: [
      ['Pan', 'Space + drag'],
      ['Zoom at pointer', 'Wheel'],
      ['Fit to view', '0'],
      ['Actual size', '1'],
      ['Zoom in / out', '+ / -']
    ]
  }
]

function dragHasFiles(event: DragEvent<HTMLDivElement>): boolean {
  return Array.from(event.dataTransfer.types).includes('Files')
}

function AppContent() {
  const { toast } = useToast()

  const [settings, setSettings] = useState<AppSettings>(EMPTY_SETTINGS)
  const [appInfo, setAppInfo] = useState(FALLBACK_INFO)
  const [dragActive, setDragActive] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)

  const dialogRef = useRef(false)
  const dragDepth = useRef(0)

  const sheet = useEditorSelector((state) => state.sheet)
  const status = useEditorSelector((state) => state.status)

  const refreshSettings = useCallback(() => {
    void window.spriteSplit
      .getSettings()
      .then(setSettings)
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    let active = true

    void window.spriteSplit
      .getSettings()
      .then((next) => {
        if (active) setSettings(next)
      })
      .catch(() => undefined)

    void window.spriteSplit
      .getAppInfo()
      .then((next) => {
        if (active) setAppInfo(next)
      })
      .catch(() => undefined)

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    document.title = sheet ? `${sheet.name} — SpriteSplit` : 'SpriteSplit'
  }, [sheet])

  const consumeOpened = useCallback(
    async (opened: OpenedImage): Promise<void> => {
      const outcome = await loadSheet({
        path: opened.path || null,
        name: opened.name,
        bytes: opened.bytes
      })

      if (outcome.status === 'loaded') {
        refreshSettings()
        toast(`Opened ${opened.name}`, { tone: 'success', duration: 2400 })
      } else if (outcome.status === 'failed') {
        toast(outcome.message, { tone: 'error' })
      }
    },
    [refreshSettings, toast]
  )

  const openImage = useCallback(async (): Promise<void> => {
    if (dialogRef.current) return
    dialogRef.current = true

    try {
      const opened = await window.spriteSplit.openImageDialog()
      if (opened) await consumeOpened(opened)
    } catch (error) {
      toast(humanizeError(error), { tone: 'error' })
    } finally {
      dialogRef.current = false
    }
  }, [consumeOpened, toast])

  const openRecentImage = useCallback(
    async (path: string): Promise<void> => {
      try {
        const opened = await window.spriteSplit.readImage(path)
        await consumeOpened(opened)
      } catch (error) {
        toast(humanizeError(error), { tone: 'error' })
      }
    },
    [consumeOpened, toast]
  )

  const openDroppedFiles = useCallback(
    async (files: File[]): Promise<void> => {
      const file = files.find((candidate) => IMAGE_FILE_PATTERN.test(candidate.name))
      if (!file) {
        toast('Drop a PNG, JPG, WebP or BMP image.', { tone: 'error' })
        return
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast('Image is larger than the 100 MB limit.', { tone: 'error' })
        return
      }

      try {
        let path = ''
        try {
          path = window.spriteSplit.getPathForFile(file)
        } catch {
          path = ''
        }

        if (path) {
          const opened = await window.spriteSplit.readImage(path)
          await consumeOpened(opened)
        } else {
          const bytes = await file.arrayBuffer()
          await consumeOpened({ path: '', name: file.name, bytes })
        }
      } catch (error) {
        toast(humanizeError(error), { tone: 'error' })
      }
    },
    [consumeOpened, toast]
  )

  const projectUnavailable = useCallback(() => {
    toast('Project files are not available in this build yet.', { tone: 'info' })
  }, [toast])

  const exportUnavailable = useCallback(() => {
    toast('PNG export is not available in this build yet.', { tone: 'info' })
  }, [toast])

  useEffect(() => {
    return window.spriteSplit.onMenuAction((action: MenuAction) => {
      if (action === 'open-image') {
        void openImage()
      } else if (action === 'shortcuts') {
        setShortcutsOpen(true)
      } else if (action === 'about') {
        setAboutOpen(true)
      } else if (action === 'export') {
        exportUnavailable()
      } else {
        projectUnavailable()
      }
    })
  }, [exportUnavailable, openImage, projectUnavailable])

  const handleDragEnter = (event: DragEvent<HTMLDivElement>): void => {
    if (!dragHasFiles(event)) return
    event.preventDefault()
    dragDepth.current += 1
    setDragActive(true)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!dragHasFiles(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const handleDragLeave = (): void => {
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragActive(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault()
    dragDepth.current = 0
    setDragActive(false)
    void openDroppedFiles(Array.from(event.dataTransfer.files))
  }

  return (
    <div
      className={cx('app', dragActive && 'is-drop-target')}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <TitleBar
        fileName={sheet?.name ?? null}
        dirty={false}
        canUndo={false}
        canRedo={false}
        canSaveProject={false}
        canExport={false}
        onOpen={() => void openImage()}
        onSave={projectUnavailable}
        onExport={exportUnavailable}
        onUndo={() => undefined}
        onRedo={() => undefined}
      />

      {sheet ? (
        <Workspace onOpen={() => void openImage()} />
      ) : (
        <WelcomeScreen
          onOpenImage={() => void openImage()}
          onOpenProject={projectUnavailable}
          onOpenRecentImage={(path) => void openRecentImage(path)}
          onOpenRecentProject={projectUnavailable}
          onDropFiles={(files) => void openDroppedFiles(files)}
          recentImages={settings.recentImages}
          recentProjects={settings.recentProjects}
          version={appInfo.version}
          githubUrl={appInfo.githubUrl}
          busy={status === 'loading'}
        />
      )}

      {dragActive && sheet && (
        <div className="drop-overlay">
          <div className="drop-overlay-card">
            <span className="drop-overlay-icon">
              <Icon name="image" size={26} />
            </span>
            <strong>Drop to replace sprite sheet</strong>
            <span>PNG, JPG, WebP or BMP</span>
          </div>
        </div>
      )}

      <Modal
        open={shortcutsOpen}
        title="Keyboard shortcuts"
        subtitle="Everything you need to move around the sheet."
        width="md"
        onClose={() => setShortcutsOpen(false)}
        footer={
          <Button variant="secondary" onClick={() => setShortcutsOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="shortcut-groups">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className="shortcut-group">
              <h3>{group.title}</h3>
              <dl className="shortcut-list">
                {group.items.map(([label, keys]) => (
                  <div key={label} className="shortcut-row">
                    <dt>{label}</dt>
                    <dd>
                      {keys.split(' ').map((key) => (
                        <kbd key={key}>{key}</kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </Modal>

      <Modal
        open={aboutOpen}
        title="About SpriteSplit"
        width="sm"
        onClose={() => setAboutOpen(false)}
        footer={
          <>
            <a
              className="btn btn--secondary btn--md"
              href={appInfo.githubUrl}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="external" size={16} />
              <span>GitHub</span>
            </a>
            <Button variant="primary" onClick={() => setAboutOpen(false)}>
              Close
            </Button>
          </>
        }
      >
        <div className="about-card">
          <LogoMark size={52} />
          <div className="about-copy">
            <h3>SpriteSplit</h3>
            <span className="about-version">Version {appInfo.version}</span>
            <p>
              A local-first sprite sheet slicer. Remove flat backgrounds, detect sprites and
              export numbered transparent PNGs without uploading anything.
            </p>
          </div>
          <div className="about-meta">
            <span>
              <Icon name="shield" size={13} />
              Runs offline
            </span>
            <span>MIT licensed</span>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  )
}
