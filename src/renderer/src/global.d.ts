import type { SpriteSplitApi } from '@shared/api'

declare global {
  interface Window {
    spriteSplit: SpriteSplitApi
  }
}

export {}
