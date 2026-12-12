import { fireEvent, screen, within } from '@testing-library/react'
import { THEME_STORAGE_KEY } from '../../shared/theme'
import { mockSystemTheme } from '../../test/systemTheme'
import { mockApi, renderAt, setLanguage } from './helpers'

let system: ReturnType<typeof mockSystemTheme>
beforeEach(() => setLanguage('zh'))
afterEach(() => {
  system.restore()
  vi.unstubAllGlobals()
})

const theme = () => document.documentElement.dataset.theme

describe('NavBar theme toggle', () => {
  it('cycles system → light → dark → system on desktop and saves the choice', async () => {
    system = mockSystemTheme('dark')
    mockApi()
    renderAt('/about')
    const nav = await screen.findByRole('banner')
    const toggle = () => within(nav).getByRole('button', { name: /^主题：/ })

    expect(toggle()).toHaveAccessibleName('主题：跟随系统，点击切换为浅色')
    expect(theme()).toBe('dark')

    fireEvent.click(toggle())
    expect(toggle()).toHaveAccessibleName('主题：浅色，点击切换为深色')
    expect(theme()).toBe('light')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

    fireEvent.click(toggle())
    expect(toggle()).toHaveAccessibleName('主题：深色，点击切换为跟随系统')
    expect(theme()).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    fireEvent.click(toggle())
    expect(toggle()).toHaveAccessibleName('主题：跟随系统，点击切换为浅色')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system')
    system.set('light')
    expect(theme()).toBe('light')
  })

  it('has a toggle with a visible label in the mobile menu', async () => {
    system = mockSystemTheme('light')
    mockApi()
    renderAt('/about')
    fireEvent.click(await screen.findByRole('button', { name: '菜单' }))
    const menu = screen.getByRole('navigation', { name: '移动端导航' }).parentElement!
    const toggle = within(menu).getByRole('button', { name: /^主题：/ })
    expect(toggle).toHaveTextContent('跟随系统')

    fireEvent.click(toggle)
    fireEvent.click(toggle)
    expect(toggle).toHaveTextContent('深色')
    expect(theme()).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    // 菜单不会因为切换主题而收起，桌面按钮显示同一个选择
    expect(screen.getByRole('navigation', { name: '移动端导航' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: '主题：深色，点击切换为跟随系统' })).toHaveLength(2)
    // 和中 / EN 按钮在同一行
    expect(within(menu).getByRole('button', { name: '切换到英文' })).toBeInTheDocument()
  })

  it('follows the 中 / EN choice for its labels', async () => {
    system = mockSystemTheme('light')
    setLanguage('en')
    mockApi()
    renderAt('/about')
    const toggle = await screen.findByRole('button', { name: 'Theme: System, click to switch to Light' })
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }))
    expect(toggle).toHaveAccessibleName('主题：跟随系统，点击切换为浅色')
  })
})
