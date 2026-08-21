import React, { useState, useRef, useEffect } from 'react'

interface Selection {
  x: number
  y: number
  width: number
  height: number
}

export const Overlay: React.FC = () => {
  const [backgroundImage, setBackgroundImage] = useState<string>('')
  const [isSelecting, setIsSelecting] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [status, setStatus] = useState('拖拽选择截图区域')
  const startPoint = useRef({ x: 0, y: 0 })

  useEffect(() => {
    // 接收背景图
    const handleInit = (data: { backgroundImage: string }) => {
      console.log('收到背景图')
      setBackgroundImage(data.backgroundImage)
    }

    // 注册监听
    if (window.snapwin?.onOverlayInit) {
      window.snapwin.onOverlayInit(handleInit)
    }

    // 键盘事件
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        console.log('ESC 取消')
        window.snapwin?.cancelOverlay?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleMouseDown = (e: React.MouseEvent) => {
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
    setStatus(`选区: ${Math.round(width)} × ${Math.round(height)}`)
  }

  const handleMouseUp = () => {
    if (!isSelecting || !selection) return
    setIsSelecting(false)

    if (selection.width < 10 || selection.height < 10) {
      setSelection(null)
      setStatus('选区太小，请重新选择')
      return
    }

    console.log('确认选区:', selection)
    setStatus('正在保存截图...')
    window.snapwin?.confirmRegion?.(selection)
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        cursor: 'crosshair',
        backgroundImage: backgroundImage ? `url(${backgroundImage})` : '#1a1a2e',
        backgroundSize: 'cover',
        backgroundPosition: 'top left',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* 选区遮罩 */}
      {selection && selection.width > 0 && selection.height > 0 && (
        <>
          {/* 上 */}
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, height: selection.y, background: 'rgba(0,0,0,0.5)' }} />
          {/* 下 */}
          <div style={{ position: 'fixed', top: selection.y + selection.height, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)' }} />
          {/* 左 */}
          <div style={{ position: 'fixed', top: selection.y, left: 0, width: selection.x, height: selection.height, background: 'rgba(0,0,0,0.5)' }} />
          {/* 右 */}
          <div style={{ position: 'fixed', top: selection.y, left: selection.x + selection.width, right: 0, height: selection.height, background: 'rgba(0,0,0,0.5)' }} />
          
          {/* 选区边框 */}
          <div
            style={{
              position: 'fixed',
              left: selection.x,
              top: selection.y,
              width: selection.width,
              height: selection.height,
              border: '3px solid #3B82F6',
              backgroundColor: 'transparent',
              boxShadow: '0 0 0 1px rgba(59, 130, 246, 0.5)',
            }}
          >
            {/* 尺寸标签 */}
            <div
              style={{
                position: 'absolute',
                top: -30,
                left: 0,
                backgroundColor: '#3B82F6',
                color: 'white',
                fontSize: 13,
                fontWeight: 500,
                padding: '4px 10px',
                borderRadius: 4,
                whiteSpace: 'nowrap',
              }}
            >
              {Math.round(selection.width)} × {Math.round(selection.height)}
            </div>
          </div>
        </>
      )}

      {/* 底部提示 */}
      <div
        style={{
          position: 'fixed',
          bottom: 40,
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          color: 'white',
          padding: '12px 24px',
          borderRadius: 8,
          fontSize: 14,
          display: 'flex',
          gap: 20,
        }}
      >
        <span>{status}</span>
        <span style={{ color: '#888' }}>| ESC 取消</span>
      </div>
    </div>
  )
}