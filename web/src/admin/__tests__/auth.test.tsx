import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { THEME_STORAGE_KEY } from '../../shared/theme'
import { clearToken, getToken, setToken } from '../../shared/token'
import { blockLocalStorage, mockSystemTheme } from '../../test/systemTheme'
import { adminTranslations } from '../i18n'
import { MENU } from '../menu'
import { NARROW_QUERY } from '../useNarrow'
import { mockApi, renderAt, route, type Call } from './helpers'
import { FIRST_RENDER_TIMEOUT, PRELOAD_TIMEOUT, preloadAdminRoutes } from '../../test/preloadAdmin'

beforeAll(preloadAdminRoutes, PRELOAD_TIMEOUT)

const CAPTCHA = { captchaId: 'c1', image: 'data:image/png;base64,AAAA' }
const DASHBOARD = {
  articleCount: 3,
  essayCount: 1,
  draftCount: 0,
  commentCount: 5,
  messageCount: 2,
  totalViews: 99,
  last7Days: [{ date: '2026-10-21', articles: 1, comments: 2, messages: 0 }],
  articlesByCategory: [],
  articlesByTag: [],
}
const ME = { username: 'admin', nickname: 'Zac', avatarUrl: null }

/** 每次请求换一个 captchaId，方便看出验证码换过了 */
function captchaReplies() {
  let n = 0
  return () => ({ data: { captchaId: `c${++n}`, image: `data:image/png;base64,AA${n}` } })
}

const loginButton = () => screen.getByRole('button', { name: '登录' })
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement

function fillLogin(code = '7', password = 'test-only-password') {
  fireEvent.change(field('账号'), { target: { value: 'admin' } })
  fireEvent.change(field('密码'), { target: { value: password } })
  fireEvent.change(field('验证码'), { target: { value: code } })
  fireEvent.click(loginButton())
}

/** 已登录时后台各页面的接口都返回空数据 */
function mockLoggedIn() {
  return mockApi((c) => {
    const r = route(c)
    if (r === 'GET /api/admin/me') return { data: ME }
    if (r === 'GET /api/admin/dashboard') return { data: DASHBOARD }
    if (r === 'GET /api/admin/categories' || r === 'GET /api/admin/tags') return { data: [] }
    if (r.startsWith('GET /api/admin/')) return { data: { rows: [], total: 0 } }
  })
}

/** 窄屏（≤768px）：只有侧栏抽屉用到的那个媒体查询匹配 */
function mockNarrow() {
  const original = window.matchMedia
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query === NARROW_QUERY,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })
  return () => Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: original })
}

function setBrowserLanguage(language: string) {
  Object.defineProperty(window.navigator, 'language', { value: language, configurable: true })
}

// 登录页跟随前台的中 / EN（zacblog_lang，没存过按浏览器语言）。jsdom 默认 en-US，
// 原有的中文用例统一用中文浏览器；英文用例自己存 en 或改浏览器语言
beforeEach(() => setBrowserLanguage('zh-CN'))

afterEach(() => {
  vi.unstubAllGlobals()
  clearToken()
  localStorage.clear()
  // 去掉实例上的覆盖，回到 jsdom 原型上的 en-US
  delete (window.navigator as { language?: string }).language
})

