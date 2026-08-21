import { desktopCapturer, screen, BrowserWindow, ipcMain, app, nativeImage, Notification, NativeImage } from 'electron'
import activeWindow from 'active-win'
import * as path from 'path'
import * as fs from 'fs'
import sharp, { OverlayOptions } from 'sharp'
import { BeautifyConfig } from '../../src/shared/styles'

export interface ScreenshotResult {
  savedPath: string
  width: number
  height: number
  dataUrl: string
}

interface Region {
  x: number
  y: number
  width: number
  height: number
}

interface VirtualScreen {
  bounds: Region
  scaleFactor: number
}

export class ScreenshotService {
  private overlayWindow: BrowserWindow | null = null
  private currentScreenshot: NativeImage | null = null
  private virtualScreen: VirtualScreen | null = null

  constructor() {
    ipcMain.handle('screenshot:get-current', () => {
      if (!this.currentScreenshot) return null
      return this.currentScreenshot.toDataURL()
    })
  }

  async captureScreen(mode: 'fullscreen' | 'region' | 'window', beautifyConfig: BeautifyConfig): Promise<ScreenshotResult | null> {
    try {
      const { screenshot, virtualScreen } = await this.captureVirtualScreen()
      this.currentScreenshot = screenshot
      this.virtualScreen = virtualScreen
      console.log('截图成功:', screenshot.getSize().width, 'x', screenshot.getSize().height)

      if (mode === 'fullscreen') return await this.saveWithBeautify(screenshot, beautifyConfig)

      const initialSelection = await this.findInitialSelection(virtualScreen.bounds)
      return await this.showOverlay(screenshot.toDataURL(), virtualScreen.bounds, initialSelection, beautifyConfig)
    } catch (error) {
      console.error('截图错误:', error)
      throw error
    }
  }

  async captureRegion(region: Region, beautifyConfig: BeautifyConfig): Promise<ScreenshotResult> {
    if (!this.currentScreenshot || !this.virtualScreen) throw new Error('没有截图数据')

    const { bounds, scaleFactor } = this.virtualScreen
    const scaled = {
      x: Math.round(region.x * scaleFactor),
      y: Math.round(region.y * scaleFactor),
      width: Math.round(region.width * scaleFactor),
      height: Math.round(region.height * scaleFactor),
    }
    console.log('裁剪区域:', scaled)
    return await this.saveWithBeautify(this.currentScreenshot.crop(scaled), beautifyConfig)
  }

