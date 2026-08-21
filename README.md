# SnapWin

一个基于 Electron、React 和 TypeScript 构建的桌面截图工具，支持快捷键框选、窗口自动识别、截图美化和剪贴板复制。

## 功能

- **快捷键截图**：可在设置页录制并保存全局快捷键。
- **窗口自动识别**：启动框选后，按窗口前到后的层级优先贴合鼠标所在的最前层窗口；鼠标不在窗口内时回退到当前活动窗口。
- **多显示器截图**：合成所有显示器画面，支持副屏和跨屏窗口的选区。
- **框选与全屏截图**：托盘提供框选、窗口和全屏三种截图入口。
- **截图美化**：支持内边距、圆角、纯色或图片背景，以及自定义样式的创建、更新和删除。
- **保存与复制**：所有截图完成后自动复制到系统剪贴板；不会自动落盘，需要时可在结果页手动保存到设置路径。
- **主题设置**：支持跟随系统、浅色、深色、魔法蓝、经典深色及自定义强调色。

## 技术栈

- Electron 33
- React 18
- TypeScript
- Vite 5
- Sharp（图片处理）
- active-win（活动窗口边界识别）

## 本地开发

### 环境要求

- Node.js 18 或更高版本
- npm 9 或更高版本

### 安装依赖

```bash
npm install
```

### 类型检查

```bash
npx tsc --noEmit
```

### 构建

```bash
npm run build
```

构建产物：

- `dist/`：主界面与截图覆盖层页面
- `dist-electron/`：Electron 主进程和 preload 脚本

### 打包 Windows 安装程序

```bash
npm run build:win
```

> 窗口识别依赖操作系统提供的窗口信息；如果权限不足或系统不支持，SnapWin 会自动回退到自由框选。

## 使用方式

1. 启动应用后，在设置中配置截图样式、保存路径和快捷键。
2. 按下快捷键，初始选区会自动贴合鼠标所在窗口或当前活动窗口。
3. 拖拽框选时，松开鼠标即可完成截图；按 <kbd>Esc</kbd> 取消当前截图。
4. 截图完成后会自动复制到剪贴板；结果页会显示复制状态，也可按需保存到设置路径。

## 项目结构

```text
SnapWin/
├── electron/
│   ├── main.ts                 # Electron 主进程、托盘与 IPC
│   ├── preload.ts              # 安全 IPC 桥接
│   └── services/screenshot.ts  # 多屏截图、窗口识别与图片处理
├── src/
│   ├── App.tsx                 # 主界面与设置、结果页
│   ├── shared/                 # 样式和主题定义
│   └── overlay/                # React 覆盖层原型
├── overlay.html                # 实际截图框选覆盖层
└── vite.config.ts              # Vite / Electron 构建配置
```

## 验证

执行以下命令确保生产构建通过：

```bash
npx tsc --noEmit
npm run build
```

## License

暂未指定许可证。
