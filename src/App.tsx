import React, { useEffect, useMemo, useState } from 'react'
import {
  BeautifyConfig,
  BUILTIN_PRESETS,
  WHITE_PRESET_ID,
  findStyle,
  isBuiltinStyleId,
} from './shared/styles'
import {
  DEFAULT_ACCENT,
  DEFAULT_THEME,
  ThemeId,
  ThemeState,
  normalizeHex,
} from './shared/theme'

type Tab = 'home' | 'settings'

interface ScreenshotResult {
  width: number
  height: number
  dataUrl: string
  copiedToClipboard: boolean
}

const COLORS = {
  page: 'var(--page)',
  panel: 'var(--panel)',
  panelRaised: 'var(--panel-raised)',
  input: 'var(--input)',
  border: 'var(--border)',
  borderStrong: 'var(--border-strong)',
  text: 'var(--text)',
  muted: 'var(--muted)',
  accent: 'var(--accent)',
  accentStrong: 'var(--accent-strong)',
  accentInk: 'var(--accent-ink)',
  danger: 'var(--danger)',
  dangerBorder: 'var(--danger-border)',
  statusBg: 'var(--status-bg)',
  statusBorder: 'var(--status-border)',
  statusText: 'var(--status-text)',
  backdrop: 'var(--backdrop)',
}

const THEME_OPTIONS: Array<{ id: ThemeId; name: string; description: string }> = [
  { id: 'system', name: '跟随系统', description: '跟随系统外观' },
  { id: 'light', name: '浅色', description: '明亮清爽' },
  { id: 'dark', name: '深色', description: '舒适暗色' },
  { id: 'blue', name: '魔法蓝', description: '深蓝专注' },
  { id: 'classic', name: '经典深色', description: '纯粹黑色' },
]

const ACCENT_OPTIONS = ['#9BB8D6', '#7EA6E5', '#E07A5F', '#6A994E', '#D4A04A', '#C58AF9']

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))
const isValidHex = (value: string) => /^#[0-9a-fA-F]{6}$/.test(value)
const createCustomStyle = (source: BeautifyConfig): BeautifyConfig => ({
  id: `custom-${Date.now()}`,
  name: '自定义样式',
  padding: source.padding,
  borderRadius: source.borderRadius,
  bgColor: source.bgColor === 'transparent' ? '#242933' : source.bgColor,
  bgType: source.bgType === 'image' ? 'solid' : source.bgType,
})
const resolveStyle = (id: string, customStyles: BeautifyConfig[]) => findStyle([...BUILTIN_PRESETS, ...customStyles], id) || BUILTIN_PRESETS[0]

