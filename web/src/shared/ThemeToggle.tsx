import { DEFAULT_THEME_LABELS, NEXT_CHOICE, type ThemeChoice, type ThemeLabels } from './theme'
import { useTheme } from './useTheme'

// 线框图标（Remix Icon line 系列），24×24、currentColor；不依赖 antd，前台也能用
const ICON_PATHS: Record<ThemeChoice, string> = {
  system:
    'M4 16h16V5H4v11zm9 2v2h4v2H7v-2h4v-2H2.99A1 1 0 0 1 2 16.99V4.01C2 3.45 2.46 3 2.99 3h18.02c.55 0 .99.45.99 1.01v12.98c0 .56-.46 1.01-.99 1.01H13z',
  light:
    'M12 18a6 6 0 1 1 0-12 6 6 0 0 1 0 12zm0-2a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM11 1h2v3h-2V1zm0 19h2v3h-2v-3zM3.51 4.93l1.42-1.42 2.12 2.13-1.41 1.41-2.13-2.12zm13.44 13.43 1.41-1.41 2.13 2.12-1.42 1.42-2.12-2.13zm2.12-14.85 1.42 1.42-2.13 2.12-1.41-1.41 2.12-2.13zM5.64 16.95l1.41 1.41-2.12 2.13-1.42-1.42 2.13-2.12zM23 11v2h-3v-2h3zM4 11v2H1v-2h3z',
  dark: 'M10 7a7 7 0 0 0 12 4.9v.1c0 5.52-4.48 10-10 10S2 17.52 2 12 6.48 2 12 2h.1A6.98 6.98 0 0 0 10 7zm-6 5a8 8 0 0 0 15.06 3.76A9 9 0 0 1 8.24 4.94 8 8 0 0 0 4 12z',
}

interface Props {
  className?: string
  /** 图标旁显示当前选择的文字（移动端菜单里用） */
  showLabel?: boolean
  labels?: ThemeLabels
}

/** 主题切换按钮：图标表示当前选择，点击按 跟随系统 → 浅色 → 深色 循环 */
export default function ThemeToggle({ className, showLabel = false, labels = DEFAULT_THEME_LABELS }: Props) {
  const { choice, setChoice } = useTheme()
  const next = NEXT_CHOICE[choice]
  const label = labels.toggle(labels.choice[choice], labels.choice[next])
  return (
    <button
      type="button"
      className={`theme-toggle${className ? ` ${className}` : ''}`}
      aria-label={label}
      title={label}
      data-choice={choice}
      onClick={() => setChoice(next)}
    >
      <svg className="theme-toggle-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={ICON_PATHS[choice]} fill="currentColor" />
      </svg>
      {showLabel && <span className="theme-toggle-text">{labels.choice[choice]}</span>}
    </button>
  )
}
