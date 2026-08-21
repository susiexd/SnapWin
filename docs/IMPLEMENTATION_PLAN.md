# SnapWin 实现计划

> **For Hermes:** 使用 subagent-driven-development 逐任务执行此计划。

**Goal:** 打造一款 Windows 平台的高质感截图美化工具，对标 CleanShot X，支持快捷键截图、自动美化边框、多种截图方式和丰富的样式定制。

**Architecture:** Electron 主进程负责系统托盘、全局快捷键、窗口管理和截图底层调用；React 渲染进程负责 UI 界面、Canvas 图像处理和样式渲染；本地 JSON 存储用户设置和截图历史。

**Tech Stack:** Electron 33 + React 18 + Vite 5 + TypeScript + Tailwind CSS + Canvas API

---

## 模块总览

```
SnapWin/
├── package.json
├── electron/
│   ├── main.ts                 # 主进程入口：托盘、快捷键、窗口
│   ├── preload.ts              # IPC 桥接层
│   └── services/
│       ├── screenshot.ts       # 截图服务（调用系统截图）
│       ├── shortcuts.ts        # 快捷键管理
│       └── store.ts            # 本地存储服务
├── src/
│   ├── App.tsx                 # React 主入口
│   ├── components/
│   │   ├── Overlay/            # 截图覆盖层（框选、窗口识别）
│   │   ├── Editor/             # 截图编辑器（美化、标注）
│   │   ├── Settings/           # 设置面板
│   │   └── History/            # 历史记录
│   ├── hooks/
│   │   └── useScreenshot.ts    # 截图相关逻辑
│   ├── utils/
│   │   ├── canvas.ts           # Canvas 绘制工具
│   │   └── styles.ts           # 样式预设
│   └── types/
│       └── index.ts            # TypeScript 类型定义
└── resources/
    └── tray.ico                # 系统托盘图标
```

---

## Phase 1: 项目初始化与基础架构

### Task 1: 创建 Electron + React + Vite 项目

**Objective:** 初始化项目骨架，配置 TypeScript 和构建工具。

**Files:**
- Create: `mysusie/SnapWin/package.json`
- Create: `mysusie/SnapWin/vite.config.ts`
- Create: `mysusie/SnapWin/tsconfig.json`

**Step 1: 初始化 npm 项目**

```bash
cd mysusie/SnapWin
npm init -y
```

**Step 2: 安装依赖**

```bash
npm install electron react react-dom
npm install -D vite @vitejs/plugin-react typescript @types/react @types/react-dom @types/node electron-builder concurrently wait-on
```

**Step 3: 创建 package.json 配置**

```json
{
  "name": "snapwin",
  "version": "1.0.0",
  "description": "Windows screenshot beautification tool",
  "main": "dist-electron/main.js",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build && electron-builder",
    "electron:dev": "concurrently \"vite\" \"wait-on http://localhost:5173 && electron .\"",
    "electron:build": "vite build && electron-builder"
  },
  "build": {
    "appId": "com.snapwin.app",
    "productName": "SnapWin",
    "win": {
      "target": "nsis",
      "icon": "resources/tray.ico"
    }
  },
  "devDependencies": {
    "@types/node": "^20.10.0",
    "@types/react": "^18.2.45",
    "@types/react-dom": "^18.2.18",
    "@vitejs/plugin-react": "^4.2.1",
    "concurrently": "^8.2.2",
    "electron": "^33.0.0",
    "electron-builder": "^24.9.1",
    "typescript": "^5.3.3",
    "vite": "^5.0.10",
    "wait-on": "^7.2.0"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}
```

**Step 4: 创建 vite.config.ts**

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
```

**Step 5: 创建 tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src/**/*", "electron/**/*"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

**Step 6: 创建 tsconfig.node.json**

```json
{
  "compilerOptions": {
    "composite": true,
    "skipLibCheck": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "allowSyntheticDefaultImports": true
  },
  "include": ["vite.config.ts"]
}
```

**验证:** `npm run dev` 启动 Vite 开发服务器，控制台输出无报错。

---

### Task 2: 创建 Electron 主进程骨架

**Objective:** 搭建 Electron 主进程基础结构，包括系统托盘和窗口管理。

**Files:**
- Create: `electron/main.ts`
- Create: `electron/preload.ts`
- Create: `src/index.html`

**Step 1: 创建 electron/main.ts**

```typescript
import { app, BrowserWindow, Tray, Menu, nativeImage, globalShortcut } from 'electron'
import path from 'path'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })
}

function createTray() {
  const iconPath = path.join(__dirname, '../resources/tray.ico')
  const icon = nativeImage.createFromPath(iconPath)
  tray = new Tray(icon)

  const contextMenu = Menu.buildFromTemplate([
    { label: '截图', click: () => triggerScreenshot() },
    { label: '设置', click: () => mainWindow?.show() },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() },
  ])

  tray.setToolTip('SnapWin')
  tray.setContextMenu(contextMenu)
}

function triggerScreenshot() {
  // TODO: 实现截图逻辑
  console.log('Screenshot triggered')
}

