import { createContext, useContext } from 'react'
import type { Locale, Messages } from './translations'

/** 读者选的语言存在这里；没有存过时按浏览器语言 */
export const LANGUAGE_KEY = 'zacblog_lang'

export interface LanguageState {
  locale: Locale
  t: Messages
  setLocale: (locale: Locale) => void
}

export const LanguageContext = createContext<LanguageState | null>(null)

/** 已保存的合法选择优先；否则 navigator.language 以 zh 开头用中文，其余（含空值）一律英文 */
export function detectLocale(): Locale {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY)
    if (saved === 'zh' || saved === 'en') return saved
  } catch {
    // 存储不可用（隐私模式等）时按浏览器语言
  }
  const browser = typeof navigator === 'undefined' ? '' : (navigator.language ?? '')
  return browser.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

export function saveLocale(locale: Locale) {
  try {
    localStorage.setItem(LANGUAGE_KEY, locale)
  } catch {
    // 存不下就只在本次访问内生效
  }
}

export function useLanguage(): LanguageState {
  const state = useContext(LanguageContext)
  if (!state) throw new Error('useLanguage() must be used inside <LanguageProvider>')
  return state
}

/** 当前语言的界面文案 */
export function useT(): Messages {
  return useLanguage().t
}

export type { Locale, Messages }
