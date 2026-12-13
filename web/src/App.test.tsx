import { act, fireEvent, screen, within } from '@testing-library/react'
import { PRELOAD_TIMEOUT, preloadAdminRoutes } from './test/preloadAdmin'
import { renderRoutes } from './test/renderRoutes'
import { mockSystemTheme } from './test/systemTheme'

beforeAll(preloadAdminRoutes, PRELOAD_TIMEOUT)

function renderAt(path: string) {
  return renderRoutes(path)
}

describe('routes', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ code: 200, msg: 'ok', data: null }), { status: 200 })),
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  it('renders the public home page', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { name: "Zac's Blog" })).toBeInTheDocument()
  })

  it('sends anonymous visitors of the admin to the login page', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })))
    // 登录页跟随前台的语言（ZB-15）；jsdom 的浏览器语言是 en-US，这里按中文看
    localStorage.setItem('zacblog_lang', 'zh')
    renderAt('/admin')
    expect(await screen.findByRole('heading', { name: '登录后台' })).toBeInTheDocument()
    vi.unstubAllGlobals()
    localStorage.removeItem('zacblog_lang')
  })

  it('shares one saved theme between the public site and the admin, and keeps it after a reload', async () => {
    const system = mockSystemTheme('light')
    localStorage.setItem('zacblog_lang', 'zh')
    try {
      const { router, unmount } = renderAt('/about')
      const nav = await screen.findByRole('banner')
      fireEvent.click(within(nav).getByRole('button', { name: /^主题：/ })) // system → light
      fireEvent.click(within(nav).getByRole('button', { name: /^主题：/ })) // light → dark
      expect(document.documentElement.dataset.theme).toBe('dark')

      // 同一个页面里进入后台登录页：还是深色，后台的按钮显示同一个选择
      act(() => {
        void router.navigate('/admin/login')
      })
      expect(await screen.findByRole('heading', { name: '登录后台' })).toBeInTheDocument()
      expect(document.documentElement.dataset.theme).toBe('dark')
      expect(screen.getByRole('button', { name: /^主题：/ })).toHaveAccessibleName('主题：深色，点击切换为跟随系统')

      // 登录页的“回到博客”回到前台，主题不变
      fireEvent.click(screen.getByRole('link', { name: '回到博客' }))
      expect(await screen.findByRole('heading', { name: "Zac's Blog" })).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/')
      expect(document.documentElement.dataset.theme).toBe('dark')

      // “刷新”：卸载后重新挂载，读回保存的选择；系统是浅色也不影响
      unmount()
      document.documentElement.removeAttribute('data-theme')
      renderAt('/')
      // 首页大图里还有一个 header，直接找按钮（移动端菜单没展开时只有一个）
      expect(await screen.findByRole('button', { name: /^主题：/ })).toHaveAccessibleName(
        '主题：深色，点击切换为跟随系统',
      )
      expect(document.documentElement.dataset.theme).toBe('dark')
    } finally {
      system.restore()
      localStorage.removeItem('zacblog_lang')
    }
  })
})
