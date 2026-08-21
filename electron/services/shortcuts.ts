import { globalShortcut, ipcMain } from 'electron'

export interface ShortcutConfig {
  screenshot: string
  fullscreen: string
  window: string
}

const DEFAULT_SHORTCUTS: ShortcutConfig = {
  screenshot: 'CommandOrControl+Shift+A',
  fullscreen: 'CommandOrControl+Shift+F',
  window: 'CommandOrControl+Shift+W',
}

export class ShortcutService {
  private callbacks: Map<string, () => void> = new Map()
  private currentShortcuts: ShortcutConfig = DEFAULT_SHORTCUTS

  constructor() {
    this.registerHandlers()
  }

  private registerHandlers() {
    ipcMain.handle('shortcuts:get', () => {
      return this.currentShortcuts
    })

    ipcMain.handle('shortcuts:update', async (_event, newShortcuts: ShortcutConfig) => {
      return this.updateShortcuts(newShortcuts)
    })
  }

  registerCallback(action: string, callback: () => void) {
    this.callbacks.set(action, callback)
  }

  async registerAll(shortcuts: ShortcutConfig): Promise<boolean> {
    globalShortcut.unregisterAll()

    for (const [action, accelerator] of Object.entries(shortcuts)) {
      if (!accelerator) continue

      const callback = this.callbacks.get(action)
      if (callback) {
        const success = globalShortcut.register(accelerator, callback)
        if (!success) {
          console.error(`Failed to register shortcut: ${accelerator}`)
          return false
        }
      }
    }

    this.currentShortcuts = shortcuts
    return true
  }

  async updateShortcuts(newShortcuts: ShortcutConfig): Promise<{ success: boolean; error?: string }> {
    try {
      const success = await this.registerAll(newShortcuts)
      if (success) {
        return { success: true }
      }
      return { success: false, error: '快捷键注册失败，可能已被占用' }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  }

  unregisterAll() {
    globalShortcut.unregisterAll()
  }
}

export const shortcutService = new ShortcutService()