app.whenReady().then(() => {
  createWindow()
  createTray()

  // 注册默认快捷键 Ctrl+Shift+A
  globalShortcut.register('CommandOrControl+Shift+A', () => {
    triggerScreenshot()
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})
```

**Step 2: 创建 electron/preload.ts**

```typescript
import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('snapwin', {
  // 截图相关
  captureScreen: (mode: string) => ipcRenderer.invoke('screenshot:capture', mode),
  
  // 设置相关
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings: object) => ipcRenderer.invoke('settings:save', settings),
  
  // 历史记录
  getHistory: () => ipcRenderer.invoke('history:get'),
  saveToHistory: (image: string) => ipcRenderer.invoke('history:save', image),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  
  // 事件监听
  onScreenshot: (callback: (data: any) => void) => {
    ipcRenderer.on('screenshot:ready', (_event, data) => callback(data))
  },
})
```

**Step 3: 创建 src/index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SnapWin</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>
```

**Step 4: 创建 src/main.tsx**

```tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
```

**Step 5: 创建 src/App.tsx**

```tsx
import React from 'react'

function App() {
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <h1 className="text-4xl font-bold p-8">SnapWin</h1>
      <p className="px-8">截图美化工具正在开发中...</p>
    </div>
  )
}

export default App
```

**Step 6: 创建 src/index.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  margin: 0;
  padding: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
}
```

**验证:** 
- `npx tsc --noEmit` 无类型错误
- `npm run electron:dev` 启动 Electron 窗口

---

### Task 3: 配置 Tailwind CSS

**Objective:** 添加 Tailwind CSS 样式支持。

**Files:**
- Create: `tailwind.config.js`
- Create: `postcss.config.js`

**Step 1: 安装 Tailwind**

```bash
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

**Step 2: 配置 tailwind.config.js**

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#3B82F6',
        secondary: '#8B5CF6',
      },
    },
  },
  plugins: [],
}
```

**验证:** `npm run dev` 启动后，Tailwind 类名生效。

---

## Phase 2: 截图核心功能

### Task 4: 实现截图服务（全屏、框选、窗口识别）

**Objective:** 实现截图底层调用，支持三种截图模式。

**Files:**
- Create: `electron/services/screenshot.ts`
- Modify: `electron/main.ts`

**Step 1: 安装截图依赖**

```bash
npm install screenshot-desktop
```

**Step 2: 创建 electron/services/screenshot.ts**

```typescript
import { desktopCapturer, screen, BrowserWindow, ipcMain } from 'electron'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { app } from 'electron'

export interface ScreenshotResult {
  dataUrl: string
  width: number
  height: number
  displays: DisplayInfo[]
}

export interface DisplayInfo {
  id: number
  bounds: { x: number; y: number; width: number; height: number }
  scaleFactor: number
}

export class ScreenshotService {
  private overlayWindow: BrowserWindow | null = null

  constructor() {
    this.registerHandlers()
  }

  private registerHandlers() {
    ipcMain.handle('screenshot:capture', async (_event, mode: string) => {
      return this.captureScreen(mode)
    })

    ipcMain.handle('screenshot:getDisplays', async () => {
      return screen.getAllDisplays()
    })
  }

