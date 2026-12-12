import { createContext, useContext } from 'react'
import type { ResolvedTheme, ThemeChoice } from './theme'

export interface ThemeState {
  /** 用户的选择（含 system） */
  choice: ThemeChoice
  /** 实际生效的主题 */
  resolved: ResolvedTheme
  setChoice: (choice: ThemeChoice) => void
}

export const ThemeContext = createContext<ThemeState | null>(null)

/** 前台和后台共用的主题状态，需要在 ThemeProvider 里使用 */
export function useTheme(): ThemeState {
  const state = useContext(ThemeContext)
  if (!state) throw new Error('useTheme must be used inside <ThemeProvider>')
  return state
}
