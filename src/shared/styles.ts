export interface BeautifyConfig {
  id: string
  name: string
  padding: number
  borderRadius: number
  bgColor: string
  bgType: 'solid' | 'gradient' | 'image'
  gradientStart?: string
  gradientEnd?: string
  bgImage?: string
}

export const WHITE_PRESET_ID = 'preset3'

export const BUILTIN_PRESETS: BeautifyConfig[] = [
  {
    id: WHITE_PRESET_ID,
    name: '简约纯白文档风',
    padding: 12,
    borderRadius: 12,
    bgColor: '#FFFFFF',
    bgType: 'solid',
  },
]

const LEGACY_BUILTIN_IDS = new Set([
  'preset1',
  'preset2',
  'preset4',
  'preset5',
  'preset-dark',
  'preset-business',
  'preset-borderless',
  'preset-blue',
])
const LEGACY_BUILTIN_NAMES = new Set(['深色圆角', '深色小圆角', '浅色圆角', '渐变圆角', '黑色无边框'])

export function isBuiltinStyleId(id: string | null | undefined): boolean {
  return Boolean(id && BUILTIN_PRESETS.some(preset => preset.id === id))
}

export function isLegacyBuiltin(styleOrId: string | Partial<BeautifyConfig> | null | undefined): boolean {
  if (!styleOrId) return false
  if (typeof styleOrId === 'string') {
    return LEGACY_BUILTIN_IDS.has(styleOrId) || styleOrId.startsWith('builtin-')
  }
  return LEGACY_BUILTIN_IDS.has(styleOrId.id || '') || LEGACY_BUILTIN_NAMES.has(styleOrId.name || '')
}

export function findStyle(styles: BeautifyConfig[], id: string): BeautifyConfig | undefined {
  return styles.find(style => style.id === id)
}

export function createCustomStyle(source: BeautifyConfig = BUILTIN_PRESETS[0]): BeautifyConfig {
  return {
    id: `custom-${Date.now()}`,
    name: '自定义样式',
    padding: source.padding,
    borderRadius: source.borderRadius,
    bgColor: source.bgColor === 'transparent' ? '#242933' : source.bgColor,
    bgType: source.bgType === 'image' ? 'solid' : source.bgType,
    bgImage: undefined,
  }
}

export function isValidHex(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value)
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))
}