  async captureScreen(mode: 'fullscreen' | 'region' | 'window'): Promise<ScreenshotResult | null> {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 1920, height: 1080 }
      })

      if (sources.length === 0) {
        throw new Error('No screen sources found')
      }

      const primarySource = sources[0]
      const thumbnail = primarySource.thumbnail

      const displays = screen.getAllDisplays().map(d => ({
        id: d.id,
        bounds: d.bounds,
        scaleFactor: d.scaleFactor
      }))

      if (mode === 'fullscreen') {
        return {
          dataUrl: thumbnail.toDataURL(),
          width: thumbnail.getSize().width,
          height: thumbnail.getSize().height,
          displays
        }
      }

      if (mode === 'region') {
        // 显示框选覆盖层
        await this.showOverlay('region')
        return null // 用户框选后通过 IPC 返回结果
      }

      if (mode === 'window') {
        // 显示窗口识别覆盖层
        await this.showOverlay('window')
        return null
      }

      return null
    } catch (error) {
      console.error('Screenshot error:', error)
      throw error
    }
  }

  private async showOverlay(mode: 'region' | 'window') {
    const primaryDisplay = screen.getPrimaryDisplay()
    const { width, height } = primaryDisplay.bounds

    this.overlayWindow = new BrowserWindow({
      width,
      height,
      x: 0,
      y: 0,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      fullscreen: true,
      skipTaskbar: true,
      webPreferences: {
        preload: path.join(__dirname, '../preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    })

    this.overlayWindow.loadFile(path.join(__dirname, '../../dist/overlay.html'))

    this.overlayWindow.webContents.once('did-finish-load', () => {
      this.overlayWindow?.webContents.send('overlay:init', mode)
    })
  }

  closeOverlay(result?: { x: number; y: number; width: number; height: number }) {
    if (this.overlayWindow) {
      this.overlayWindow.close()
      this.overlayWindow = null
    }
  }
}

export const screenshotService = new ScreenshotService()
```

**Step 3: 在 main.ts 中初始化服务**

```typescript
// 在 main.ts 顶部添加
import { screenshotService } from './services/screenshot'

// 修改 triggerScreenshot 函数
async function triggerScreenshot() {
  const settings = await getSettings()
  const mode = settings.screenshotMode || 'region'
  await screenshotService.captureScreen(mode)
}
```

**验证:** 主进程代码通过 `npx tsc --noEmit` 无错误。

---

### Task 5: 创建截图覆盖层（框选 UI）

**Objective:** 实现截图框选界面，支持鼠标拖拽选区和窗口识别高亮。

**Files:**
- Create: `src/overlay/Overlay.tsx`
- Create: `src/overlay/RegionSelector.tsx`
- Create: `src/overlay/WindowDetector.tsx`
- Create: `dist/overlay.html`（构建后）

**Step 1: 创建 Overlay 组件**

```tsx
// src/overlay/Overlay.tsx
import React, { useState, useRef, useEffect } from 'react'

interface Selection {
  x: number
  y: number
  width: number
  height: number
}

export const Overlay: React.FC = () => {
  const [mode, setMode] = useState<'region' | 'window'>('region')
  const [isSelecting, setIsSelecting] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  const startPoint = useRef({ x: 0, y: 0 })

  useEffect(() => {
    // 监听主进程初始化消息
    window.snapwin?.onOverlayInit((initMode: string) => {
      setMode(initMode as 'region' | 'window')
    })
  }, [])

  const handleMouseDown = (e: React.MouseEvent) => {
    if (mode !== 'region') return
    setIsSelecting(true)
    startPoint.current = { x: e.clientX, y: e.clientY }
    setSelection({ x: e.clientX, y: e.clientY, width: 0, height: 0 })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isSelecting) return

    const x = Math.min(e.clientX, startPoint.current.x)
    const y = Math.min(e.clientY, startPoint.current.y)
    const width = Math.abs(e.clientX - startPoint.current.x)
    const height = Math.abs(e.clientY - startPoint.current.y)

    setSelection({ x, y, width, height })
  }

  const handleMouseUp = () => {
    if (!isSelecting || !selection) return
    setIsSelecting(false)

    // 发送选区给主进程
    window.snapwin?.confirmRegion(selection)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      window.snapwin?.cancelOverlay()
    }
  }

  return (
    <div
      className="fixed inset-0 cursor-crosshair"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* 选区遮罩 */}
      {selection && (
        <>
          {/* 暗色遮罩 */}
          <div
            className="fixed bg-black/50"
            style={{
              clipPath: `polygon(
                0 0, 100% 0, 100% 100%, 0 100%, 0 0,
                ${selection.x}px ${selection.y}px,
                ${selection.x}px ${selection.y + selection.height}px,
                ${selection.x + selection.width}px ${selection.y + selection.height}px,
                ${selection.x + selection.width}px ${selection.y}px,
                ${selection.x}px ${selection.y}px
              )`
            }}
          />
          {/* 选区边框 */}
          <div
            className="fixed border-2 border-blue-500 bg-transparent"
            style={{
              left: selection.x,
              top: selection.y,
              width: selection.width,
              height: selection.height,
            }}
          >
            {/* 尺寸标签 */}
            <div className="absolute -top-8 left-0 bg-blue-500 text-white text-xs px-2 py-1 rounded">
              {selection.width} × {selection.height}
            </div>
          </div>
        </>
      )}

      {/* 工具栏 */}
      <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 bg-gray-800 rounded-lg shadow-xl p-2 flex gap-2">
        <button
          className={`px-4 py-2 rounded ${mode === 'region' ? 'bg-blue-500' : 'bg-gray-700'}`}
          onClick={() => setMode('region')}
        >
          框选
        </button>
        <button
          className={`px-4 py-2 rounded ${mode === 'window' ? 'bg-blue-500' : 'bg-gray-700'}`}
          onClick={() => setMode('window')}
        >
          窗口
        </button>
        <button
          className="px-4 py-2 rounded bg-red-500"
          onClick={() => window.snapwin?.cancelOverlay()}
        >
          取消
        </button>
      </div>
    </div>
  )
}
```

**Step 2: 创建 overlay 入口文件**

```tsx
// src/overlay/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { Overlay } from './Overlay'
import '../index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Overlay />
  </React.StrictMode>,
)
```

**Step 3: 创建 overlay.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SnapWin Overlay</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/overlay/main.tsx"></script>
</body>
</html>
```

**Step 4: 更新 preload.ts 添加 overlay API**

```typescript
// 在 preload.ts 的 contextBridge 中添加
onOverlayInit: (callback: (mode: string) => void) => {
  ipcRenderer.on('overlay:init', (_event, mode) => callback(mode))
},
confirmRegion: (selection: { x: number; y: number; width: number; height: number }) => {
  ipcRenderer.send('overlay:confirm', selection)
},
cancelOverlay: () => {
  ipcRenderer.send('overlay:cancel')
},
```

**验证:** TypeScript 编译通过，组件逻辑正确。

---

## Phase 3: 截图美化功能

### Task 6: Canvas 美化处理（Padding、圆角、边框）

**Objective:** 使用 Canvas API 为截图添加 Padding、圆角和高质感边框。

