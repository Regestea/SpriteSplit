import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import type { AppSettings, RecentEntry } from '@shared/types'

const EMPTY_SETTINGS: AppSettings = {
  recentImages: [],
  recentProjects: []
}

let cache: AppSettings | null = null
let writeChain: Promise<unknown> = Promise.resolve()

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

function normalize(parsed: Partial<AppSettings>): AppSettings {
  return {
    ...EMPTY_SETTINGS,
    ...parsed,
    recentImages: Array.isArray(parsed.recentImages) ? parsed.recentImages : [],
    recentProjects: Array.isArray(parsed.recentProjects) ? parsed.recentProjects : []
  }
}

export async function getAppSettings(): Promise<AppSettings> {
  if (cache) return cache

  try {
    const raw = await fs.readFile(settingsPath(), 'utf8')
    cache = normalize(JSON.parse(raw) as Partial<AppSettings>)
  } catch {
    cache = { ...EMPTY_SETTINGS }
  }

  return cache
}

export async function patchAppSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getAppSettings()
  const next = normalize({ ...current, ...patch })
  cache = next

  writeChain = writeChain
    .then(async () => {
      const target = settingsPath()
      const temp = `${target}.tmp`
      await fs.mkdir(dirname(target), { recursive: true })
      await fs.writeFile(temp, JSON.stringify(next, null, 2), 'utf8')
      await fs.rename(temp, target)
    })
    .catch(() => undefined)

  await writeChain
  return next
}

function withRecentEntry(list: RecentEntry[], entry: RecentEntry): RecentEntry[] {
  return [entry, ...list.filter((item) => item.path !== entry.path)].slice(0, 8)
}

export async function recordRecentImage(path: string, name: string): Promise<void> {
  const settings = await getAppSettings()
  await patchAppSettings({
    recentImages: withRecentEntry(settings.recentImages, { path, name, openedAt: Date.now() })
  })
}

export async function recordRecentProject(path: string, name: string): Promise<void> {
  const settings = await getAppSettings()
  await patchAppSettings({
    recentProjects: withRecentEntry(settings.recentProjects, { path, name, openedAt: Date.now() })
  })
}
