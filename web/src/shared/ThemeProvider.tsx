import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import {
  applyTheme,
  readChoice,
  resolveTheme,
  saveChoice,
  subscribeSystemTheme,
  systemTheme,
  type ResolvedTheme,
  type ThemeChoice,
} from './theme'
import { ThemeContext } from './useTheme'

/**
 * 主题状态的唯一来源：前台、登录页和后台都在它下面，所以选择是共享的。
 * 首屏的 data-theme 由 index.html 的内联脚本设置，这里接手后续的切换和系统变化。
 */
export default function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(readChoice)
  const [system, setSystem] = useState<ResolvedTheme>(systemTheme)

  // 一直跟踪系统的深浅色；只有选择是 system 时 resolved 才会用到它
  useEffect(() => subscribeSystemTheme(setSystem), [])

  const resolved = resolveTheme(choice, system)

  // 在浏览器绘制前写到 <html>，切换时不会闪一下旧颜色
  useLayoutEffect(() => applyTheme(resolved), [resolved])

  const setChoice = useCallback((next: ThemeChoice) => {
    saveChoice(next)
    setChoiceState(next)
    // 切回 system 时立即用当前的系统值
    setSystem(systemTheme())
  }, [])

  const value = useMemo(() => ({ choice, resolved, setChoice }), [choice, resolved, setChoice])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
