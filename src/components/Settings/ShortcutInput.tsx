import React, { useState, useEffect } from 'react'

interface Props {
  value: string
  onChange: (shortcut: string) => void
  label: string
}

export const ShortcutInput: React.FC<Props> = ({ value, onChange, label }) => {
  const [isRecording, setIsRecording] = useState(false)
  const [displayValue, setDisplayValue] = useState('')

  useEffect(() => {
    setDisplayValue(formatDisplay(value))
  }, [value])

  const formatDisplay = (shortcut: string) => {
    return shortcut
      .replace('CommandOrControl', 'Ctrl')
      .replace(/\+/g, ' + ')
  }

  const formatShortcut = (e: KeyboardEvent) => {
    const parts: string[] = []

    if (e.ctrlKey) parts.push('CommandOrControl')
    if (e.shiftKey) parts.push('Shift')
    if (e.altKey) parts.push('Alt')

    const key = e.key.toUpperCase()
    if (!['CONTROL', 'SHIFT', 'ALT', 'META'].includes(key)) {
      parts.push(key)
    }

    return parts.join('+')
  }

  useEffect(() => {
    if (isRecording) {
      const handleKeyDown = (e: KeyboardEvent) => {
        e.preventDefault()
        const shortcut = formatShortcut(e)

        if (shortcut.includes('+') && shortcut.split('+').length >= 2) {
          onChange(shortcut)
          setIsRecording(false)
        }
      }

      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isRecording, onChange])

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