describe('route guard', () => {
  it('redirects to the login page with redirect when there is no token', async () => {
    mockApi((c) => (route(c) === 'GET /api/auth/captcha' ? { data: CAPTCHA } : undefined))
    const router = renderAt('/admin/articles')
    expect(await screen.findByRole('heading', { name: '登录后台' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/login')
    expect(router.state.location.search).toBe(`?redirect=${encodeURIComponent('/admin/articles')}`)
  })

  it(
    'renders the layout with only the allowed menu when logged in',
    async () => {
      setToken('test-only-token')
      mockLoggedIn()
      renderAt('/admin')
      expect(await screen.findByRole('link', { name: 'Zac Blog 后台首页' })).toBeInTheDocument()
      const menu = screen.getByRole('menu')
      const labels = Array.from(menu.querySelectorAll('[role="menuitem"]')).map((el) => el.textContent?.trim())
      expect(labels).toEqual(['首页', '文章', '分类', '标签', '评论', '留言', '读者管理', '通知公告', '文件'])
      for (const banned of ['代码生成', '表单构建', '定时任务', '部门', '岗位', '字典', '菜单管理', '角色', '监控']) {
        expect(screen.queryByText(banned)).not.toBeInTheDocument()
      }
      expect(await screen.findByText('Zac')).toBeInTheDocument()
      expect(await screen.findByText('阅读量')).toBeInTheDocument()
      // 首页保留原来的 6 个指标和两张统计
      for (const label of ['文章', '随笔', '草稿', '评论', '留言']) {
        expect(within(document.querySelector('.admin-stats') as HTMLElement).getByText(label)).toBeInTheDocument()
      }
      expect(screen.getByRole('heading', { name: '分类文章数' })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: '标签文章数' })).toBeInTheDocument()
    },
    FIRST_RENDER_TIMEOUT,
  )

  it('sends the user back to login when the server answers 401', async () => {
    setToken('expired-test-token')
    mockApi((c) => {
      if (route(c) === 'GET /api/auth/captcha') return { data: CAPTCHA }
      if (c.url.startsWith('/api/admin/')) return { status: 401, msg: '未登录' }
    })
    const router = renderAt('/admin/files')
    expect(await screen.findByRole('heading', { name: '登录后台' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
    expect(router.state.location.pathname).toBe('/admin/login')
  })
})

describe('login', () => {
  it('shows the login page in Chinese with a way back to the blog', async () => {
    mockApi((c) => (route(c) === 'GET /api/auth/captcha' ? { data: CAPTCHA } : undefined))
    renderAt('/admin/login')
    expect(await screen.findByRole('heading', { name: '登录后台' })).toBeInTheDocument()
    expect(screen.getByText('只有博主能登录。读者不需要账号。')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '回到博客' })).toHaveAttribute('href', '/')
    expect(screen.getByText('记住我')).toBeInTheDocument()
    expect(screen.getByText('看不清？点图换一张')).toBeInTheDocument()
    expect(loginButton()).toBeInTheDocument()
    expect(screen.queryByText('Zac Admin System')).not.toBeInTheDocument()
    expect(screen.queryByText(/Remember Me|Login/)).not.toBeInTheDocument()
  })

  it('logs in, stores the token and goes to the redirect target with its query', async () => {
    const target = '/admin/comments?reader=a%40example.com'
    const calls = mockApi((c) => {
      switch (route(c)) {
        case 'GET /api/auth/captcha':
          return { data: CAPTCHA }
        case 'POST /api/auth/login':
          return { data: { token: 'test-only-jwt', expiresAt: '2026-10-28T00:00:00+08:00' } }
        case 'GET /api/admin/me':
          return { data: ME }
        case 'GET /api/admin/comments':
          return { data: { rows: [], total: 0 } }
      }
    })
    const router = renderAt(`/admin/login?redirect=${encodeURIComponent(target)}`)
    await screen.findByAltText('验证码')
    fillLogin()

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/comments'))
    expect(router.state.location.search).toBe('?reader=a%40example.com')
    expect(getToken()).toBe('test-only-jwt')
    expect(calls.find((c) => route(c) === 'POST /api/auth/login')?.body).toEqual({
      username: 'admin',
      password: 'test-only-password',
      captchaId: 'c1',
      captchaCode: '7',
    })
  })

  it.each(['https://evil.example/admin', '//evil.example', '/admin/../posts/1'])(
    'never follows the outside or escaping redirect %s',
    async (target) => {
      mockApi((c) => {
        if (route(c) === 'GET /api/auth/captcha') return { data: CAPTCHA }
        if (route(c) === 'POST /api/auth/login') return { data: { token: 'test-only-jwt', expiresAt: '' } }
        if (route(c) === 'GET /api/admin/me') return { data: ME }
        if (route(c) === 'GET /api/admin/dashboard') return { data: DASHBOARD }
      })
      const router = renderAt(`/admin/login?redirect=${encodeURIComponent(target)}`)
      await screen.findByAltText('验证码')
      fillLogin()
      await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
    },
  )

  it('validates required fields before calling the server', async () => {
    const calls = mockApi((c) => (route(c) === 'GET /api/auth/captcha' ? { data: CAPTCHA } : undefined))
    renderAt('/admin/login')
    await screen.findByAltText('验证码')
    fireEvent.click(loginButton())
    expect(await screen.findByText('请输入您的账号')).toBeInTheDocument()
    expect(await screen.findByText('请输入您的密码')).toBeInTheDocument()
    expect(await screen.findByText('请输入验证码')).toBeInTheDocument()
    expect(calls.some((c) => route(c) === 'POST /api/auth/login')).toBe(false)
  })

  it('shows the retry hint on 429 and fetches a new captcha', async () => {
    const calls = mockApi((c) => {
      if (route(c) === 'GET /api/auth/captcha') return { data: CAPTCHA }
      if (route(c) === 'POST /api/auth/login')
        return { status: 429, msg: '操作太频繁', headers: { 'Retry-After': '42' } }
    })
    renderAt('/admin/login')
    await screen.findByAltText('验证码')
    fillLogin()
    expect(await screen.findByText('操作太频繁，请 42 秒后再试')).toBeInTheDocument()
    expect(getToken()).toBeNull()
    await waitFor(() => expect(calls.filter((c) => route(c) === 'GET /api/auth/captcha')).toHaveLength(2))
  })

  it.each([
    ['wrong password', 401, '用户名或密码错误'],
    ['wrong captcha', 400, '验证码错误或已过期'],
  ])('on a %s shows the error, loads a new captcha and clears password and captcha', async (_, status, msg) => {
    const nextCaptcha = captchaReplies()
    const calls = mockApi((c) => {
      if (route(c) === 'GET /api/auth/captcha') return nextCaptcha()
      if (route(c) === 'POST /api/auth/login') return { status, msg }
    })
    const router = renderAt('/admin/login')
    await waitFor(() => expect(screen.getByAltText('验证码')).toHaveAttribute('src', 'data:image/png;base64,AA1'))
    fillLogin('3')

    expect(await screen.findByText(msg)).toBeInTheDocument()
    expect(await screen.findByText(/验证码已换一张/)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(`${msg}。验证码已换一张。`)
    expect(screen.getByAltText('验证码')).toHaveAttribute('src', 'data:image/png;base64,AA2')
    expect(calls.filter((c) => route(c) === 'GET /api/auth/captcha')).toHaveLength(2)
    expect(field('密码').value).toBe('')
    expect(field('验证码').value).toBe('')
    expect(field('账号').value).toBe('admin')
    expect(router.state.location.pathname).toBe('/admin/login')
    expect(getToken()).toBeNull()

    // 第二次提交用的是新验证码
    fillLogin('8')
    await waitFor(() => expect(calls.filter((c) => route(c) === 'POST /api/auth/login')).toHaveLength(2))
    expect(calls.filter((c) => route(c) === 'POST /api/auth/login')[1].body).toMatchObject({
      captchaId: 'c2',
      captchaCode: '8',
    })
  })

  it('loads a new captcha when the image is clicked', async () => {
    const nextCaptcha = captchaReplies()
    const calls = mockApi((c) => (route(c) === 'GET /api/auth/captcha' ? nextCaptcha() : undefined))
    renderAt('/admin/login')
    await screen.findByAltText('验证码')
    fireEvent.change(field('验证码'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: '换一张验证码' }))
    await waitFor(() => expect(screen.getByAltText('验证码')).toHaveAttribute('src', 'data:image/png;base64,AA2'))
    expect(calls.filter((c) => route(c) === 'GET /api/auth/captcha')).toHaveLength(2)
    expect(field('验证码').value).toBe('')
  })

  it('remembers the username when “记住我” is checked and forgets it when unchecked', async () => {
    mockApi((c) => {
      if (route(c) === 'GET /api/auth/captcha') return { data: CAPTCHA }
      if (route(c) === 'POST /api/auth/login') return { data: { token: 'test-only-jwt', expiresAt: '' } }
      if (route(c) === 'GET /api/admin/me') return { data: ME }
      if (route(c) === 'GET /api/admin/dashboard') return { data: DASHBOARD }
    })
    const first = renderAt('/admin/login')
    await screen.findByAltText('验证码')
    fireEvent.click(screen.getByRole('checkbox', { name: '记住我' }))
    fillLogin()
    await waitFor(() => expect(first.state.location.pathname).toBe('/admin'))
    expect(localStorage.getItem('zacblog_admin_username')).toBe('admin')

    // 退出后再来：账号已经填好，“记住我”是勾上的；这次取消勾选
    clearToken()
    await act(() => first.navigate('/admin/login'))
    await screen.findByAltText('验证码')
    expect(field('账号').value).toBe('admin')
    const remember = screen.getByRole('checkbox', { name: '记住我' })
    expect(remember).toBeChecked()
    fireEvent.click(remember)
    fireEvent.change(field('密码'), { target: { value: 'test-only-password' } })
    fireEvent.change(field('验证码'), { target: { value: '7' } })
    fireEvent.click(loginButton())
    await waitFor(() => expect(first.state.location.pathname).toBe('/admin'))
    expect(localStorage.getItem('zacblog_admin_username')).toBeNull()
  })
})

const CJK = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/

/** 登录页上所有看得见、读屏会读的文字：文本、placeholder、aria-label、title、alt；中 / EN 按钮本身除外 */
function loginPageTexts() {
  const page = document.querySelector('.admin-login') as HTMLElement
  const texts: string[] = []
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement?.closest('.lang-toggle') && node.textContent?.trim()) texts.push(node.textContent.trim())
  }
  for (const el of Array.from(page.querySelectorAll('*'))) {
    for (const attr of ['placeholder', 'aria-label', 'title', 'alt']) {
      const value = el.getAttribute(attr)
      if (value) texts.push(value)
    }
  }
  return texts
}

