import { act } from '@testing-library/react'
import { DARK_QUERY, type ResolvedTheme } from '../shared/theme'

type Listener = (event: MediaQueryListEvent) => void

/**
 * 可控的 prefers-color-scheme：set() 模拟用户在系统里切换深浅色，并像浏览器一样派发 change 事件。
 * 其它媒体查询（antd 的断点等）一律不匹配，和 setup.ts 里的默认桩一致。
 */
export function mockSystemTheme(initial: ResolvedTheme) {
  let dark = initial === 'dark'
  const listeners = new Set<Listener>()
  const original = window.matchMedia
  const matchMedia = (query: string) => {
    const isDark = query === DARK_QUERY
    return {
      get matches() {
        return isDark && dark
      },
      media: query,
      onchange: null,
      addEventListener: (_type: string, l: Listener) => isDark && listeners.add(l),
      removeEventListener: (_type: string, l: Listener) => listeners.delete(l),
      addListener: (l: Listener) => isDark && listeners.add(l),
      removeListener: (l: Listener) => listeners.delete(l),
      dispatchEvent: () => false,
    }
  }
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: matchMedia })
  return {
    set(theme: ResolvedTheme) {
      dark = theme === 'dark'
      act(() => listeners.forEach((l) => l({ matches: dark, media: DARK_QUERY } as MediaQueryListEvent)))
    },
    listenerCount: () => listeners.size,
    restore() {
      Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: original })
    },
  }
}

/** 模拟隐私模式 / 被禁用的 localStorage：连访问 window.localStorage 本身都抛 SecurityError */
export function blockLocalStorage() {
  const original = Object.getOwnPropertyDescriptor(window, 'localStorage')
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    },
  })
  return () => {
    if (original) Object.defineProperty(window, 'localStorage', original)
  }
}
