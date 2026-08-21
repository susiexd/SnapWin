import { app, BrowserWindow, Tray, Menu, nativeImage, nativeTheme, globalShortcut, ipcMain } from 'electron'
import * as path from 'path'
import * as fs from 'fs'
import { screenshotService } from './services/screenshot'
import {
  BeautifyConfig,
  BUILTIN_PRESETS,
  WHITE_PRESET_ID,
  findStyle,
  isBuiltinStyleId,
  isLegacyBuiltin,
} from '../src/shared/styles'
import {
  DEFAULT_ACCENT,
  DEFAULT_THEME,
  ThemeId,
  ThemeState,
  isThemeId,
  normalizeHex,
  resolveThemeMode,
} from '../src/shared/theme'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null

const configPath = path.join(app.getPath('userData'), 'config.json')
const DEFAULT_SHORTCUT = 'CommandOrControl+Shift+A'

interface Config {
  shortcut: string
  savePath: string
  styles: BeautifyConfig[]
  currentStyleId: string
  theme: ThemeId
  accentColor: string
}

const DEFAULT_CURRENT_STYLE_ID = WHITE_PRESET_ID

function normalizeConfig(parsed: Partial<Config>): Config {
  const sourceStyles = Array.isArray(parsed.styles) ? parsed.styles : []
  const styles = sourceStyles.filter(style => style && !isLegacyBuiltin(style.id) && !isBuiltinStyleId(style.id))
  const requestedId = parsed.currentStyleId
  const currentStyleId = requestedId && (isBuiltinStyleId(requestedId) || styles.some(style => style.id === requestedId))
    ? requestedId
    : DEFAULT_CURRENT_STYLE_ID
  const theme = isThemeId(parsed.theme) ? parsed.theme : DEFAULT_THEME
  const accentColor = normalizeHex(parsed.accentColor)

  return {
    shortcut: parsed.shortcut || DEFAULT_SHORTCUT,
    savePath: parsed.savePath || path.join(app.getPath('pictures'), 'SnapWin'),
    styles,
    currentStyleId,
    theme,
    accentColor,
  }
}

function loadConfig(): Config {
  try {
    const data = fs.readFileSync(configPath, 'utf-8')
    const parsed = JSON.parse(data) as Partial<Config>
    const normalized = normalizeConfig(parsed)
    if (JSON.stringify(parsed) !== JSON.stringify(normalized)) {
      saveConfig(normalized)
    }
    return normalized
  } catch {
    const defaults: Config = {
      shortcut: DEFAULT_SHORTCUT,
      savePath: path.join(app.getPath('pictures'), 'SnapWin'),
      styles: [],
      currentStyleId: DEFAULT_CURRENT_STYLE_ID,
      theme: DEFAULT_THEME,
      accentColor: DEFAULT_ACCENT,
    }
    saveConfig(defaults)
    return defaults
  }
}

function saveConfig(nextConfig: Config) {
  fs.writeFileSync(configPath, JSON.stringify(nextConfig, null, 2))
}

let config = loadConfig()

function resolveCurrentStyle(): BeautifyConfig {
  return findStyle([...BUILTIN_PRESETS, ...config.styles], config.currentStyleId) || BUILTIN_PRESETS[0]
}

function getThemeState(): ThemeState {
  return {
    theme: config.theme,
    accentColor: normalizeHex(config.accentColor),
    resolved: resolveThemeMode(config.theme, nativeTheme.shouldUseDarkColors),
  }
}

function applyNativeTheme(theme: ThemeId) {
  nativeTheme.themeSource = theme === 'system'
    ? 'system'
    : theme === 'light'
      ? 'light'
      : 'dark'
}

function broadcastTheme() {
  const state = getThemeState()
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('theme:changed', state)
  }
}

function setTheme(next: Partial<Pick<ThemeState, 'theme' | 'accentColor'>>): ThemeState {
  if (isThemeId(next.theme)) config.theme = next.theme
  if (next.accentColor !== undefined) config.accentColor = normalizeHex(next.accentColor, config.accentColor)
  applyNativeTheme(config.theme)
  saveConfig(config)
  broadcastTheme()
  return getThemeState()
}

function initializeTheme() {
  applyNativeTheme(config.theme)
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  } else {
    mainWindow.loadURL('http://localhost:5173')
  }
  mainWindow.webContents.on('did-finish-load', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    mainWindow.webContents.send('theme:changed', getThemeState())
  })
}

