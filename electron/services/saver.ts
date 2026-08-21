import { ipcMain, clipboard, nativeImage } from 'electron'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { existsSync } from 'fs'
import { storeService } from './store'

export class SaverService {
  constructor() {
    this.registerHandlers()
  }

  private registerHandlers() {
    ipcMain.handle('screenshot:save', async (_event, dataUrl: string) => {
      return this.saveScreenshot(dataUrl)
    })

    ipcMain.handle('screenshot:copy', async (_event, dataUrl: string) => {
      return this.copyToClipboard(dataUrl)
    })
  }

  async saveScreenshot(dataUrl: string): Promise<string> {
    const savePath = await storeService.ensureSavePath()
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename = `screenshot-${timestamp}.png`
    const filepath = path.join(savePath, filename)

    // 移除 data:image/png;base64, 前缀
    const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, '')
    const buffer = Buffer.from(base64Data, 'base64')

    await writeFile(filepath, buffer)
    return filepath
  }

  copyToClipboard(dataUrl: string): boolean {
    try {
      const image = nativeImage.createFromDataURL(dataUrl)
      clipboard.writeImage(image)
      return true
    } catch (error) {
      console.error('Failed to copy to clipboard:', error)
      return false
    }
  }
}

export const saverService = new SaverService()