  private async captureVirtualScreen(): Promise<{ screenshot: NativeImage; virtualScreen: VirtualScreen }> {
    const displays = screen.getAllDisplays()
    if (displays.length === 0) throw new Error('没有找到屏幕')

    const left = Math.min(...displays.map(display => display.bounds.x))
    const top = Math.min(...displays.map(display => display.bounds.y))
    const right = Math.max(...displays.map(display => display.bounds.x + display.bounds.width))
    const bottom = Math.max(...displays.map(display => display.bounds.y + display.bounds.height))
    const scaleFactor = Math.max(...displays.map(display => display.scaleFactor))
    const bounds = { x: left, y: top, width: right - left, height: bottom - top }

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: {
        width: Math.round(bounds.width * scaleFactor),
        height: Math.round(bounds.height * scaleFactor),
      },
    })
    if (sources.length === 0) throw new Error('没有找到屏幕')

    const composite = await Promise.all(displays.map(async (display, index) => {
      const source = sources.find(item => item.display_id === String(display.id)) || sources[index]
      if (!source) throw new Error(`没有找到显示器 ${display.id} 的截图`)
      return {
        input: await sharp(source.thumbnail.toPNG())
          .resize(Math.round(display.bounds.width * scaleFactor), Math.round(display.bounds.height * scaleFactor), { fit: 'fill' })
          .png()
          .toBuffer(),
        left: Math.round((display.bounds.x - bounds.x) * scaleFactor),
        top: Math.round((display.bounds.y - bounds.y) * scaleFactor),
      }
    }))

    const buffer = await sharp({
      create: {
        width: Math.round(bounds.width * scaleFactor),
        height: Math.round(bounds.height * scaleFactor),
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    }).composite(composite).png().toBuffer()

    return { screenshot: nativeImage.createFromBuffer(buffer), virtualScreen: { bounds, scaleFactor } }
  }

  private async findInitialSelection(virtualBounds: Region): Promise<Region | undefined> {
    try {
      const cursor = screen.getCursorScreenPoint()
      const openWindows = await activeWindow.getOpenWindows({ accessibilityPermission: false, screenRecordingPermission: false })
      const containingWindow = openWindows.find(window =>
        window.owner.processId !== process.pid &&
        this.containsPoint(window.bounds, cursor) &&
        window.bounds.width > 0 &&
        window.bounds.height > 0,
      )
      const foregroundWindow = containingWindow || await activeWindow({ accessibilityPermission: false, screenRecordingPermission: false })
      if (!foregroundWindow || foregroundWindow.owner.processId === process.pid) return undefined

      return this.toOverlayRegion(foregroundWindow.bounds, virtualBounds)
    } catch (error) {
      console.warn('窗口识别不可用，将使用自由圈选:', error)
      return undefined
    }
  }

  private containsPoint(bounds: Region, point: { x: number; y: number }) {
    return point.x >= bounds.x && point.x < bounds.x + bounds.width && point.y >= bounds.y && point.y < bounds.y + bounds.height
  }

  private toOverlayRegion(bounds: Region, virtualBounds: Region): Region | undefined {
    const left = Math.max(bounds.x, virtualBounds.x)
    const top = Math.max(bounds.y, virtualBounds.y)
    const right = Math.min(bounds.x + bounds.width, virtualBounds.x + virtualBounds.width)
    const bottom = Math.min(bounds.y + bounds.height, virtualBounds.y + virtualBounds.height)
    if (right <= left || bottom <= top) return undefined

    return { x: left - virtualBounds.x, y: top - virtualBounds.y, width: right - left, height: bottom - top }
  }

  private async saveWithBeautify(image: NativeImage, config: BeautifyConfig): Promise<ScreenshotResult> {
    const { width: imgWidth, height: imgHeight } = image.getSize()
    const padding = Math.max(0, config.padding || 0)
    const borderRadius = Math.max(0, config.borderRadius || 0)
    const canvasWidth = imgWidth + padding * 2
    const canvasHeight = imgHeight + padding * 2
    const roundedBuffer = await sharp(image.toPNG())
      .composite([{
        input: Buffer.from(`<svg width="${imgWidth}" height="${imgHeight}"><rect x="0" y="0" width="${imgWidth}" height="${imgHeight}" rx="${borderRadius}" ry="${borderRadius}" fill="#000"/></svg>`),
        blend: 'dest-in',
      }])
      .png()
      .toBuffer()

    const background = config.bgType === 'image' && config.bgImage
      ? { r: 0, g: 0, b: 0, alpha: 0 }
      : config.bgColor === 'transparent'
        ? { r: 0, g: 0, b: 0, alpha: 0 }
        : config.bgColor || '#FFFFFF'

    const composites: OverlayOptions[] = []
    if (config.bgType === 'image' && config.bgImage) {
      const backgroundBuffer = this.decodeDataUrl(config.bgImage)
      if (backgroundBuffer) {
        composites.push({
          input: await sharp(backgroundBuffer).resize(canvasWidth, canvasHeight, { fit: 'cover' }).png().toBuffer(),
          blend: 'over',
          top: 0,
          left: 0,
        })
      }
    }
    composites.push({ input: roundedBuffer, blend: 'over', top: padding, left: padding })

    const finalBuffer = await sharp({
      create: { width: canvasWidth, height: canvasHeight, channels: 4, background },
    }).composite(composites).png().toBuffer()

    const saveDir = path.join(app.getPath('pictures'), 'SnapWin')
    if (!fs.existsSync(saveDir)) fs.mkdirSync(saveDir, { recursive: true })
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const filename = `snapwin-${timestamp}.png`
    const filepath = path.join(saveDir, filename)
    fs.writeFileSync(filepath, finalBuffer)

    const dataUrl = 'data:image/png;base64,' + finalBuffer.toString('base64')
    new Notification({ title: '📸 截图已保存', body: filename }).show()
    return { savedPath: filepath, width: canvasWidth, height: canvasHeight, dataUrl }
  }

  private decodeDataUrl(value: string): Buffer | null {
    try {
      const match = value.match(/^data:image\/[\w.+-]+;base64,(.+)$/)
      return match ? Buffer.from(match[1], 'base64') : null
    } catch {
      return null
    }
  }

  private showOverlay(backgroundImage: string, bounds: Region, initialSelection: Region | undefined, beautifyConfig: BeautifyConfig): Promise<ScreenshotResult | null> {
    this.closeOverlay()
    this.overlayWindow = new BrowserWindow({
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      webPreferences: { contextIsolation: false, nodeIntegration: true },
    })
    this.overlayWindow.setAlwaysOnTop(true, 'screen-saver')
    this.overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

    return new Promise(resolve => {
      ipcMain.once('overlay:confirm', async (_event, region: Region) => {
        this.closeOverlay()
        try {
          resolve(await this.captureRegion(region, beautifyConfig))
        } catch (error) {
          console.error('处理选区失败:', error)
          resolve(null)
        }
      })
      ipcMain.once('overlay:cancel', () => {
        this.closeOverlay()
        resolve(null)
      })

      this.overlayWindow?.loadFile(path.join(__dirname, '../dist/overlay.html'))
      this.overlayWindow?.webContents.once('did-finish-load', () => {
        this.overlayWindow?.webContents.send('overlay:init', { backgroundImage, initialSelection })
      })
    })
  }

  closeOverlay() {
    if (this.overlayWindow) {
      this.overlayWindow.close()
      this.overlayWindow = null
    }
    ipcMain.removeAllListeners('overlay:confirm')
    ipcMain.removeAllListeners('overlay:cancel')
  }
}

export const screenshotService = new ScreenshotService()
