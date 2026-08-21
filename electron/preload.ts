import { contextBridge, ipcRenderer } from 'electron'
import type { BeautifyConfig } from '../src/shared/styles'
import type { ThemeState, ThemeId } from '../src/shared/theme'

interface ScreenshotResult {
  savedPath: string
  width: number
  height: number
  dataUrl: string
}

contextBridge.exposeInMainWorld('snapwin', {
  getShortcut: () => ipcRenderer.invoke('shortcut:get'),
  setShortcut: (shortcut: string) => ipcRenderer.invoke('shortcut:set', shortcut),
  getSavePath: () => ipcRenderer.invoke('savePath:get'),
  setSavePath: (path: string) => ipcRenderer.invoke('savePath:set', path),
  getBeautifyConfig: (): Promise<BeautifyConfig[]> => ipcRenderer.invoke('beautify:get-all'),
  setBeautifyConfig: (configs: BeautifyConfig[]): Promise<boolean> => ipcRenderer.invoke('beautify:set-all', configs),
  getCurrentStyle: (): Promise<BeautifyConfig> => ipcRenderer.invoke('beautify:get-current'),
  setCurrentStyle: (config: BeautifyConfig): Promise<boolean> => ipcRenderer.invoke('beautify:set-current', config),
  getTheme: (): Promise<ThemeState> => ipcRenderer.invoke('theme:get'),
  setTheme: (theme: ThemeId, accentColor: string): Promise<ThemeState> => ipcRenderer.invoke('theme:set', { theme, accentColor }),
  onThemeChanged: (callback: (state: ThemeState) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: ThemeState) => callback(state)
    ipcRenderer.on('theme:changed', listener)
    return () => ipcRenderer.removeListener('theme:changed', listener)
  },
  onScreenshotComplete: (callback: (result: ScreenshotResult) => void) => {
    ipcRenderer.on('screenshot:complete', (_event, result) => callback(result))
  },
  copyToClipboard: (dataUrl: string) => ipcRenderer.invoke('clipboard:write', dataUrl),
})

export {}
