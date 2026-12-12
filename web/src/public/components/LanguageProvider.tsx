import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LanguageContext, detectLocale, saveLocale, type LanguageState, type Locale } from '../lib/language'
import { HTML_LANG, translations } from '../lib/translations'

/**
 * 前台语言：初始值见 detectLocale()，切换后存到 localStorage。
 * 切换只换 context 的值，子树原地重渲染：不刷新、不重新挂载页面，滚动位置和输入框内容都在。
 */
export default function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectLocale)

  // 离开前台（进入后台/登录页）时还原 <html lang>；必须写在下面那个 effect 之前，才能记到改之前的值
  useEffect(() => {
    const root = document.documentElement
    const previous = root.getAttribute('lang')
    return () => {
      if (previous === null) root.removeAttribute('lang')
      else root.setAttribute('lang', previous)
    }
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('lang', HTML_LANG[locale])
  }, [locale])

  const value = useMemo<LanguageState>(
    () => ({
      locale,
      t: translations[locale],
      setLocale: (next) => {
        saveLocale(next)
        setLocaleState(next)
      },
    }),
    [locale],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