**Files:**
- Create: `src/utils/canvas.ts`
- Create: `src/components/Editor/BeautifyCanvas.tsx`

**Step 1: 创建 Canvas 工具函数**

```typescript
// src/utils/canvas.ts
export interface BeautifyOptions {
  padding: number
  borderRadius: number
  borderWidth: number
  borderColor: string
  backgroundColor: string
  backgroundType: 'solid' | 'gradient' | 'image'
  gradientColors?: string[]
  backgroundImage?: string
  shadow: {
    x: number
    y: number
    blur: number
    color: string
  }
}

export async function beautifyScreenshot(
  imageSource: string,
  options: BeautifyOptions
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas context not available'))
        return
      }

      const { padding, borderRadius, borderWidth, shadow } = options

      // 计算画布尺寸
      const totalPadding = padding * 2 + borderWidth * 2
      canvas.width = img.width + totalPadding
      canvas.height = img.height + totalPadding

      // 绘制背景
      drawBackground(ctx, canvas.width, canvas.height, options)

      // 绘制阴影
      ctx.shadowOffsetX = shadow.x
      ctx.shadowOffsetY = shadow.y
      ctx.shadowBlur = shadow.blur
      ctx.shadowColor = shadow.color

      // 绘制图片（带圆角）
      const imageX = padding + borderWidth
      const imageY = padding + borderWidth
      drawRoundedImage(ctx, img, imageX, imageY, img.width, img.height, borderRadius)

      // 绘制边框
      ctx.shadowColor = 'transparent' // 清除阴影
      drawBorder(ctx, imageX, imageY, img.width, img.height, borderRadius, borderWidth, options.borderColor)

      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = imageSource
  })
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: BeautifyOptions
) {
  const { backgroundType, backgroundColor, gradientColors, backgroundImage } = options

  if (backgroundType === 'solid') {
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, width, height)
  } else if (backgroundType === 'gradient' && gradientColors && gradientColors.length >= 2) {
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradientColors.forEach((color, index) => {
      gradient.addColorStop(index / (gradientColors.length - 1), color)
    })
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  } else if (backgroundType === 'image' && backgroundImage) {
    const bgImg = new Image()
    bgImg.src = backgroundImage
    // 注意：背景图需要异步加载，这里简化处理
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, width, height)
  }
}

function drawRoundedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.clip()
  ctx.drawImage(img, x, y, width, height)
  ctx.restore()
}

function drawBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  borderWidth: number,
  borderColor: string
) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(
    x - borderWidth / 2,
    y - borderWidth / 2,
    width + borderWidth,
    height + borderWidth,
    radius + borderWidth / 2
  )
  ctx.strokeStyle = borderColor
  ctx.lineWidth = borderWidth
  ctx.stroke()
  ctx.restore()
}
```

**Step 2: 创建美化编辑器组件**

