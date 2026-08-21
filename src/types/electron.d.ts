import type { BeautifyConfig } from '../shared/styles'
import type { ThemeId, ThemeState } from '../shared/theme'

interface ScreenshotResult {
  width: number
  height: number
  dataUrl: string
  copiedToClipboard: boolean
}

interface SaveScreenshotResult {
  success: boolean
  savedPath?: string
  error?: string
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
      onScreenshotComplete: (callback: (result: ScreenshotResult) => void) => () => void
      onOverlayInit?: (callback: (data: { backgroundImage: string }) => void) => void
      confirmRegion?: (region: { x: number; y: number; width: number; height: number }) => void
      cancelOverlay?: () => void
      saveScreenshot: (dataUrl: string) => Promise<SaveScreenshotResult>
    }
  }
}

export {}