function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [shortcut, setShortcut] = useState('Cmd+Shift+A')
  const [settingShortcut, setSettingShortcut] = useState(false)
  const [savePath, setSavePath] = useState('~/Pictures/SnapWin')
  const [selectedStyleId, setSelectedStyleId] = useState(WHITE_PRESET_ID)
  const [customStyles, setCustomStyles] = useState<BeautifyConfig[]>([])
  const [draft, setDraft] = useState<BeautifyConfig>(BUILTIN_PRESETS[0])
  const [hexColor, setHexColor] = useState(BUILTIN_PRESETS[0].bgColor)
  const [isCreating, setIsCreating] = useState(false)
  const [status, setStatus] = useState('')
  const [editingScreenshot, setEditingScreenshot] = useState<ScreenshotResult | null>(null)
  const [savedScreenshotPath, setSavedScreenshotPath] = useState<string | null>(null)
  const [isSavingScreenshot, setIsSavingScreenshot] = useState(false)
  const [saveScreenshotError, setSaveScreenshotError] = useState('')
  const [themeState, setThemeState] = useState<ThemeState>({ theme: DEFAULT_THEME, accentColor: DEFAULT_ACCENT, resolved: 'dark' })
  const [customAccent, setCustomAccent] = useState(DEFAULT_ACCENT)
  const selectedStyle = useMemo(() => resolveStyle(selectedStyleId, customStyles), [selectedStyleId, customStyles])
  const editingExistingCustom = !isCreating && !isBuiltinStyleId(selectedStyleId)
  const editorEnabled = isCreating || editingExistingCustom

  const applyTheme = (next: ThemeState) => {
    const normalized = { ...next, accentColor: normalizeHex(next.accentColor) }
    document.documentElement.dataset.theme = normalized.theme
    document.documentElement.dataset.mode = normalized.resolved
    document.documentElement.style.setProperty('--accent', normalized.accentColor)
    setThemeState(normalized)
    setCustomAccent(normalized.accentColor)
  }

  useEffect(() => {
    const unsubscribe = window.snapwin?.onThemeChanged?.(applyTheme)
    Promise.all([
      window.snapwin?.getShortcut?.(),
      window.snapwin?.getSavePath?.(),
      window.snapwin?.getBeautifyConfig?.(),
      window.snapwin?.getCurrentStyle?.(),
      window.snapwin?.getTheme?.(),
    ]).then(([loadedShortcut, loadedPath, loadedCustom, current, loadedTheme]) => {
      if (loadedShortcut) setShortcut(loadedShortcut as string)
      if (loadedPath) setSavePath(loadedPath as string)
      if (Array.isArray(loadedCustom)) setCustomStyles(loadedCustom as BeautifyConfig[])
      if (current) {
        const style = current as BeautifyConfig
        setSelectedStyleId(style.id)
        setDraft(style)
        setHexColor(style.bgColor)
      }
      if (loadedTheme) applyTheme(loadedTheme as ThemeState)
    })

    const unsubscribeScreenshot = window.snapwin?.onScreenshotComplete?.(result => {
      setSavedScreenshotPath(null)
      setSaveScreenshotError('')
      setEditingScreenshot(result)
    })
    return () => {
      unsubscribe?.()
      unsubscribeScreenshot?.()
    }
  }, [])

  useEffect(() => {
    if (!settingShortcut) return
    const handleKeyDown = async (event: KeyboardEvent) => {
      event.preventDefault()
      const parts: string[] = []
      if (event.metaKey) parts.push('Cmd')
      if (event.ctrlKey) parts.push('Ctrl')
      if (event.shiftKey) parts.push('Shift')
      if (event.altKey) parts.push('Alt')
      if (!['Meta', 'Control', 'Shift', 'Alt'].includes(event.key)) {
        parts.push(event.key.length === 1 ? event.key.toUpperCase() : event.key)
        const result = await window.snapwin?.setShortcut?.(parts.join('+'))
        if (result?.success) {
          setShortcut(result.shortcut)
          setStatus('快捷键已保存')
        } else {
          setStatus('快捷键设置失败')
        }
        setSettingShortcut(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [settingShortcut])

  const selectStyle = async (style: BeautifyConfig) => {
    setSelectedStyleId(style.id)
    setDraft(style)
    setHexColor(style.bgColor)
    setIsCreating(false)
    const success = await window.snapwin?.setCurrentStyle?.(style)
    setStatus(success ? `${style.name} 已激活` : '样式激活失败')
  }

  const handleDraftChange = <K extends keyof BeautifyConfig>(field: K, value: BeautifyConfig[K]) => {
    setDraft(current => ({ ...current, [field]: value }))
  }

  const handleNumberChange = (field: 'padding' | 'borderRadius', value: string) => {
    const max = field === 'padding' ? 100 : 50
    const parsed = Number(value)
    handleDraftChange(field, clamp(Number.isNaN(parsed) ? 0 : parsed, 0, max))
  }

  const handleHexChange = (value: string) => {
    const normalized = value.startsWith('#') ? value : `#${value}`
    setHexColor(normalized)
    if (isValidHex(normalized)) {
      setDraft(current => ({ ...current, bgColor: normalized.toUpperCase(), bgType: 'solid', bgImage: undefined }))
    }
  }

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) {
      setStatus('请选择有效的图片文件')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const bgImage = String(reader.result)
      setDraft(current => ({ ...current, bgType: 'image', bgImage }))
      setStatus('背景图片已载入，保存后用于截图')
    }
    reader.readAsDataURL(file)
    event.target.value = ''
  }

  const startCreating = () => {
    const newDraft = createCustomStyle(selectedStyle)
    setDraft(newDraft)
    setHexColor(newDraft.bgColor)
    setIsCreating(true)
    setStatus('正在创建自定义样式')
  }

  const saveDraft = async () => {
    if (!draft.name.trim()) {
      setStatus('请输入样式名称')
      return
    }
    const nextStyles = isCreating
      ? [...customStyles, { ...draft, id: draft.id || `custom-${Date.now()}` }]
      : customStyles.map(style => style.id === draft.id ? draft : style)
    const saved = await window.snapwin?.setBeautifyConfig?.(nextStyles)
    if (!saved) {
      setStatus('样式保存失败')
      return
    }
    const savedDraft = isCreating ? nextStyles[nextStyles.length - 1] : draft
    setCustomStyles(nextStyles)
    setSelectedStyleId(savedDraft.id)
    setDraft(savedDraft)
    setIsCreating(false)
    await window.snapwin?.setCurrentStyle?.(savedDraft)
    setStatus(isCreating ? '自定义样式已创建' : '自定义样式已更新')
  }

  const cancelCustom = () => {
    setIsCreating(false)
    const restored = resolveStyle(selectedStyleId, customStyles)
    setDraft(restored)
    setHexColor(restored.bgColor)
    setStatus('已取消未保存修改')
  }

  const deleteCustom = async (id: string) => {
    const style = customStyles.find(item => item.id === id)
    if (!style || !window.confirm(`确定删除“${style.name}”吗？此操作无法撤销。`)) return
    const nextStyles = customStyles.filter(item => item.id !== id)
    const saved = await window.snapwin?.setBeautifyConfig?.(nextStyles)
    if (!saved) {
      setStatus('删除样式失败')
      return
    }
    setCustomStyles(nextStyles)
    setIsCreating(false)
    const fallback = BUILTIN_PRESETS[0]
    setSelectedStyleId(fallback.id)
    setDraft(fallback)
    setHexColor(fallback.bgColor)
    await window.snapwin?.setCurrentStyle?.(fallback)
    setStatus('自定义样式已删除，已切换到简约纯白文档风')
  }

  const saveScreenshot = async () => {
    if (!editingScreenshot || isSavingScreenshot) return

    setIsSavingScreenshot(true)
    setSaveScreenshotError('')
    try {
      const result = await window.snapwin.saveScreenshot(editingScreenshot.dataUrl)
      if (result.success && result.savedPath) {
        setSavedScreenshotPath(result.savedPath)
        setStatus(`已保存到 ${result.savedPath}`)
      } else {
        setSaveScreenshotError(result.error || '保存到设置路径失败')
      }
    } catch {
      setSaveScreenshotError('保存到设置路径失败')
    } finally {
      setIsSavingScreenshot(false)
    }
  }

  const changeTheme = async (theme: ThemeId) => {
    try {
      const next = await window.snapwin?.setTheme?.(theme, themeState.accentColor)
      if (next) {
        applyTheme(next)
        setStatus(`${THEME_OPTIONS.find(option => option.id === next.theme)?.name || '主题'} 已激活`)
      }
    } catch {
      setStatus('主题切换失败')
    }
  }

  const changeAccent = async (accentColor: string) => {
    const normalized = normalizeHex(accentColor, themeState.accentColor)
    try {
      const next = await window.snapwin?.setTheme?.(themeState.theme, normalized)
      if (next) {
        applyTheme(next)
        setStatus('强调色已保存')
      }
    } catch {
      setStatus('强调色保存失败')
    }
  }

  const resetTheme = async () => {
    try {
      const next = await window.snapwin?.setTheme?.(DEFAULT_THEME, DEFAULT_ACCENT)
      if (next) {
        applyTheme(next)
        setStatus('主题已恢复默认')
      }
    } catch {
      setStatus('恢复主题失败')
    }
  }

  const renderStylePreview = (style: BeautifyConfig, compact = false) => {
    const backgroundImage = style.bgType === 'image' && style.bgImage ? `url(${style.bgImage})` : undefined
    const previewPadding = compact ? Math.min(style.padding, 12) : style.padding
    return (
      <div
        style={{
          width: compact ? '100%' : 240,
          aspectRatio: '16 / 10',
          height: 'auto',
          boxSizing: 'border-box',
          padding: previewPadding,
          borderRadius: style.borderRadius,
          backgroundColor: style.bgType === 'image' ? '#20252d' : style.bgColor,
          backgroundImage,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundClip: 'padding-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {style.bgColor === 'transparent' && style.bgType !== 'image' && (
          <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(45deg, #343a44 25%, transparent 25%), linear-gradient(-45deg, #343a44 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #343a44 75%), linear-gradient(-45deg, transparent 75%, #343a44 75%)', backgroundSize: '12px 12px', backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0', opacity: 0.55 }} />
        )}
        <div style={{ position: 'relative', width: '78%', aspectRatio: '16 / 10', height: 'auto', background: '#687384', borderRadius: Math.max(0, style.borderRadius - 4), boxShadow: '0 5px 12px rgba(0,0,0,.18)' }} />
      </div>
    )
  }

  const numberControl = (label: string, field: 'padding' | 'borderRadius', max: number) => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <label style={styles.label}>{label}</label>
      <div style={styles.controlLine}>
        <input disabled={!editorEnabled} type="range" min={0} max={max} value={draft[field]} onChange={event => handleNumberChange(field, event.target.value)} style={styles.range} />
        <input disabled={!editorEnabled} type="number" min={0} max={max} value={draft[field]} onChange={event => handleNumberChange(field, event.target.value)} style={styles.numberInput} />
      </div>
    </div>
  )

  return (
    <div style={styles.page}>
      <div style={styles.nav}>
        {(['home', 'settings'] as Tab[]).map(item => (
          <button key={item} onClick={() => setTab(item)} style={{ ...styles.navButton, ...(tab === item ? styles.navButtonActive : {}) }}>
            {item === 'home' ? '首页' : '设置'}
          </button>
        ))}
      </div>

      {tab === 'home' && (
        <div style={styles.content}>
          <h1 style={styles.title}>📸 SnapWin</h1>
          <p style={styles.subtitle}>截图美化工具</p>
          <div style={styles.homeCard}>
            <p style={{ margin: 0 }}><strong>当前快捷键：</strong><code style={styles.keycap}>{shortcut}</code></p>
            <p style={{ ...styles.muted, marginBottom: 0 }}>按下快捷键开始截图，拖拽选择区域后松开鼠标</p>
          </div>
          {status && <div style={styles.status}>{status}</div>}
          <p style={styles.muted}>截图会自动复制到剪贴板；需要时可在结果页保存到：{savePath}</p>
        </div>
      )}

      {tab === 'settings' && (
        <div style={styles.content}>
          <h2 style={styles.sectionTitle}>设置</h2>
          {status && <div style={styles.status}>{status}</div>}
          <section style={styles.settingsSection}>
            <div style={styles.sectionHeading}>快捷键</div>
            <button onClick={() => { setSettingShortcut(true); setStatus('请按下新的快捷键...') }} style={styles.secondaryButton}>{settingShortcut ? '按下新快捷键...' : shortcut}</button>
          </section>

          <section style={styles.settingsSection}>
            <div style={styles.sectionHeading}>截图样式</div>
            <div style={styles.subheading}>内置预设</div>
            <div style={styles.presetGrid}>
              {BUILTIN_PRESETS.map(style => (
                <button key={style.id} onClick={() => selectStyle(style)} style={{ ...styles.styleCard, ...(selectedStyleId === style.id ? styles.styleCardSelected : {}) }}>
                  {renderStylePreview(style, true)}
                  <span style={styles.cardName}>{style.name}</span>
                  {selectedStyleId === style.id && <span style={styles.checkmark}>✓</span>}
                </button>
              ))}
            </div>

            <div style={styles.customHeader}>
              <div style={styles.subheading}>自定义样式</div>
              <button type="button" onClick={startCreating} style={styles.addStyleButton}>＋ 添加自定义样式</button>
            </div>
            {customStyles.length > 0 && (
              <div style={styles.presetGrid}>
                {customStyles.map(style => (
                  <div key={style.id} style={styles.customStyleItem}>
                    <button onClick={() => selectStyle(style)} style={{ ...styles.styleCard, ...(selectedStyleId === style.id ? styles.styleCardSelected : {}) }}>
                      {renderStylePreview(style, true)}
                      <span style={styles.cardName}>{style.name}</span>
                      {selectedStyleId === style.id && <span style={styles.checkmark}>✓</span>}
                    </button>
                    <button aria-label={`删除${style.name}`} onClick={event => { event.stopPropagation(); deleteCustom(style.id) }} style={styles.deleteDot}>×</button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section style={{ ...styles.editor, opacity: editorEnabled ? 1 : 0.58 }}>
            <div style={styles.editorForm}>
              <div style={styles.editorHeading}>{isCreating ? '新建自定义样式' : '自定义样式编辑'}</div>
              <label style={styles.label}>样式名称</label>
              <input disabled={!editorEnabled} value={draft.name} onChange={event => handleDraftChange('name', event.target.value)} style={styles.input} />
              <div style={styles.twoControls}>
                {numberControl('Padding (px)', 'padding', 100)}
                {numberControl('圆角 (px)', 'borderRadius', 50)}
              </div>
              <label style={styles.label}>背景</label>
              <div style={styles.colorLine}>
                <input disabled={!editorEnabled} type="color" value={isValidHex(draft.bgColor) ? draft.bgColor : '#242933'} onChange={event => { setHexColor(event.target.value); handleDraftChange('bgColor', event.target.value.toUpperCase()); handleDraftChange('bgType', 'solid'); handleDraftChange('bgImage', undefined) }} style={styles.colorInput} />
                <input disabled={!editorEnabled} value={hexColor} onChange={event => handleHexChange(event.target.value)} style={{ ...styles.input, flex: 1 }} placeholder="#RRGGBB" />
              </div>
              <div style={styles.imageLine}>
                <label style={{ ...styles.uploadButton, ...(editorEnabled ? {} : styles.disabledButton) }}>
                  上传图片背景
                  <input disabled={!editorEnabled} type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
                </label>
                {draft.bgType === 'image' && <span style={styles.imageHint}>已使用图片背景</span>}
              </div>
              <div style={styles.actions}>
                <button disabled={!editorEnabled} onClick={cancelCustom} style={styles.secondaryButton}>取消</button>
                <button disabled={!editorEnabled} onClick={saveDraft} style={styles.primaryButton}>{isCreating ? '保存样式' : '更新样式'}</button>
                {!isCreating && editingExistingCustom && <button disabled={!editorEnabled} onClick={() => deleteCustom(draft.id)} style={styles.dangerButton}>删除样式</button>}
              </div>
            </div>
            <div style={styles.previewColumn}>
              <div style={styles.previewLabel}>实时预览 · 1:1</div>
              {renderStylePreview(draft)}
              <div style={styles.previewMeta}>内边距 {draft.padding}px · 圆角 {draft.borderRadius}px</div>
            </div>
          </section>

          <section style={styles.settingsSection}>
            <div style={styles.themeHeader}>
              <div>
                <div style={styles.sectionHeading}>主题</div>
                <div style={styles.subheading}>选择主题，跟随系统会使用操作系统的外观偏好</div>
              </div>
              <button type="button" onClick={() => void resetTheme()} style={styles.resetButton}>恢复默认</button>
            </div>
            <div className="theme-picker">
              <div className="theme-cards" role="radiogroup" aria-label="主题选择">
                {THEME_OPTIONS.map(option => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={themeState.theme === option.id}
                    aria-label={`${option.name}：${option.description}`}
                    className={`theme-card${themeState.theme === option.id ? ' active' : ''}`}
                    onClick={() => void changeTheme(option.id)}
                  >
                    <div className={`theme-preview theme-preview-${option.id}`} />
                    <span className="theme-card-label">{option.name}</span>
                  </button>
                ))}
              </div>
              <div className="theme-swatches" role="radiogroup" aria-label="强调色选择">
                {ACCENT_OPTIONS.map(accent => (
                  <button
                    key={accent}
                    type="button"
                    aria-label={`强调色 ${accent}`}
                    aria-checked={themeState.accentColor === accent}
                    role="radio"
                    className={`theme-swatch${themeState.accentColor === accent ? ' active' : ''}`}
                    style={{ '--swatch': accent } as React.CSSProperties}
                    onClick={() => void changeAccent(accent)}
                  />
                ))}
                <label className={`theme-swatch custom${ACCENT_OPTIONS.includes(themeState.accentColor) ? '' : ' active'}`} title="自定义颜色">
                  <input
                    type="color"
                    value={customAccent}
                    aria-label="自定义强调色"
                    onChange={event => {
                      const value = event.target.value.toUpperCase()
                      setCustomAccent(value)
                      void changeAccent(value)
                    }}
                  />
                </label>
              </div>
            </div>
          </section>

          <section style={styles.settingsSection}>
            <div style={styles.sectionHeading}>保存路径</div>
            <input value={savePath} onChange={event => setSavePath(event.target.value)} onBlur={() => window.snapwin?.setSavePath?.(savePath)} style={styles.input} />
          </section>
        </div>
      )}

      {editingScreenshot && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modal}>
            <h3 style={{ marginTop: 0 }}>{editingScreenshot.copiedToClipboard ? '📸 已复制到剪贴板' : '⚠️ 自动复制失败'}</h3>
            <img src={editingScreenshot.dataUrl} alt="截图预览" style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: 8 }} />
            {editingScreenshot.copiedToClipboard
              ? <p style={styles.muted}>现在可直接粘贴到任意应用。</p>
              : <p style={styles.modalError}>未能自动复制，但仍可保存到设置路径。</p>}
            {savedScreenshotPath && <p style={styles.muted}>已保存到：{savedScreenshotPath}</p>}
            {saveScreenshotError && <p style={styles.modalError}>{saveScreenshotError}</p>}
            <div style={styles.actions}>
              <button disabled={isSavingScreenshot} onClick={() => void saveScreenshot()} style={{ ...styles.primaryButton, ...(isSavingScreenshot ? styles.disabledButton : {}) }}>
                {isSavingScreenshot ? '正在保存…' : savedScreenshotPath ? '再次保存到设置路径' : '保存到设置路径'}
              </button>
              <button onClick={() => { setSavedScreenshotPath(null); setSaveScreenshotError(''); setEditingScreenshot(null) }} style={styles.secondaryButton}>关闭</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', boxSizing: 'border-box', background: COLORS.page, color: COLORS.text, fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif', fontSize: 13 },
  nav: { display: 'flex', borderBottom: `1px solid ${COLORS.border}`, background: COLORS.panel },
  navButton: { flex: 1, padding: '11px 16px', background: 'transparent', border: 0, color: COLORS.muted, fontSize: 13, cursor: 'pointer' },
  navButtonActive: { color: COLORS.text, background: COLORS.panelRaised, boxShadow: `inset 0 -2px ${COLORS.accent}` },
  content: { padding: '18px 22px 24px', maxWidth: 900, margin: '0 auto' },
  title: { fontSize: 25, margin: '0 0 4px', fontWeight: 650 },
  subtitle: { color: COLORS.muted, margin: '0 0 18px' },
  sectionTitle: { fontSize: 20, margin: '0 0 15px', fontWeight: 650 },
  homeCard: { background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: 16, borderRadius: 11, marginBottom: 15 },
  keycap: { display: 'inline-block', background: COLORS.panelRaised, border: `1px solid ${COLORS.borderStrong}`, padding: '3px 9px', borderRadius: 5, marginLeft: 8, color: COLORS.text },
  muted: { color: COLORS.muted, fontSize: 12 },
  status: { background: COLORS.statusBg, border: `1px solid ${COLORS.statusBorder}`, color: COLORS.statusText, padding: '9px 11px', borderRadius: 7, marginBottom: 13 },
  settingsSection: { marginBottom: 18 },
  themeHeader: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 10 },
  resetButton: { border: 0, background: 'transparent', color: COLORS.muted, cursor: 'pointer', fontSize: 12, padding: '4px 2px', whiteSpace: 'nowrap' },
  sectionHeading: { color: COLORS.text, fontSize: 14, fontWeight: 600, marginBottom: 9 },
  subheading: { color: COLORS.muted, fontSize: 12, marginBottom: 8 },
  customHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14, marginBottom: 8 },
  addStyleButton: { height: 28, padding: '0 10px', borderRadius: 6, border: `1px solid ${COLORS.borderStrong}`, background: COLORS.panelRaised, color: COLORS.text, cursor: 'pointer', fontSize: 11 },
  presetGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 220px))', gap: 8, alignItems: 'start' },
  customStyleItem: { position: 'relative', width: '100%', maxWidth: 220 },
  styleCard: { position: 'relative', display: 'block', width: '100%', minWidth: 0, padding: 5, borderRadius: 9, border: `1px solid ${COLORS.border}`, background: COLORS.panel, color: COLORS.text, cursor: 'pointer', textAlign: 'left', transition: 'background .16s ease, border-color .16s ease, transform .16s ease' },
  styleCardSelected: { border: `1px solid ${COLORS.accent}`, background: COLORS.panelRaised, boxShadow: `0 0 0 2px color-mix(in srgb, ${COLORS.accent} 13%, transparent)` },
  cardName: { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11, padding: '5px 3px 2px', color: COLORS.text },
  checkmark: { position: 'absolute', right: 7, bottom: 7, width: 16, height: 16, borderRadius: '50%', display: 'grid', placeItems: 'center', background: COLORS.accent, color: COLORS.accentInk, fontSize: 11, fontWeight: 700 },
  deleteDot: { position: 'absolute', top: 3, right: 3, width: 15, height: 15, borderRadius: '50%', border: `1px solid ${COLORS.page}`, background: COLORS.dangerBorder, color: '#fff', fontSize: 11, lineHeight: '12px', padding: 0, cursor: 'pointer', zIndex: 2 },
  editor: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 240px', gap: 20, background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16, marginBottom: 18, transition: 'opacity .15s ease' },
  editorForm: { minWidth: 0, display: 'flex', flexDirection: 'column' },
  editorHeading: { fontSize: 14, fontWeight: 600, marginBottom: 13 },
  label: { color: COLORS.muted, fontSize: 11, marginBottom: 6, display: 'block' },
  input: { boxSizing: 'border-box', width: '100%', height: 32, padding: '0 9px', borderRadius: 6, border: `1px solid ${COLORS.border}`, background: COLORS.input, color: COLORS.text, outline: 'none' },
  twoControls: { display: 'flex', gap: 12, marginTop: 13 },
  controlLine: { display: 'flex', gap: 7, alignItems: 'center' },
  range: { flex: 1, minWidth: 0, accentColor: COLORS.accent },
  numberInput: { width: 47, height: 28, boxSizing: 'border-box', borderRadius: 5, border: `1px solid ${COLORS.border}`, background: COLORS.input, color: COLORS.text, padding: '0 5px' },
  colorLine: { display: 'flex', gap: 8, alignItems: 'center' },
  colorInput: { width: 38, height: 32, padding: 2, border: `1px solid ${COLORS.border}`, borderRadius: 6, background: COLORS.input },
  imageLine: { display: 'flex', gap: 9, alignItems: 'center', marginTop: 9 },
  uploadButton: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 29, padding: '0 10px', borderRadius: 6, border: `1px solid ${COLORS.border}`, background: COLORS.panelRaised, color: COLORS.text, cursor: 'pointer', fontSize: 11 },
  disabledButton: { cursor: 'not-allowed', opacity: .65 },
  imageHint: { color: COLORS.muted, fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  actions: { display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 18, flexWrap: 'wrap' },
  primaryButton: { height: 31, padding: '0 13px', borderRadius: 6, border: `1px solid ${COLORS.accentStrong}`, background: COLORS.accentStrong, color: COLORS.accentInk, fontWeight: 600, cursor: 'pointer' },
  secondaryButton: { height: 31, padding: '0 12px', borderRadius: 6, border: `1px solid ${COLORS.borderStrong}`, background: COLORS.panelRaised, color: COLORS.text, cursor: 'pointer' },
  dangerButton: { height: 31, padding: '0 12px', borderRadius: 6, border: `1px solid ${COLORS.dangerBorder}`, background: 'transparent', color: COLORS.danger, cursor: 'pointer' },
  previewColumn: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minWidth: 0 },
  previewLabel: { alignSelf: 'flex-start', color: COLORS.muted, fontSize: 11, marginBottom: 8 },
  previewMeta: { color: COLORS.muted, fontSize: 11, marginTop: 8 },
  modalBackdrop: { position: 'fixed', inset: 0, background: COLORS.backdrop, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  modal: { width: 'min(680px, 82vw)', maxHeight: '88vh', overflow: 'auto', background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 20 },
  modalError: { color: COLORS.danger, fontSize: 12 },
}

export default App