```tsx
// src/components/Editor/BeautifyCanvas.tsx
import React, { useState, useEffect, useRef } from 'react'
import { beautifyScreenshot, BeautifyOptions } from '../../utils/canvas'

interface Props {
  imageSource: string
  onExport: (dataUrl: string) => void
}

const defaultOptions: BeautifyOptions = {
  padding: 40,
  borderRadius: 12,
  borderWidth: 2,
  borderColor: '#ffffff',
  backgroundColor: '#1a1a2e',
  backgroundType: 'solid',
  shadow: {
    x: 0,
    y: 20,
    blur: 40,
    color: 'rgba(0, 0, 0, 0.5)',
  },
}

export const BeautifyCanvas: React.FC<Props> = ({ imageSource, onExport }) => {
  const [options, setOptions] = useState<BeautifyOptions>(defaultOptions)
  const [previewUrl, setPreviewUrl] = useState<string>('')
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (imageSource) {
      updatePreview()
    }
  }, [imageSource, options])

  const updatePreview = async () => {
    try {
      const result = await beautifyScreenshot(imageSource, options)
      setPreviewUrl(result)
    } catch (error) {
      console.error('Failed to beautify screenshot:', error)
    }
  }

  const handleExport = () => {
    if (previewUrl) {
      onExport(previewUrl)
    }
  }

  return (
    <div className="flex h-full">
      {/* 预览区 */}
      <div className="flex-1 flex items-center justify-center bg-gray-800 p-8">
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Preview"
            className="max-w-full max-h-full object-contain shadow-2xl"
          />
        )}
      </div>

      {/* 设置面板 */}
      <div className="w-80 bg-gray-900 p-6 overflow-y-auto">
        <h2 className="text-xl font-bold mb-6">美化设置</h2>

        {/* Padding */}
        <div className="mb-4">
          <label className="block text-sm text-gray-400 mb-2">内边距</label>
          <input
            type="range"
            min="0"
            max="100"
            value={options.padding}
            onChange={(e) => setOptions({ ...options, padding: Number(e.target.value) })}
            className="w-full"
          />
          <span className="text-sm">{options.padding}px</span>
        </div>

        {/* 圆角 */}
        <div className="mb-4">
          <label className="block text-sm text-gray-400 mb-2">圆角</label>
          <input
            type="range"
            min="0"
            max="40"
            value={options.borderRadius}
            onChange={(e) => setOptions({ ...options, borderRadius: Number(e.target.value) })}
            className="w-full"
          />
          <span className="text-sm">{options.borderRadius}px</span>
        </div>

        {/* 边框宽度 */}
        <div className="mb-4">
          <label className="block text-sm text-gray-400 mb-2">边框宽度</label>
          <input
            type="range"
            min="0"
            max="10"
            value={options.borderWidth}
            onChange={(e) => setOptions({ ...options, borderWidth: Number(e.target.value) })}
            className="w-full"
          />
          <span className="text-sm">{options.borderWidth}px</span>
        </div>

        {/* 边框颜色 */}
        <div className="mb-4">
          <label className="block text-sm text-gray-400 mb-2">边框颜色</label>
          <input
            type="color"
            value={options.borderColor}
            onChange={(e) => setOptions({ ...options, borderColor: e.target.value })}
            className="w-full h-10 rounded cursor-pointer"
          />
        </div>

        {/* 背景类型 */}
        <div className="mb-4">
          <label className="block text-sm text-gray-400 mb-2">背景类型</label>
          <select
            value={options.backgroundType}
            onChange={(e) => setOptions({ ...options, backgroundType: e.target.value as any })}
            className="w-full bg-gray-700 rounded px-3 py-2"
          >
            <option value="solid">纯色</option>
            <option value="gradient">渐变</option>
            <option value="image">背景图</option>
          </select>
        </div>

        {/* 背景颜色 */}
        {options.backgroundType === 'solid' && (
          <div className="mb-4">
            <label className="block text-sm text-gray-400 mb-2">背景颜色</label>
            <input
              type="color"
              value={options.backgroundColor}
              onChange={(e) => setOptions({ ...options, backgroundColor: e.target.value })}
              className="w-full h-10 rounded cursor-pointer"
            />
          </div>
        )}

        {/* 渐变颜色 */}
        {options.backgroundType === 'gradient' && (
          <div className="mb-4">
            <label className="block text-sm text-gray-400 mb-2">渐变颜色</label>
            <div className="flex gap-2">
              <input
                type="color"
                value={options.gradientColors?.[0] || '#667eea'}
                onChange={(e) =>
                  setOptions({
                    ...options,
                    gradientColors: [e.target.value, options.gradientColors?.[1] || '#764ba2'],
                  })
                }
                className="flex-1 h-10 rounded cursor-pointer"
              />
              <input
                type="color"
                value={options.gradientColors?.[1] || '#764ba2'}
                onChange={(e) =>
                  setOptions({
                    ...options,
                    gradientColors: [options.gradientColors?.[0] || '#667eea', e.target.value],
                  })
                }
                className="flex-1 h-10 rounded cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* 导出按钮 */}
        <button
          onClick={handleExport}
          className="w-full mt-6 bg-blue-500 hover:bg-blue-600 text-white py-3 rounded-lg font-semibold"
        >
          导出截图
        </button>
      </div>
    </div>
  )
}
```

**验证:** 组件通过 TypeScript 编译。

---

## Phase 4: 设置面板与快捷键

### Task 7: 快捷键自定义功能

**Objective:** 允许用户自定义截图快捷键。

**Files:**
- Create: `electron/services/shortcuts.ts`
- Modify: `electron/services/store.ts`
- Create: `src/components/Settings/ShortcutInput.tsx`

**Step 1: 创建快捷键服务**

```typescript
// electron/services/shortcuts.ts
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
    // 先注销所有
    globalShortcut.unregisterAll()

    // 注册新快捷键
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
```

**Step 2: 创建快捷键输入组件**

```tsx
// src/components/Settings/ShortcutInput.tsx
import React, { useState, useEffect } from 'react'

interface Props {
  value: string
  onChange: (shortcut: string) => void
  label: string
}

export const ShortcutInput: React.FC<Props> = ({ value, onChange, label }) => {
  const [isRecording, setIsRecording] = useState(false)
  const [displayValue, setDisplayValue] = useState(value)

  useEffect(() => {
    setDisplayValue(formatDisplay(value))
  }, [value])

  const formatDisplay = (shortcut: string) => {
    return shortcut
      .replace('CommandOrControl', 'Ctrl')
      .replace('Shift', 'Shift')
      .replace('Alt', 'Alt')
      .replace(/\+/g, ' + ')
  }

  const formatShortcut = (e: KeyboardEvent) => {
    const parts: string[] = []

    if (e.ctrlKey) parts.push('CommandOrControl')
    if (e.shiftKey) parts.push('Shift')
    if (e.altKey) parts.push('Alt')

    // 主键
    const key = e.key.toUpperCase()
    if (!['CONTROL', 'SHIFT', 'ALT', 'META'].includes(key)) {
      parts.push(key)
    }

    return parts.join('+')
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (!isRecording) return

    e.preventDefault()
    const shortcut = formatShortcut(e)

    if (shortcut.includes('+') && shortcut.split('+').length >= 2) {
      onChange(shortcut)
      setIsRecording(false)
    }
  }

  useEffect(() => {
    if (isRecording) {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isRecording])

  return (
    <div className="mb-4">
      <label className="block text-sm text-gray-400 mb-2">{label}</label>
      <button
        onClick={() => setIsRecording(true)}
        className={`w-full px-4 py-3 rounded-lg text-left transition-colors ${
          isRecording ? 'bg-blue-500 animate-pulse' : 'bg-gray-700 hover:bg-gray-600'
        }`}
      >
        {isRecording ? '按下新的快捷键...' : displayValue || '未设置'}
      </button>
    </div>
  )
}
```

