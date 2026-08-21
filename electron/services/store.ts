import { ipcMain, app } from 'electron'
import { readFile, writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { existsSync } from 'fs'

interface AppSettings {
  shortcuts: {
    screenshot: string
    fullscreen: string
    window: string
  }
  defaultStyle: {
    padding: number
    borderRadius: number
    borderWidth: number
    borderColor: string
    backgroundColor: string
    backgroundType: 'solid' | 'gradient' | 'image'
    gradientColors: string[]
  }
  savePath: string // 截图保存路径
}

const DEFAULT_SETTINGS: AppSettings = {
  shortcuts: {
    screenshot: 'CommandOrControl+Shift+A',
    fullscreen: 'CommandOrControl+Shift+F',
    window: 'CommandOrControl+Shift+W',
  },
  defaultStyle: {
    padding: 40,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#ffffff',
    backgroundColor: '#1a1a2e',
    backgroundType: 'solid',
    gradientColors: ['#667eea', '#764ba2'],
  },
  savePath: '', // 默认使用用户图片目录下的 SnapWin 文件夹
}

export class StoreService {
  private dataPath: string
  private settingsPath: string
  private settings: AppSettings
  private initialized = false

  constructor() {
    this.dataPath = path.join(app.getPath('userData'), 'data')
    this.settingsPath = path.join(this.dataPath, 'settings.json')
    this.settings = DEFAULT_SETTINGS
    this.init()
  }

  private async init() {
    if (!existsSync(this.dataPath)) {
      await mkdir(this.dataPath, { recursive: true })
    }

    try {
      const settingsData = await readFile(this.settingsPath, 'utf-8')
      this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(settingsData) }
    } catch {
      await this.saveSettings(this.settings)
    }

    this.initialized = true
    this.registerHandlers()
  }

  private registerHandlers() {
    ipcMain.handle('settings:get', () => this.settings)
    ipcMain.handle('settings:save', async (_event, settings: Partial<AppSettings>) => {
      return this.saveSettings({ ...this.settings, ...settings })
    })

    ipcMain.handle('savePath:get', () => {
      return this.getSavePath()
    })

    ipcMain.handle('savePath:set', async (_event, savePath: string) => {
      this.settings.savePath = savePath
      await this.saveSettings(this.settings)
      return true
    })
  }

  private async saveSettings(settings: AppSettings) {
    this.settings = settings
    await writeFile(this.settingsPath, JSON.stringify(settings, null, 2))
    return true
  }

  async getSettings(): Promise<AppSettings> {
    return this.settings
  }

  getSavePath(): string {
    if (this.settings.savePath) {
      return this.settings.savePath
    }
    // 默认使用用户图片目录下的 SnapWin 文件夹
    return path.join(app.getPath('pictures'), 'SnapWin')
  }

  async ensureSavePath() {
    const savePath = this.getSavePath()
    if (!existsSync(savePath)) {
      await mkdir(savePath, { recursive: true })
    }
    return savePath
  }
}

export const storeService = new StoreService()