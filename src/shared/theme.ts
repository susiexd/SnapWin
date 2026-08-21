export type ThemeId = 'system' | 'light' | 'dark' | 'blue' | 'classic'
export type ThemeMode = 'light' | 'dark'

export interface ThemeState {
  theme: ThemeId
  accentColor: string
  resolved: ThemeMode
}

export const THEME_IDS: ThemeId[] = ['system', 'light', 'dark', 'blue', 'classic']
export const DEFAULT_THEME: ThemeId = 'dark'
export const DEFAULT_ACCENT = '#9BB8D6'

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEME_IDS.includes(value as ThemeId)
}

export function normalizeHex(value: unknown, fallback = DEFAULT_ACCENT): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  const expanded = /^#[0-9a-fA-F]{3}$/.test(trimmed)
    ? `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`
    : trimmed
  return /^#[0-9a-fA-F]{6}$/.test(expanded) ? expanded.toUpperCase() : fallback
}

export function resolveThemeMode(theme: ThemeId, systemDark: boolean): ThemeMode {
  if (theme === 'system') return systemDark ? 'dark' : 'light'
  return theme === 'dark' || theme === 'classic' || theme === 'blue' ? 'dark' : 'light'
}
