import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import indexHtml from '../../index.html?raw'
import { blockLocalStorage, mockSystemTheme } from '../test/systemTheme'
import { readChoice, resolveTheme, THEME_STORAGE_KEY } from './theme'
import ThemeProvider from './ThemeProvider'
import { useTheme } from './useTheme'

const html = () => document.documentElement
const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>

let system: ReturnType<typeof mockSystemTheme>
afterEach(() => system?.restore())

describe('readChoice / resolveTheme', () => {
  it('defaults to system when nothing or something invalid is saved', () => {
    expect(readChoice()).toBe('system')
    localStorage.setItem(THEME_STORAGE_KEY, 'purple')
    expect(readChoice()).toBe('system')
  })

  it.each(['light', 'dark', 'system'] as const)('returns the saved choice %s', (choice) => {
    localStorage.setItem(THEME_STORAGE_KEY, choice)
    expect(readChoice()).toBe(choice)
  })

  it('resolves system to the OS theme and an explicit choice to itself', () => {
    expect(resolveTheme('system', 'dark')).toBe('dark')
    expect(resolveTheme('system', 'light')).toBe('light')
    expect(resolveTheme('light', 'dark')).toBe('light')
    expect(resolveTheme('dark', 'light')).toBe('dark')
  })
})

describe('index.html pre-paint script', () => {
  const source = indexHtml
  const script = /<script id="theme-init">([\s\S]*?)<\/script>/.exec(source)?.[1] ?? ''
  const runScript = () => new Function(script)()

  it('comes before any stylesheet or module script and paints the dark background itself', () => {
    expect(script).toContain(THEME_STORAGE_KEY)
    const head = source.slice(0, source.indexOf('</head>'))
    expect(head.indexOf('id="theme-init"')).toBeLessThan(head.indexOf('<link'))
    expect(source.indexOf('id="theme-init"')).toBeLessThan(source.indexOf('type="module"'))
    // 深色时 <html> 自己就有深色底，前台/后台的样式还没加载时也不闪白
    expect(source).toMatch(/html\[data-theme='dark'\] \{[^}]*background: #0f1218/)
  })

  it.each([
    ['dark', null, 'dark'],
    ['light', null, 'light'],
    ['dark', 'system', 'dark'],
    ['dark', 'light', 'light'],
    ['light', 'dark', 'dark'],
    ['dark', 'garbage', 'dark'],
  ] as const)('OS %s + saved %s → data-theme=%s', (os, saved, expected) => {
    system = mockSystemTheme(os)
    if (saved) localStorage.setItem(THEME_STORAGE_KEY, saved)
    runScript()
    expect(html().dataset.theme).toBe(expected)
    expect(html().style.colorScheme).toBe(expected)
  })

  it('follows the system without throwing when localStorage is blocked', () => {
    system = mockSystemTheme('dark')
    const restore = blockLocalStorage()
    try {
      expect(runScript).not.toThrow()
      expect(html().dataset.theme).toBe('dark')
    } finally {
      restore()
    }
  })
})

describe('ThemeProvider', () => {
  it('follows the OS on first render when nothing is saved', () => {
    system = mockSystemTheme('dark')
    const { result } = renderHook(useTheme, { wrapper })
    expect(result.current.choice).toBe('system')
    expect(result.current.resolved).toBe('dark')
    expect(html().dataset.theme).toBe('dark')
  })

  it('lets a saved choice win over the OS', () => {
    system = mockSystemTheme('dark')
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    const { result } = renderHook(useTheme, { wrapper })
    expect(result.current.resolved).toBe('light')
    expect(html().dataset.theme).toBe('light')
  })

  it('follows an OS change live while on system, and only then', () => {
    system = mockSystemTheme('light')
    const { result } = renderHook(useTheme, { wrapper })
    expect(html().dataset.theme).toBe('light')

    system.set('dark')
    expect(result.current.resolved).toBe('dark')
    expect(html().dataset.theme).toBe('dark')

    act(() => result.current.setChoice('light'))
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    system.set('light')
    system.set('dark')
    expect(html().dataset.theme).toBe('light')

    // 切回 system 立即用当前的系统值
    act(() => result.current.setChoice('system'))
    expect(html().dataset.theme).toBe('dark')
    system.set('light')
    expect(html().dataset.theme).toBe('light')
  })

  it('stops listening to the OS when unmounted (also under StrictMode double effects)', () => {
    system = mockSystemTheme('light')
    const { unmount } = renderHook(useTheme, { wrapper, reactStrictMode: true })
    expect(system.listenerCount()).toBe(1)
    unmount()
    expect(system.listenerCount()).toBe(0)
  })

  it('falls back to following the system when localStorage is blocked', () => {
    system = mockSystemTheme('dark')
    const restore = blockLocalStorage()
    try {
      const { result } = renderHook(useTheme, { wrapper })
      expect(result.current.choice).toBe('system')
      expect(html().dataset.theme).toBe('dark')
      system.set('light')
      expect(html().dataset.theme).toBe('light')
      // 切换仍然生效，只是记不住
      act(() => result.current.setChoice('dark'))
      expect(html().dataset.theme).toBe('dark')
    } finally {
      restore()
    }
  })

  it('survives getItem / setItem throwing', () => {
    system = mockSystemTheme('dark')
    const denied = () => {
      throw new DOMException('quota', 'QuotaExceededError')
    }
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(denied)
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denied)
    try {
      const { result } = renderHook(useTheme, { wrapper })
      expect(result.current.choice).toBe('system')
      expect(html().dataset.theme).toBe('dark')
      act(() => result.current.setChoice('light'))
      expect(html().dataset.theme).toBe('light')
    } finally {
      get.mockRestore()
      set.mockRestore()
    }
  })
})