function createTray() {
  const icon = nativeImage.createEmpty()
  tray = new Tray(icon)

  const contextMenu = Menu.buildFromTemplate([
    { label: '📷 框选截图', click: () => triggerScreenshot('region') },
    { label: '▣ 窗口截图', click: () => triggerScreenshot('window') },
    { label: '🖥️ 全屏截图', click: () => triggerScreenshot('fullscreen') },
    { type: 'separator' },
    { label: '⚙️ 设置', click: () => mainWindow?.show() },
    { type: 'separator' },
    { label: '❌ 退出', click: () => {
      globalShortcut.unregisterAll()
      app.quit()
    }},
  ])

  tray.setToolTip('SnapWin')
  tray.setContextMenu(contextMenu)
}

function registerShortcut(shortcut: string): boolean {
  globalShortcut.unregisterAll()
  
  try {
    const success = globalShortcut.register(shortcut, () => {
      triggerScreenshot('region')
    })
    
    if (success) {
      console.log('快捷键注册成功:', shortcut)
    }
    
    return success
  } catch (err) {
    console.error('快捷键注册错误:', err)
    return false
  }
}

async function triggerScreenshot(mode: 'fullscreen' | 'region' | 'window') {
  console.log('开始截图:', mode)
  
  try {
    // 获取当前样式
    const currentStyle = resolveCurrentStyle()
    const result = await screenshotService.captureScreen(mode, currentStyle)
    
    if (result) {
      console.log('截图完成，已生成结果')
      mainWindow?.webContents.send('screenshot:complete', result)
    }
  } catch (error) {
    console.error('截图失败:', error)
    mainWindow?.webContents.send('screenshot:error', String(error))
  }
}

// IPC handlers
ipcMain.handle('shortcut:get', () => config.shortcut.replace('CommandOrControl', 'Cmd'))

ipcMain.handle('shortcut:set', (_event, newShortcut: string) => {
  const electronShortcut = newShortcut.replace(/Cmd/i, 'CommandOrControl').replace(/Ctrl/i, 'CommandOrControl')
  const success = registerShortcut(electronShortcut)
  if (success) {
    config.shortcut = electronShortcut
    saveConfig(config)
  }
  return { success, shortcut: config.shortcut.replace('CommandOrControl', 'Cmd') }
})

ipcMain.handle('theme:get', () => getThemeState())

ipcMain.handle('theme:set', (_event, next: Partial<Pick<ThemeState, 'theme' | 'accentColor'>>) => {
  return setTheme(next || {})
})

ipcMain.handle('savePath:get', () => config.savePath)

ipcMain.handle('savePath:set', (_event, newPath: string) => {
  config.savePath = newPath
  saveConfig(config)
  return true
})

ipcMain.handle('beautify:get-all', () => config.styles)

ipcMain.handle('beautify:set-all', (_event, newConfigs: BeautifyConfig[]) => {
  const customStyles = (Array.isArray(newConfigs) ? newConfigs : [])
    .filter(style => style && !isBuiltinStyleId(style.id) && !isLegacyBuiltin(style.id))
  config.styles = customStyles
  if (!isBuiltinStyleId(config.currentStyleId) && !config.styles.some(style => style.id === config.currentStyleId)) {
    config.currentStyleId = DEFAULT_CURRENT_STYLE_ID
  }
  saveConfig(config)
  return true
})

ipcMain.handle('beautify:get-current', () => resolveCurrentStyle())

ipcMain.handle('beautify:set-current', (_event, newStyle: BeautifyConfig) => {
  if (!newStyle || (!isBuiltinStyleId(newStyle.id) && !config.styles.some(style => style.id === newStyle.id))) {
    return false
  }
  config.currentStyleId = newStyle.id
  saveConfig(config)
  return true
})

ipcMain.handle('screenshot:save', (_event, dataUrl: string) => {
  try {
    const match = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/)
    if (!match) return { success: false, error: '无效的截图数据' }

    if (!fs.existsSync(config.savePath)) fs.mkdirSync(config.savePath, { recursive: true })
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const savedPath = path.join(config.savePath, `snapwin-${timestamp}.png`)
    fs.writeFileSync(savedPath, Buffer.from(match[1], 'base64'))
    return { success: true, savedPath }
  } catch (error) {
    console.error('手动保存截图失败:', error)
    return { success: false, error: '保存到设置路径失败' }
  }
})

app.whenReady().then(() => {
  initializeTheme()
  createWindow()
  createTray()
  registerShortcut(config.shortcut)

  nativeTheme.on('updated', () => {
    if (config.theme === 'system') broadcastTheme()
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {})

app.on('will-quit', () => globalShortcut.unregisterAll())