import React, { useState, useEffect } from 'react'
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

        {/* 背景颜色 */}
        <div className="mb-4">
          <label className="block text-sm text-gray-400 mb-2">背景颜色</label>
          <input
            type="color"
            value={options.backgroundColor}
            onChange={(e) => setOptions({ ...options, backgroundColor: e.target.value })}
            className="w-full h-10 rounded cursor-pointer"
          />
        </div>

        {/* 导出按钮 */}
        <button
          onClick={handleExport}
          className="w-full mt-6 bg-blue-500 hover:bg-blue-600 text-white py-3 rounded-lg font-semibold"
        >
          复制到剪贴板
        </button>
      </div>
    </div>
  )
}