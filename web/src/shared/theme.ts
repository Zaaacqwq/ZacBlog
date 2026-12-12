import { readStorage, writeStorage } from './storage'

/** 用户的选择：浅色、深色，或跟随系统（默认） */
export type ThemeChoice = 'light' | 'dark' | 'system'
/** 实际生效的主题，写在 <html data-theme> 上 */
export type ResolvedTheme = 'light' | 'dark'

// index.html 里首屏前执行的内联脚本用同一个 key 和同一套规则，改这里要一起改
export const THEME_STORAGE_KEY = 'zacblog_theme'
export const DARK_QUERY = '(prefers-color-scheme: dark)'

/** 切换按钮的循环顺序：跟随系统 → 浅色 → 深色 → 跟随系统 */
export const NEXT_CHOICE: Record<ThemeChoice, ThemeChoice> = { system: 'light', light: 'dark', dark: 'system' }

/** 切换按钮的文案；前台按中 / EN 传入翻译，后台用默认的中文 */
export interface ThemeLabels {
  choice: Record<ThemeChoice, string>
  /** aria-label / title：当前选择和点击后会切到的选择 */
  toggle: (current: string, next: string) => string
}

export const DEFAULT_THEME_LABELS: ThemeLabels = {
  choice: { system: '跟随系统', light: '浅色', dark: '深色' },
  toggle: (current, next) => `主题：${current}，点击切换为${next}`,
}

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === 'light' || value === 'dark' || value === 'system'
}

/** 读保存的选择；没有、无效或存储不可用时都是 system */
export function readChoice(): ThemeChoice {
  const saved = readStorage(THEME_STORAGE_KEY)
  return isThemeChoice(saved) ? saved : 'system'
}

export function saveChoice(choice: ThemeChoice): void {
  writeStorage(THEME_STORAGE_KEY, choice)
}

function darkQuery(): MediaQueryList | null {
  try {
    return typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null
  } catch {
    return null
  }
}

export function systemTheme(): ResolvedTheme {
  return darkQuery()?.matches ? 'dark' : 'light'
}

export function resolveTheme(choice: ThemeChoice, system: ResolvedTheme): ResolvedTheme {
  return choice === 'system' ? system : choice
}

/** 系统深浅色变化时回调；返回取消监听的函数 */
export function subscribeSystemTheme(onChange: (theme: ResolvedTheme) => void): () => void {
  const mql = darkQuery()
  if (!mql) return () => {}
  const listener = (event: MediaQueryListEvent) => onChange(event.matches ? 'dark' : 'light')
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', listener)
    return () => mql.removeEventListener('change', listener)
  }
  // Safari 14 以前只有 addListener
  mql.addListener?.(listener)
  return () => mql.removeListener?.(listener)
}

export function applyTheme(theme: ResolvedTheme, root: HTMLElement = document.documentElement): void {
  root.dataset.theme = theme
  root.style.colorScheme = theme
}
