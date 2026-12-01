import { useEffect, useState } from 'react'
import type { AppSettings } from '@shared/types'
import { ToastProvider } from './components/ui/Toast'
import { TitleBar } from './components/layout/TitleBar'
import { WelcomeScreen } from './components/WelcomeScreen'

const EMPTY_SETTINGS: AppSettings = { recentImages: [], recentProjects: [] }
const FALLBACK_INFO = {
  version: '0.1.0',
  platform: 'win32',
  githubUrl: 'https://github.com/Regestea/SpriteSplit'
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(EMPTY_SETTINGS)
  const [appInfo, setAppInfo] = useState(FALLBACK_INFO)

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

  return (
    <ToastProvider>
      <div className="app">
        <TitleBar
          fileName={null}
          dirty={false}
          hasSource={false}
          canUndo={false}
          canRedo={false}
          onOpen={() => undefined}
          onSave={() => undefined}
          onExport={() => undefined}
          onUndo={() => undefined}
          onRedo={() => undefined}
        />
        <WelcomeScreen
          onOpenImage={() => undefined}
          onOpenProject={() => undefined}
          onOpenRecentImage={() => undefined}
          onOpenRecentProject={() => undefined}
          recentImages={settings.recentImages}
          recentProjects={settings.recentProjects}
          version={appInfo.version}
          githubUrl={appInfo.githubUrl}
        />
      </div>
    </ToastProvider>
  )
}