**验证:** TypeScript 编译通过。

---

### Task 8: 本地存储服务（设置、历史记录）

**Objective:** 实现本地 JSON 存储，持久化用户设置和截图历史。

**Files:**
- Create: `electron/services/store.ts`

**Step 1: 创建存储服务**

```typescript
// electron/services/store.ts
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
  historyEnabled: boolean
  maxHistoryItems: number
}

interface ScreenshotHistory {
  id: string
  timestamp: number
  dataUrl: string
  thumbnail: string
  width: number
  height: number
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
  historyEnabled: true,
  maxHistoryItems: 50,
}

export class StoreService {
  private dataPath: string
  private settingsPath: string
  private historyPath: string
  private settings: AppSettings
  private history: ScreenshotHistory[]

  constructor() {
    this.dataPath = path.join(app.getPath('userData'), 'data')
    this.settingsPath = path.join(this.dataPath, 'settings.json')
    this.historyPath = path.join(this.dataPath, 'history.json')
    this.settings = DEFAULT_SETTINGS
    this.history = []
    this.init()
  }

  private async init() {
    // 确保数据目录存在
    if (!existsSync(this.dataPath)) {
      await mkdir(this.dataPath, { recursive: true })
    }

    // 加载设置
    try {
      const settingsData = await readFile(this.settingsPath, 'utf-8')
      this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(settingsData) }
    } catch {
      await this.saveSettings(this.settings)
    }

    // 加载历史
    try {
      const historyData = await readFile(this.historyPath, 'utf-8')
      this.history = JSON.parse(historyData)
    } catch {
      await this.saveHistory([])
    }

    this.registerHandlers()
  }

  private registerHandlers() {
    ipcMain.handle('settings:get', () => this.settings)
    ipcMain.handle('settings:save', async (_event, settings: Partial<AppSettings>) => {
      return this.saveSettings({ ...this.settings, ...settings })
    })

    ipcMain.handle('history:get', () => this.history)
    ipcMain.handle('history:save', async (_event, screenshot: ScreenshotHistory) => {
      return this.addToHistory(screenshot)
    })
    ipcMain.handle('history:clear', () => this.clearHistory())
    ipcMain.handle('history:delete', async (_event, id: string) => {
      return this.deleteFromHistory(id)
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

  private async saveHistory(history: ScreenshotHistory[]) {
    this.history = history
    await writeFile(this.historyPath, JSON.stringify(history, null, 2))
  }

  private async addToHistory(screenshot: ScreenshotHistory) {
    if (!this.settings.historyEnabled) return false

    this.history.unshift(screenshot)

    // 限制历史数量
    if (this.history.length > this.settings.maxHistoryItems) {
      this.history = this.history.slice(0, this.settings.maxHistoryItems)
    }

    await this.saveHistory(this.history)
    return true
  }

  private async deleteFromHistory(id: string) {
    this.history = this.history.filter(item => item.id !== id)
    await this.saveHistory(this.history)
    return true
  }

  private async clearHistory() {
    this.history = []
    await this.saveHistory([])
    return true
  }
}

export const storeService = new StoreService()
```

**验证:** TypeScript 编译通过。

---

## Phase 5: 历史记录与样式预设

### Task 9: 历史记录管理界面

**Objective:** 显示截图历史，支持预览、删除、复制操作。

**Files:**
- Create: `src/components/History/HistoryPanel.tsx`
- Create: `src/components/History/HistoryItem.tsx`

**Step 1: 创建历史项组件**

```tsx
// src/components/History/HistoryItem.tsx
import React from 'react'

interface Props {
  id: string
  thumbnail: string
  timestamp: number
  width: number
  height: number
  onDelete: (id: string) => void
  onCopy: (id: string) => void
  onView: (id: string) => void
}

export const HistoryItem: React.FC<Props> = ({
  id,
  thumbnail,
  timestamp,
  width,
  height,
  onDelete,
  onCopy,
  onView,
}) => {
  const formatDate = (ts: number) => {
    const date = new Date(ts)
    return date.toLocaleString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="bg-gray-800 rounded-lg overflow-hidden group">
      {/* 缩略图 */}
      <div
        className="relative aspect-video cursor-pointer"
        onClick={() => onView(id)}
      >
        <img
          src={thumbnail}
          alt="Screenshot"
          className="w-full h-full object-cover"
        />
        {/* 悬停操作 */}
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); onCopy(id) }}
            className="bg-blue-500 hover:bg-blue-600 px-3 py-1.5 rounded text-sm"
          >
            复制
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(id) }}
            className="bg-red-500 hover:bg-red-600 px-3 py-1.5 rounded text-sm"
          >
            删除
          </button>
        </div>
      </div>

      {/* 信息 */}
      <div className="p-2 text-sm text-gray-400">
        <div className="flex justify-between">
          <span>{formatDate(timestamp)}</span>
          <span>{width} × {height}</span>
        </div>
      </div>
    </div>
  )
}
```

