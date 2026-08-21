import type { BeautifyConfig } from '../shared/styles'
import type { ThemeId, ThemeState } from '../shared/theme'

interface ScreenshotResult {
  savedPath: string
  width: number
  height: number
  dataUrl: string
}

declare global {
  interface Window {
    snapwin: {
      getShortcut: () => Promise<string>
      setShortcut: (shortcut: string) => Promise<{ success: boolean; shortcut: string }>
      getSavePath: () => Promise<string>
      setSavePath: (path: string) => Promise<boolean>
      getBeautifyConfig: () => Promise<BeautifyConfig[]>
      setBeautifyConfig: (configs: BeautifyConfig[]) => Promise<boolean>
      getCurrentStyle: () => Promise<BeautifyConfig>
      setCurrentStyle: (config: BeautifyConfig) => Promise<boolean>
      getTheme: () => Promise<ThemeState>
      setTheme: (theme: ThemeId, accentColor: string) => Promise<ThemeState>
      onThemeChanged: (callback: (state: ThemeState) => void) => () => void
      onScreenshotComplete: (callback: (result: ScreenshotResult) => void) => void
      onOverlayInit?: (callback: (data: { backgroundImage: string }) => void) => void
      confirmRegion?: (region: { x: number; y: number; width: number; height: number }) => void
      cancelOverlay?: () => void
      copyToClipboard: (dataUrl: string) => Promise<boolean>
    }
  }
}

export {}