const mockCaptchaOnly = () => mockApi((c) => (route(c) === 'GET /api/auth/captcha' ? { data: CAPTCHA } : undefined))

describe('login page language', () => {
  const year = new Date().getFullYear()

  it('shows everything in English when English was chosen on the public site', async () => {
    localStorage.setItem('zacblog_lang', 'en')
    mockCaptchaOnly()
    renderAt('/admin/login')
    expect(await screen.findByRole('heading', { name: 'Sign in to admin' })).toBeInTheDocument()
    await screen.findByAltText('Captcha')
    expect(screen.getByText("Only the blog owner can sign in. Readers don't need an account.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to blog' })).toHaveAttribute('href', '/')
    expect(document.querySelector('.admin-login-head .brand small')).toHaveTextContent(/^Admin$/)
    expect(screen.getByPlaceholderText('Username')).toHaveAccessibleName('Username')
    expect(screen.getByPlaceholderText('Password')).toHaveAccessibleName('Password')
    expect(screen.getByPlaceholderText('Captcha')).toHaveAccessibleName('Captcha')
    expect(screen.getByText("Can't read it? Click the image for a new one")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Get a new captcha' })).toHaveAttribute(
      'title',
      "Can't read it? Click the image for a new one",
    )
    expect(screen.getByRole('checkbox', { name: 'Remember me' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Theme: / })).toHaveAccessibleName(
      'Theme: System, click to switch to Light',
    )
    expect(screen.getByText(`Copyright © 2023-${year} Zac. Essays, notes, and code.`)).toBeInTheDocument()
    // 中 / EN 按钮和主题按钮在右上角并排，都是圆形玻璃按钮
    const toggle = screen.getByRole('button', { name: 'Switch to Chinese' })
    expect(toggle).toHaveTextContent('中')
    expect(toggle).toHaveClass('lang-toggle', 'admin-glass-pill', 'round')
    expect(toggle.parentElement).toBe(screen.getByRole('button', { name: /^Theme: / }).parentElement)
    expect(document.documentElement).toHaveAttribute('lang', 'en')
    expect(loginPageTexts().filter((text) => CJK.test(text))).toEqual([])
  })

  it('shows the page in Chinese exactly as before when Chinese was chosen', async () => {
    setBrowserLanguage('en-US')
    localStorage.setItem('zacblog_lang', 'zh')
    mockCaptchaOnly()
    renderAt('/admin/login')
    expect(await screen.findByRole('heading', { name: '登录后台' })).toBeInTheDocument()
    await screen.findByAltText('验证码')
    expect(document.querySelector('.admin-login-head .brand small')).toHaveTextContent(/^后台$/)
    expect(screen.getByRole('link', { name: '回到博客' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('账号')).toHaveAccessibleName('账号')
    expect(screen.getByPlaceholderText('密码')).toHaveAccessibleName('密码')
    expect(screen.getByPlaceholderText('验证码')).toHaveAccessibleName('验证码')
    expect(screen.getByRole('button', { name: '换一张验证码' })).toHaveAttribute('title', '看不清？点图换一张')
    expect(screen.getByRole('button', { name: /^主题：/ })).toHaveAccessibleName('主题：跟随系统，点击切换为浅色')
    expect(screen.getByRole('button', { name: '切换到英文' })).toHaveTextContent('EN')
    expect(screen.getByText(`Copyright © 2023-${year} Zac。随笔、笔记与代码。`)).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('lang', 'zh-CN')
  })

  it.each([
    ['zh-CN', '登录后台', 'zh-CN'],
    ['zh-TW', '登录后台', 'zh-CN'],
    ['en-US', 'Sign in to admin', 'en'],
    ['fr-FR', 'Sign in to admin', 'en'],
  ])('with nothing saved follows the browser language %s like the public site', async (browser, heading, lang) => {
    setBrowserLanguage(browser)
    mockCaptchaOnly()
    renderAt('/admin/login')
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('lang', lang)
    expect(localStorage.getItem('zacblog_lang')).toBeNull()
  })

  it('switches language in place, keeping what was typed, and saves the choice', async () => {
    localStorage.setItem('zacblog_lang', 'en')
    const calls = mockCaptchaOnly()
    const router = renderAt('/admin/login?redirect=%2Fadmin%2Ffiles')
    await screen.findByAltText('Captcha')
    fireEvent.change(field('Username'), { target: { value: 'admin' } })
    fireEvent.change(field('Password'), { target: { value: 'test-only-password' } })
    fireEvent.change(field('Captcha'), { target: { value: '7' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remember me' }))
    const heading = screen.getByRole('heading', { name: 'Sign in to admin' })

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }))
    expect(heading).toHaveTextContent('登录后台') // 同一个元素：没有重新挂载
    expect(field('账号').value).toBe('admin')
    expect(field('密码').value).toBe('test-only-password')
    expect(field('验证码').value).toBe('7')
    expect(screen.getByRole('checkbox', { name: '记住我' })).toBeChecked()
    expect(screen.getByAltText('验证码')).toHaveAttribute('src', CAPTCHA.image)
    expect(calls.filter((c) => route(c) === 'GET /api/auth/captcha')).toHaveLength(1)
    expect(localStorage.getItem('zacblog_lang')).toBe('zh')
    expect(document.documentElement).toHaveAttribute('lang', 'zh-CN')
    expect(router.state.location.pathname + router.state.location.search).toBe('/admin/login?redirect=%2Fadmin%2Ffiles')

    fireEvent.click(screen.getByRole('button', { name: '切换到英文' }))
    expect(heading).toHaveTextContent('Sign in to admin')
    expect(field('Username').value).toBe('admin')
    expect(localStorage.getItem('zacblog_lang')).toBe('en')
    expect(document.documentElement).toHaveAttribute('lang', 'en')
  })

  it(
    'shares the choice with the public site both ways',
    async () => {
      setBrowserLanguage('en-US')
      mockCaptchaOnly()
      const router = renderAt('/about')
      const nav = async () => within((await waitFor(() => document.querySelector('.site-nav'))) as HTMLElement)
      // 前台选中文，再从导航栏的登录链接进入登录页
      fireEvent.click((await nav()).getByRole('button', { name: 'Switch to Chinese' }))
      fireEvent.click((await nav()).getByRole('link', { name: '登录' }))
      expect(await screen.findByRole('heading', { name: '登录后台' })).toBeInTheDocument()
      expect(document.documentElement).toHaveAttribute('lang', 'zh-CN')

      // 登录页切回英文，回到前台也是英文
      fireEvent.click(screen.getByRole('button', { name: '切换到英文' }))
      fireEvent.click(screen.getByRole('link', { name: 'Back to blog' }))
      await waitFor(() => expect(router.state.location.pathname).toBe('/'))
      expect(await (await nav()).findByRole('link', { name: 'Login' })).toBeInTheDocument()
      expect(document.documentElement).toHaveAttribute('lang', 'en')
    },
    FIRST_RENDER_TIMEOUT,
  )

  it('shows the empty-field messages in the current language and updates them on switch', async () => {
    localStorage.setItem('zacblog_lang', 'en')
    const calls = mockCaptchaOnly()
    renderAt('/admin/login')
    await screen.findByAltText('Captcha')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Please enter your username')).toBeInTheDocument()
    expect(await screen.findByText('Please enter your password')).toBeInTheDocument()
    expect(await screen.findByText('Please enter the captcha')).toBeInTheDocument()
    expect(calls.some((c) => route(c) === 'POST /api/auth/login')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }))
    expect(await screen.findByText('请输入您的账号')).toBeInTheDocument()
    expect(await screen.findByText('请输入您的密码')).toBeInTheDocument()
    expect(await screen.findByText('请输入验证码')).toBeInTheDocument()
  })

  it.each([
    ['wrong password', { status: 401, msg: '用户名或密码错误' }, 'Wrong username or password.'],
    ['wrong or expired captcha', { status: 400, msg: '验证码错误或已过期' }, 'Wrong or expired captcha.'],
    [
      'rate limit',
      { status: 429, msg: '请求太频繁，请稍后再试', headers: { 'Retry-After': '42' } },
      'Too many attempts. Please try again in 42 seconds.',
    ],
    ['network failure', 'network', 'Network error. Please try again later.'],
  ] as const)('in English shows a %s in English with the captcha note', async (_, reply, text) => {
    localStorage.setItem('zacblog_lang', 'en')
    const nextCaptcha = captchaReplies()
    mockApi((c) => {
      if (route(c) === 'GET /api/auth/captcha') return nextCaptcha()
      if (route(c) === 'POST /api/auth/login') {
        if (reply === 'network') throw new TypeError('Failed to fetch')
        return { ...reply }
      }
    })
    renderAt('/admin/login')
    await screen.findByAltText('Captcha')
    fireEvent.change(field('Username'), { target: { value: 'admin' } })
    fireEvent.change(field('Password'), { target: { value: 'test-only-password' } })
    fireEvent.change(field('Captcha'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(`${text} A new captcha has been loaded.`))
    expect(screen.getByRole('alert').textContent).not.toMatch(CJK)
    await waitFor(() => expect(screen.getByAltText('Captcha')).toHaveAttribute('src', 'data:image/png;base64,AA2'))
    expect(field('Password').value).toBe('')
  })

  it('translates an error already on screen when the language is switched', async () => {
    localStorage.setItem('zacblog_lang', 'en')
    const nextCaptcha = captchaReplies()
    mockApi((c) => {
      if (route(c) === 'GET /api/auth/captcha') return nextCaptcha()
      if (route(c) === 'POST /api/auth/login') return { status: 401, msg: '用户名或密码错误' }
    })
    renderAt('/admin/login')
    await screen.findByAltText('Captcha')
    fireEvent.change(field('Username'), { target: { value: 'admin' } })
    fireEvent.change(field('Password'), { target: { value: 'test-only-password' } })
    fireEvent.change(field('Captcha'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Wrong username or password. A new captcha has been loaded.'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }))
    expect(screen.getByRole('alert')).toHaveTextContent('用户名或密码错误。验证码已换一张。')
  })

  it('does not claim a new captcha when loading it failed', async () => {
    localStorage.setItem('zacblog_lang', 'en')
    let captchas = 0
    mockApi((c) => {
      if (route(c) === 'GET /api/auth/captcha') {
        if (++captchas > 1) throw new TypeError('Failed to fetch')
        return { data: CAPTCHA }
      }
      if (route(c) === 'POST /api/auth/login') return { status: 401, msg: '用户名或密码错误' }
    })
    renderAt('/admin/login')
    await screen.findByAltText('Captcha')
    fireEvent.change(field('Username'), { target: { value: 'admin' } })
    fireEvent.change(field('Password'), { target: { value: 'test-only-password' } })
    fireEvent.change(field('Captcha'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Network error. Please try again later.'))
    expect(screen.getByRole('alert')).not.toHaveTextContent('A new captcha')
    expect(screen.queryByAltText('Captcha')).not.toBeInTheDocument()
  })

  it(
    'after an English sign-in the admin continues in English',
    async () => {
      localStorage.setItem('zacblog_lang', 'en')
      let finishLogin: () => void = () => {}
      mockApi((c) => {
        const r = route(c)
        if (r === 'GET /api/auth/captcha') return { data: CAPTCHA }
        if (r === 'POST /api/auth/login')
          return new Promise((resolve) => {
            finishLogin = () => resolve({ data: { token: 'test-only-jwt', expiresAt: '' } })
          })
        if (r === 'GET /api/admin/me') return { data: ME }
        if (r === 'GET /api/admin/dashboard') return { data: DASHBOARD }
      })
      const router = renderAt('/admin/login')
      await screen.findByAltText('Captcha')
      fireEvent.change(field('Username'), { target: { value: 'admin' } })
      fireEvent.change(field('Password'), { target: { value: 'test-only-password' } })
      fireEvent.change(field('Captcha'), { target: { value: '7' } })
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
      expect(await screen.findByRole('button', { name: /Signing in…/ })).toBeInTheDocument()
      act(() => finishLogin())

      await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
      // ZB-16：后台和登录页用同一个语言选择，登录后仍是英文
      expect(await screen.findByRole('link', { name: 'Zac Blog admin home' })).toBeInTheDocument()
      const labels = Array.from(screen.getByRole('menu').querySelectorAll('[role="menuitem"]')).map((el) =>
        el.textContent?.trim(),
      )
      expect(labels).toEqual([
        'Dashboard',
        'Articles',
        'Categories',
        'Tags',
        'Comments',
        'Messages',
        'Readers',
        'Notices',
        'Files',
      ])
      expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Switch to Chinese' })).toHaveTextContent(
        '中',
      )
      expect(document.documentElement).toHaveAttribute('lang', 'en')
      expect(localStorage.getItem('zacblog_lang')).toBe('en')
    },
    FIRST_RENDER_TIMEOUT,
  )
})

describe('layout', () => {
  beforeEach(() => setToken('test-only-token'))

  it.each(MENU.map((m) => [adminTranslations.zh.pages[m.page].title, m.path]))(
    'menu entry %s opens its page',
    async (title, path) => {
      mockLoggedIn()
      const router = renderAt(path === '/admin' ? '/admin/profile' : '/admin')
      const menu = await screen.findByRole('menu')
      fireEvent.click(within(menu).getByRole('link', { name: title }))
      await waitFor(() => expect(router.state.location.pathname).toBe(path))
      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument()
      expect(menu.querySelector('.ant-menu-item-selected')).toHaveTextContent(title)
      // router.state 先于 React 提交变化（路由更新在 startTransition 里），所以等标签页真正出现
      const tabs = screen.getByRole('navigation', { name: '标签页' })
      await waitFor(() =>
        expect(within(tabs).getByRole('link', { name: new RegExp(title) })).toHaveAttribute('aria-current', 'page'),
      )
    },
    FIRST_RENDER_TIMEOUT,
  )

  it('keeps the breadcrumb and the tag bar: close, close others, close all', async () => {
    mockLoggedIn()
    const router = renderAt('/admin/files')
    const tabs = await screen.findByRole('navigation', { name: '标签页' })
    expect(within(screen.getByRole('banner')).getByText('文件')).toBeInTheDocument()
    await act(() => router.navigate('/admin/tags'))
    await act(() => router.navigate('/admin/articles/new'))
    // 新建文章的面包屑带上“文章”这一级
    const crumbs = within(screen.getByRole('banner'))
    expect(crumbs.getByRole('link', { name: '文章' })).toHaveAttribute('href', '/admin/articles')
    expect(crumbs.getByText('新建文章')).toBeInTheDocument()
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['首页', '文件', '标签', '新建文章'])

    // 关闭当前标签页：回到左边那个
    fireEvent.click(within(tabs).getByLabelText('关闭 新建文章'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tags'))
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['首页', '文件', '标签'])

    // 右键：关闭其他（首页保留）
    fireEvent.contextMenu(within(tabs).getByRole('link', { name: /文件/ }))
    fireEvent.click(await screen.findByRole('menuitem', { name: '关闭其他' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/files'))
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['首页', '文件'])

    // 右键：关闭所有
    fireEvent.contextMenu(within(tabs).getByRole('link', { name: /文件/ }))
    const closeAll = await screen.findAllByRole('menuitem', { name: '关闭所有' })
    fireEvent.click(closeAll[closeAll.length - 1])
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['首页'])
  })

  it('collapses the sidebar to icons and remembers it', async () => {
    mockLoggedIn()
    renderAt('/admin')
    await screen.findByRole('menu')
    fireEvent.click(screen.getByRole('button', { name: '收起菜单' }))
    expect(document.querySelector('.app-wrapper')).toHaveClass('hideSidebar')
    expect(document.querySelector('.ant-menu-inline-collapsed')).not.toBeNull()
    expect(localStorage.getItem('zacblog_sidebar')).toBe('closed')
    expect(screen.getByRole('button', { name: '展开菜单' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens collapsed when it was collapsed last time', async () => {
    localStorage.setItem('zacblog_sidebar', 'closed')
    mockLoggedIn()
    renderAt('/admin')
    await screen.findByRole('menu')
    expect(document.querySelector('.app-wrapper')).toHaveClass('hideSidebar')
    fireEvent.click(screen.getByRole('button', { name: '展开菜单' }))
    expect(document.querySelector('.app-wrapper')).not.toHaveClass('hideSidebar')
    expect(localStorage.getItem('zacblog_sidebar')).toBe('opened')
  })

  it('opens the profile, the blog and logout from the user menu', async () => {
    mockLoggedIn()
    const router = renderAt('/admin')
    fireEvent.click(await screen.findByRole('button', { name: '用户菜单' }))
    await waitFor(() => expect(document.querySelector('.ant-dropdown-menu')).not.toBeNull())
    const userMenu = document.querySelector('.ant-dropdown-menu') as HTMLElement
    expect(within(userMenu).getByRole('link', { name: '查看博客' })).toHaveAttribute('href', '/')
    fireEvent.click(within(userMenu).getByRole('link', { name: '个人中心' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/profile'))
    expect(await screen.findByRole('heading', { level: 1, name: '个人中心' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '用户菜单' }))
    fireEvent.click(await screen.findByText('退出登录'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/login'))
    expect(getToken()).toBeNull()
  })
})

describe('admin language (ZB-16)', () => {
  beforeEach(() => setToken('test-only-token'))

  it(
    'switches the whole admin in place and carries the choice to the login page and the public site',
    async () => {
      mockApi((c) => {
        const r = route(c)
        if (r === 'GET /api/auth/captcha') return { data: CAPTCHA }
        if (r === 'GET /api/admin/me') return { data: ME }
        if (r === 'GET /api/admin/dashboard') return { data: DASHBOARD }
        if (r.startsWith('GET /api/admin/')) return { data: { rows: [], total: 0 } }
      })
      const router = renderAt('/admin')
      expect(await screen.findByText('阅读量')).toBeInTheDocument()
      expect(document.documentElement).toHaveAttribute('lang', 'zh-CN')
      expect(document.title).toBe('首页 · ZacBlog 后台')
      const toggle = within(screen.getByRole('banner')).getByRole('button', { name: '切换到英文' })
      expect(toggle).toHaveClass('lang-toggle', 'admin-icon-btn')
      expect(toggle).toHaveTextContent('EN')

      fireEvent.click(toggle)
      expect(toggle).toHaveTextContent('中')
      expect(toggle).toHaveAccessibleName('Switch to Chinese')
      expect(screen.getByText('Views')).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Articles by category' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Zac Blog admin home' })).toBeInTheDocument()
      expect(within(screen.getByRole('banner')).getByRole('button', { name: /^Theme: / })).toBeInTheDocument()
      expect(localStorage.getItem('zacblog_lang')).toBe('en')
      expect(document.documentElement).toHaveAttribute('lang', 'en')
      expect(document.title).toBe('Dashboard · ZacBlog Admin')

      // 退出登录：登录页沿用英文
      fireEvent.click(screen.getByRole('button', { name: 'User menu' }))
      fireEvent.click(await screen.findByText('Sign out'))
      expect(await screen.findByRole('heading', { name: 'Sign in to admin' })).toBeInTheDocument()
      expect(document.documentElement).toHaveAttribute('lang', 'en')

      // 回到前台也是英文；离开后台后浏览器标题还原
      fireEvent.click(screen.getByRole('link', { name: 'Back to blog' }))
      await waitFor(() => expect(router.state.location.pathname).toBe('/'))
      const nav = (await waitFor(() => document.querySelector('.site-nav'))) as HTMLElement
      expect(await within(nav).findByRole('link', { name: 'Login' })).toBeInTheDocument()
      expect(document.documentElement).toHaveAttribute('lang', 'en')
      expect(document.title).not.toContain('Admin')
    },
    FIRST_RENDER_TIMEOUT,
  )

  it('opens the admin directly in English when English was chosen on the public site', async () => {
    localStorage.setItem('zacblog_lang', 'en')
    mockLoggedIn()
    renderAt('/admin/files')
    expect(await screen.findByRole('heading', { level: 1, name: 'Files' })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('lang', 'en')
    expect(screen.getByRole('navigation', { name: 'Tabs' })).toHaveTextContent('Dashboard')
  })
})

describe('narrow window', () => {
  let restore: () => void
  beforeEach(() => {
    setToken('test-only-token')
    restore = mockNarrow()
  })
  afterEach(() => restore())

  it('turns the sidebar into a drawer that closes on Esc, on the scrim and after choosing a page', async () => {
    mockLoggedIn()
    const router = renderAt('/admin')
    await screen.findByRole('menu', { hidden: true })
    const wrapper = document.querySelector('.app-wrapper') as HTMLElement
    const sidebar = document.getElementById('admin-sidebar') as HTMLElement
    // 折叠记忆不影响抽屉：窄屏下菜单总是完整的
    expect(wrapper).not.toHaveClass('hideSidebar')
    expect(sidebar).toHaveAttribute('aria-hidden', 'true')

    const open = () => fireEvent.click(screen.getByRole('button', { name: '打开菜单' }))
    open()
    expect(wrapper).toHaveClass('drawer-open')
    expect(sidebar).not.toHaveAttribute('aria-hidden')
    expect(screen.getByRole('button', { name: '关闭菜单' })).toHaveAttribute('aria-expanded', 'true')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(wrapper).not.toHaveClass('drawer-open')

    open()
    fireEvent.click(document.querySelector('.sidebar-scrim') as HTMLElement)
    expect(wrapper).not.toHaveClass('drawer-open')

    open()
    fireEvent.click(within(screen.getByRole('menu')).getByRole('link', { name: '文章' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/articles'))
    // 抽屉随新地址一起关；router.state 比 React 提交早一步，等页面真正换过去
    await waitFor(() => expect(wrapper).not.toHaveClass('drawer-open'))
    expect(localStorage.getItem('zacblog_sidebar')).toBeNull()
  })
})

describe('narrow window toggles (ZB-16)', () => {
  let restore: () => void
  beforeEach(() => {
    setToken('test-only-token')
    restore = mockNarrow()
  })
  afterEach(() => restore())

  it('keeps 中 / EN and the theme toggle in the top bar and switches the drawer menu', async () => {
    mockLoggedIn()
    renderAt('/admin')
    await screen.findByRole('menu', { hidden: true })
    const banner = within(screen.getByRole('banner'))
    expect(banner.getByRole('button', { name: /^主题：/ })).toBeInTheDocument()
    fireEvent.click(banner.getByRole('button', { name: '切换到英文' }))

    fireEvent.click(banner.getByRole('button', { name: 'Open menu' }))
    expect(document.querySelector('.app-wrapper')).toHaveClass('drawer-open')
    const labels = Array.from(screen.getByRole('menu').querySelectorAll('[role="menuitem"]')).map((el) =>
      el.textContent?.trim(),
    )
    expect(labels[0]).toBe('Dashboard')
    expect(
      within(screen.getByRole('complementary', { name: 'Sidebar' })).getByRole('link', { name: 'View blog' }),
    ).toHaveAttribute('href', '/')
    // 抽屉开着也能切回中文，抽屉不关
    fireEvent.click(banner.getByRole('button', { name: 'Switch to Chinese' }))
    expect(document.querySelector('.app-wrapper')).toHaveClass('drawer-open')
    expect(banner.getByRole('button', { name: '关闭菜单' })).toBeInTheDocument()
    expect(within(screen.getByRole('menu')).getByRole('link', { name: '首页' })).toBeInTheDocument()
  })
})

describe('theme', () => {
  let system: ReturnType<typeof mockSystemTheme>
  afterEach(() => system.restore())

  it('opens the login page in the dark when the OS is dark and nothing is saved', async () => {
    system = mockSystemTheme('dark')
    mockApi((c) => (route(c) === 'GET /api/auth/captcha' ? { data: CAPTCHA } : undefined))
    renderAt('/admin/login')
    expect(await screen.findByRole('heading', { name: '登录后台' })).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByRole('button', { name: /^主题：/ })).toHaveAccessibleName('主题：跟随系统，点击切换为浅色')
    // antd 的 darkAlgorithm 生效：深色的容器底色 #141414 出现在 antd 注入的样式里
    await waitFor(() =>
      expect(Array.from(document.querySelectorAll('style')).some((el) => el.textContent?.includes('#141414'))).toBe(
        true,
      ),
    )
  })

  it('switches the theme from the toggle in the top bar, next to 中 / EN', async () => {
    system = mockSystemTheme('light')
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    setToken('test-only-token')
    mockLoggedIn()
    renderAt('/admin')
    const sidebar = await screen.findByRole('complementary', { name: '侧栏' })
    // ZB-16：主题按钮从侧栏底部移到顶栏，和中 / EN 并排；侧栏底部只剩“查看博客”
    const banner = screen.getByRole('banner')
    const toggle = within(banner).getByRole('button', { name: /^主题：/ })
    expect(toggle).toHaveAccessibleName('主题：浅色，点击切换为深色')
    expect(toggle.previousElementSibling).toBe(within(banner).getByRole('button', { name: '切换到英文' }))
    expect(within(sidebar).queryByRole('button', { name: /^主题：/ })).not.toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('light')

    fireEvent.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(within(sidebar).getByRole('link', { name: '查看博客' })).toHaveAttribute('href', '/')
    expect(within(banner).getByRole('button', { name: '用户菜单' })).toBeInTheDocument()
  })

  it('still shows the login page for anonymous visitors when localStorage is blocked', async () => {
    system = mockSystemTheme('dark')
    const calls: Call[] = mockApi((c) => {
      if (route(c) === 'GET /api/auth/captcha') return { data: CAPTCHA }
      if (route(c) === 'POST /api/auth/login') return { status: 401, msg: '用户名或密码错误' }
    })
    const restore = blockLocalStorage()
    try {
      const router = renderAt('/admin/articles')
      expect(await screen.findByRole('heading', { name: '登录后台' })).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/admin/login')
      expect(document.documentElement.dataset.theme).toBe('dark')
      expect(getToken()).toBeNull()
      // 存储不可用时登录出错也照常提示（记住我写不进去也不报错）
      await screen.findByAltText('验证码')
      fireEvent.click(screen.getByRole('checkbox', { name: '记住我' }))
      fillLogin('1')
      expect(await screen.findByText('用户名或密码错误')).toBeInTheDocument()
      expect(calls.filter((c) => route(c) === 'GET /api/auth/captcha')).toHaveLength(2)
    } finally {
      restore()
    }
  })
})