**Step 2: 创建历史面板**

```tsx
// src/components/History/HistoryPanel.tsx
import React, { useState, useEffect } from 'react'
import { HistoryItem } from './HistoryItem'

interface HistoryEntry {
  id: string
  timestamp: number
  dataUrl: string
  thumbnail: string
  width: number
  height: number
}

export const HistoryPanel: React.FC = () => {
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    loadHistory()
  }, [])

  const loadHistory = async () => {
    const data = await window.snapwin?.getHistory()
    setHistory(data || [])
  }

  const handleDelete = async (id: string) => {
    await window.snapwin?.deleteFromHistory(id)
    loadHistory()
  }

  const handleCopy = async (id: string) => {
    const item = history.find(h => h.id === id)
    if (item) {
      // 复制到剪贴板
      // Electron 的 clipboard API 需要 main 进程支持
      console.log('Copy to clipboard:', id)
    }
  }

  const handleView = (id: string) => {
    setSelectedId(id)
  }

  return (
    <div className="h-full flex flex-col">
      {/* 头部 */}
      <div className="p-4 border-b border-gray-700">
        <h2 className="text-xl font-bold">历史记录</h2>
        <p className="text-sm text-gray-400 mt-1">
          共 {history.length} 张截图
        </p>
      </div>

      {/* 列表 */}
      <div className="flex-1 overflow-y-auto p-4">
        {history.length === 0 ? (
          <div className="text-center text-gray-500 py-12">
            暂无截图历史
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {history.map(item => (
              <HistoryItem
                key={item.id}
                {...item}
                onDelete={handleDelete}
                onCopy={handleCopy}
                onView={handleView}
              />
            ))}
          </div>
        )}
      </div>

      {/* 清空按钮 */}
      {history.length > 0 && (
        <div className="p-4 border-t border-gray-700">
          <button
            onClick={async () => {
              if (confirm('确定清空所有历史记录？')) {
                await window.snapwin?.clearHistory()
                loadHistory()
              }
            }}
            className="w-full bg-red-500/10 text-red-500 hover:bg-red-500/20 py-2 rounded"
          >
            清空历史
          </button>
        </div>
      )}
    </div>
  )
}
```

**验证:** TypeScript 编译通过。

---

### Task 10: 样式预设系统

**Objective:** 提供预设样式模板，一键应用美化效果。

**Files:**
- Create: `src/utils/presets.ts`
- Create: `src/components/Settings/StylePresets.tsx`

**Step 1: 创建预设数据**

```typescript
// src/utils/presets.ts
import { BeautifyOptions } from './canvas'

export interface StylePreset {
  id: string
  name: string
  description: string
  thumbnail: string
  options: BeautifyOptions
}

export const BUILTIN_PRESETS: StylePreset[] = [
  {
    id: 'minimal',
    name: '极简白',
    description: '干净的白色边框，适合展示界面',
    thumbnail: '',
    options: {
      padding: 30,
      borderRadius: 8,
      borderWidth: 2,
      borderColor: '#ffffff',
      backgroundColor: '#f5f5f5',
      backgroundType: 'solid',
      shadow: {
        x: 0,
        y: 10,
        blur: 30,
        color: 'rgba(0, 0, 0, 0.1)',
      },
    },
  },
  {
    id: 'dark-elegant',
    name: '暗黑优雅',
    description: '深色背景，适合代码截图',
    thumbnail: '',
    options: {
      padding: 40,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#3a3a3a',
      backgroundColor: '#1a1a2e',
      backgroundType: 'solid',
      shadow: {
        x: 0,
        y: 20,
        blur: 40,
        color: 'rgba(0, 0, 0, 0.5)',
      },
    },
  },
  {
    id: 'gradient-purple',
    name: '紫色渐变',
    description: '紫蓝渐变背景，科技感',
    thumbnail: '',
    options: {
      padding: 50,
      borderRadius: 16,
      borderWidth: 0,
      borderColor: 'transparent',
      backgroundColor: '#1a1a2e',
      backgroundType: 'gradient',
      gradientColors: ['#667eea', '#764ba2'],
      shadow: {
        x: 0,
        y: 25,
        blur: 50,
        color: 'rgba(102, 126, 234, 0.3)',
      },
    },
  },
  {
    id: 'gradient-sunset',
    name: '日落渐变',
    description: '橙红渐变背景，温暖活力',
    thumbnail: '',
    options: {
      padding: 45,
      borderRadius: 14,
      borderWidth: 0,
      borderColor: 'transparent',
      backgroundColor: '#2d1f3d',
      backgroundType: 'gradient',
      gradientColors: ['#f093fb', '#f5576c'],
      shadow: {
        x: 0,
        y: 20,
        blur: 40,
        color: 'rgba(245, 87, 108, 0.3)',
      },
    },
  },
  {
    id: 'no-border',
    name: '无边框',
    description: '仅保留圆角和阴影',
    thumbnail: '',
    options: {
      padding: 20,
      borderRadius: 8,
      borderWidth: 0,
      borderColor: 'transparent',
      backgroundColor: 'transparent',
      backgroundType: 'solid',
      shadow: {
        x: 0,
        y: 15,
        blur: 30,
        color: 'rgba(0, 0, 0, 0.2)',
      },
    },
  },
]
```

**Step 2: 创建预设选择组件**

```tsx
// src/components/Settings/StylePresets.tsx
import React from 'react'
import { BUILTIN_PRESETS, StylePreset } from '../../utils/presets'

interface Props {
  currentPresetId: string | null
  onSelect: (preset: StylePreset) => void
}

export const StylePresets: React.FC<Props> = ({ currentPresetId, onSelect }) => {
  return (
    <div className="grid grid-cols-2 gap-3">
      {BUILTIN_PRESETS.map(preset => (
        <button
          key={preset.id}
          onClick={() => onSelect(preset)}
          className={`text-left p-3 rounded-lg transition-colors ${
            currentPresetId === preset.id
              ? 'bg-blue-500/20 border-2 border-blue-500'
              : 'bg-gray-800 hover:bg-gray-700 border-2 border-transparent'
          }`}
        >
          {/* 预览色块 */}
          <div
            className="w-full aspect-video rounded mb-2"
            style={{
              background: preset.options.backgroundType === 'gradient'
                ? `linear-gradient(135deg, ${preset.options.gradientColors?.join(', ')})`
                : preset.options.backgroundColor,
            }}
          >
            {/* 模拟截图 */}
            <div className="w-full h-full flex items-center justify-center">
              <div
                className="w-3/4 h-3/4 bg-white/90 rounded"
                style={{
                  borderRadius: `${preset.options.borderRadius}px`,
                  borderWidth: `${preset.options.borderWidth}px`,
                  borderColor: preset.options.borderColor,
                }}
              />
            </div>
          </div>

          {/* 名称和描述 */}
          <div className="font-medium text-sm">{preset.name}</div>
          <div className="text-xs text-gray-500 mt-0.5">{preset.description}</div>
        </button>
      ))}
    </div>
  )
}
```

**验证:** TypeScript 编译通过。

---

## Phase 6: 构建与打包

### Task 11: Windows 安装包配置

**Objective:** 配置 electron-builder 生成 Windows NSIS 安装包。

**Files:**
- Create: `resources/tray.ico`
- Create: `resources/icon.ico`
- Modify: `package.json`

**Step 1: 创建 electron-builder 配置**

在 `package.json` 中添加完整的 build 配置：

```json
{
  "build": {
    "appId": "com.snapwin.app",
    "productName": "SnapWin",
    "directories": {
      "output": "release"
    },
    "files": [
      "dist/**/*",
      "dist-electron/**/*",
      "resources/**/*"
    ],
    "win": {
      "target": [
        {
          "target": "nsis",
          "arch": ["x64"]
        }
      ],
      "icon": "resources/icon.ico"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "installerIcon": "resources/icon.ico",
      "uninstallerIcon": "resources/icon.ico",
      "installerHeaderIcon": "resources/icon.ico",
      "createDesktopShortcut": true,
      "createStartMenuShortcut": true,
      "shortcutName": "SnapWin"
    }
  }
}
```

**Step 2: 准备图标资源**

创建 256x256 的 ICO 图标文件，放在 `resources/` 目录。

**Step 3: 添加构建脚本**

```json
{
  "scripts": {
    "build": "vite build && tsc -p tsconfig.node.json",
    "build:win": "npm run build && electron-builder --win --x64",
    "release": "npm run build:win"
  }
}
```

**验证:** `npm run build:win` 生成 `release/` 目录下的安装包。

---

## 执行检查清单

完成所有任务后，执行以下验证：

- [ ] `npm run dev` 启动开发服务器无报错
- [ ] `npm run electron:dev` 启动 Electron 窗口
- [ ] 系统托盘图标显示，菜单可用
- [ ] 默认快捷键 `Ctrl+Shift+A` 触发截图
- [ ] 框选截图功能正常
- [ ] 截图美化处理正确（Padding、圆角、边框）
- [ ] 设置面板可修改快捷键
- [ ] 历史记录保存和加载正常
- [ ] 样式预设一键应用
- [ ] `npm run build:win` 生成 Windows 安装包
- [ ] 安装包安装后程序正常运行

---

## 任务分解总结

| Phase | 任务数 | 核心内容 |
|-------|--------|----------|
| Phase 1 | 3 个 | 项目初始化、Electron 骨架、Tailwind 配置 |
| Phase 2 | 2 个 | 截图服务、覆盖层 UI |
| Phase 3 | 1 个 | Canvas 美化处理 |
| Phase 4 | 2 个 | 快捷键自定义、本地存储 |
| Phase 5 | 2 个 | 历史记录、样式预设 |
| Phase 6 | 1 个 | Windows 安装包 |

**总计: 11 个任务**

---

准备好执行计划时，使用 `subagent-driven-development` 逐任务推进。每个子代理将获得完整上下文，执行任务后进行两阶段审查（规格合规 + 代码质量）。