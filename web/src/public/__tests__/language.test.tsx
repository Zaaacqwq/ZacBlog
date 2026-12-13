import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { LANGUAGE_KEY, detectLocale } from '../../shared/language'
import { translations, type Messages } from '../../shared/translations'
import { mockApi, ok, renderAt, setLanguage } from './helpers'

function setBrowserLanguage(language: string) {
  Object.defineProperty(window.navigator, 'language', { value: language, configurable: true })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  // 去掉实例上的覆盖，回到 jsdom 原型上的 en-US
  delete (window.navigator as { language?: string }).language
})

// 博主内容：任何语言下都原样显示
const NOTICE = '博主公告：服务器维护'
const article = {
  id: 5,
  title: '我的第一篇文章',
  summary: '',
  coverUrl: null,
  contentMarkdown: '# 正文标题\n\n正文第一段',
  contentHtml: '',
  categoryId: null,
  categoryName: null,
  tags: [],
  top: false,
  essay: false,
  views: 7,
  commentCount: 1,
  createdAt: '2026-07-07T06:02:03Z',
  updatedAt: '2026-07-07T06:02:03Z',
  files: [],
}
const comment = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  parentId: null,
  nickname: '读者甲',
  website: null,
  avatarUrl: null,
  content: '第一条评论',
  likeCount: 0,
  fromAdmin: false,
  replyToNickname: null,
  createdAt: '2026-07-08T00:00:00Z',
  children: [],
  ...extra,
})
const comments = {
  rows: [comment(11, { children: [comment(12, { parentId: 11, nickname: 'Zac', content: '谢谢', fromAdmin: true })] })],
  total: 1,
}
// 读者自己打的草稿也不是界面文案
const DRAFTS = ['写了一半的评论', '回复草稿']
const NOT_UI = [article.title, '正文标题', '正文第一段', '第一条评论', '谢谢', '读者甲', NOTICE, ...DRAFTS]

function mockPost() {
  return mockApi({
    'GET /api/public/articles/5': article,
    'GET /api/public/articles/5/comments': comments,
    'GET /api/public/notices/latest': { id: 1, title: '公告', content: `<p>${NOTICE}</p>`, createdAt: '' },
  })
}

/** 页面上读者看得到的界面文字（文本 + aria-label/placeholder/title/alt），去掉博主内容和读者输入 */
function uiText(): string {
  const parts = [document.body.textContent ?? '']
  for (const el of document.body.querySelectorAll('[aria-label],[placeholder],[title],[alt]')) {
    for (const attr of ['aria-label', 'placeholder', 'title', 'alt']) parts.push(el.getAttribute(attr) ?? '')
  }
  let text = parts.join('\n')
  for (const s of NOT_UI) text = text.split(s).join('')
  return text
}

const CJK = /[一-鿿]/

describe('language switch (A1)', () => {
  it('switches every UI string in place from the desktop and the mobile menu, keeping route, scroll and drafts', async () => {
    setLanguage('zh')
    mockPost()
    const router = renderAt('/posts/5?commentId=11')
    expect(await screen.findByText('第一条评论')).toBeInTheDocument()
    expect(await screen.findByText(NOTICE)).toBeInTheDocument()

    // 写了一半的评论和回复
    fireEvent.change(screen.getByLabelText('昵称'), { target: { value: '访客' } })
    fireEvent.change(screen.getByLabelText('内容'), { target: { value: DRAFTS[0] } })
    fireEvent.click(within(document.getElementById('comment-11')!).getAllByRole('button', { name: '回复' })[0])
    fireEvent.change(screen.getByPlaceholderText('回复 @读者甲'), { target: { value: DRAFTS[1] } })
    const scrollTo = vi.spyOn(window, 'scrollTo')

    const toEnglish = screen.getByRole('button', { name: '切换到英文' })
    expect(toEnglish).toHaveTextContent('EN')
    fireEvent.click(toEnglish)

    // 同一个按钮原地变成“切回中文”
    expect(toEnglish).toHaveAccessibleName('Switch to Chinese')
    expect(toEnglish).toHaveTextContent('中')
    expect(document.documentElement.lang).toBe('en')
    expect(screen.getByRole('heading', { name: 'Comments' })).toBeInTheDocument()
    expect(screen.getByText('Author')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument()
    expect(screen.getByText('7 views')).toBeInTheDocument()
    expect(screen.getAllByLabelText('Nickname')[0]).toHaveValue('访客')
    const drafts = screen.getAllByLabelText('Message')
    expect(drafts.map((d) => (d as HTMLTextAreaElement).value)).toEqual(DRAFTS)
    expect(screen.getByPlaceholderText('Reply to @读者甲')).toBeInTheDocument()
    // 除了博主内容和切回中文的“中”，界面上没有中文了
    expect(uiText().replace(/中/g, '').split('\n').filter((l) => CJK.test(l))).toEqual([])
    // 博主内容原样
    for (const owner of [article.title, '正文第一段', '第一条评论', NOTICE]) {
      expect(screen.getByText(owner)).toBeInTheDocument()
    }
    expect(router.state.location.pathname + router.state.location.search).toBe('/posts/5?commentId=11')
    expect(scrollTo).not.toHaveBeenCalled()

    // 手机菜单里的切换
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    const mobile = document.querySelector<HTMLElement>('.nav-mobile')!
    fireEvent.click(within(mobile).getByRole('button', { name: 'Switch to Chinese' }))
    expect(document.documentElement.lang).toBe('zh-CN')
    expect(within(mobile).getByRole('button', { name: '切换到英文' })).toHaveTextContent('EN')
    expect(within(mobile).getByRole('navigation', { name: '移动端导航' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '评论' })).toBeInTheDocument()
    expect(screen.getAllByLabelText('内容').map((d) => (d as HTMLTextAreaElement).value)).toEqual(DRAFTS)
    expect(screen.getByText(NOTICE)).toBeInTheDocument()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('translates the success notice and form errors that are already on screen', async () => {
    setLanguage('zh')
    mockApi({
      'GET /api/public/messages': { rows: [], total: 0 },
      'POST /api/public/messages': () => ok({ id: 1 }),
    })
    renderAt('/messages')
    expect(await screen.findByText('还没有人说话，来坐沙发吧。')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '发表留言' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('昵称、邮箱和内容都要填写。')
    fireEvent.click(screen.getByRole('button', { name: '切换到英文' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Nickname, email and message are all required.')
    expect(screen.getByText('No comments yet. Be the first!')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: '访客' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.com' } })
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: '你好' } })
    fireEvent.click(screen.getByRole('button', { name: 'Publish Message' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Posted. Thanks!')
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }))
    expect(screen.getByRole('status')).toHaveTextContent('发表成功，谢谢！')
  })
})

// ZB-14：旧评论可能没有昵称（API 返回 null），界面按当前语言显示兜底名；读者真的填了「匿名」的原样显示
const namelessFloor = comment(21, {
  nickname: null,
  website: 'https://nameless.example',
  content: '无名评论',
  children: [
    // 直接回复楼主：不显示 @ 标签
    comment(22, { parentId: 21, nickname: null, content: '无名回复' }),
    // 回复上面那条没有昵称的回复；作者真的叫「匿名」
    comment(23, { parentId: 22, nickname: '匿名', replyToNickname: null, content: '回复无名' }),
    comment(24, { parentId: 23, nickname: '读者乙', replyToNickname: '匿名', content: '回复真匿名' }),
  ],
})
const namelessRows = { rows: [namelessFloor, comment(31, { nickname: '匿名', content: '真叫匿名' })], total: 2 }

function nameOf(id: number) {
  return document.getElementById(`comment-${id}`)!.querySelector('.comment-name')!
}
function replyTagOf(id: number) {
  return document.getElementById(`comment-${id}`)!.querySelector('.reply-to')
}

describe('comments without a nickname (ZB-14)', () => {
  it.each([
    ['zh', '/posts/5', 'GET /api/public/articles/5/comments', '匿名'],
    ['en', '/posts/5', 'GET /api/public/articles/5/comments', 'Anonymous'],
    ['zh', '/messages', 'GET /api/public/messages', '匿名'],
    ['en', '/messages', 'GET /api/public/messages', 'Anonymous'],
  ] as const)('%s %s shows the translated fallback name and keeps real names as stored', async (locale, path, api, fallback) => {
    setLanguage(locale)
    mockApi({ 'GET /api/public/articles/5': article, [api]: namelessRows })
    renderAt(path)
    expect(await screen.findByText('无名评论')).toBeInTheDocument()

    // 有网站：链接分支
    expect(nameOf(21)).toHaveTextContent(new RegExp(`^${fallback}$`))
    expect(within(nameOf(21) as HTMLElement).getByRole('link')).toHaveAttribute('href', 'https://nameless.example')
    // 没网站：纯文本分支；直接回复楼主不带 @ 标签
    expect(nameOf(22)).toHaveTextContent(new RegExp(`^${fallback}$`))
    expect(replyTagOf(22)).toBeNull()
    // 回复没有昵称的那条：@兜底名
    expect(replyTagOf(23)).toHaveTextContent(new RegExp(`^@${fallback}$`))
    // 读者自己填的「匿名」在两种语言下都原样显示
    expect(nameOf(23)).toHaveTextContent(/^匿名$/)
    expect(replyTagOf(24)).toHaveTextContent(/^@匿名$/)
    expect(nameOf(24)).toHaveTextContent(/^读者乙$/)
    expect(nameOf(31)).toHaveTextContent(/^匿名$/)
  })

  it('updates the fallback name, reply placeholder and @ tag in place when switching language', async () => {
    setLanguage('zh')
    mockApi({ 'GET /api/public/articles/5': article, 'GET /api/public/articles/5/comments': namelessRows })
    const router = renderAt('/posts/5')
    expect(await screen.findByText('无名评论')).toBeInTheDocument()

    fireEvent.click(within(document.getElementById('comment-21')!).getAllByRole('button', { name: '回复' })[0])
    fireEvent.change(screen.getByPlaceholderText('回复 @匿名'), { target: { value: '回复草稿' } })

    fireEvent.click(screen.getByRole('button', { name: '切换到英文' }))
    expect(screen.getByPlaceholderText('Reply to @Anonymous')).toHaveValue('回复草稿')
    expect(nameOf(21)).toHaveTextContent(/^Anonymous$/)
    expect(nameOf(22)).toHaveTextContent(/^Anonymous$/)
    expect(replyTagOf(23)).toHaveTextContent(/^@Anonymous$/)
    expect(nameOf(23)).toHaveTextContent(/^匿名$/)
    expect(replyTagOf(24)).toHaveTextContent(/^@匿名$/)

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }))
    expect(screen.getByPlaceholderText('回复 @匿名')).toHaveValue('回复草稿')
    expect(nameOf(21)).toHaveTextContent(/^匿名$/)
    expect(replyTagOf(23)).toHaveTextContent(/^@匿名$/)
    expect(router.state.location.pathname).toBe('/posts/5')

    // 回复真叫「匿名」的读者：英文下占位符里的昵称原样
    fireEvent.click(screen.getByRole('button', { name: '切换到英文' }))
    fireEvent.click(within(document.getElementById('comment-23')!).getByRole('button', { name: 'Reply' }))
    expect(screen.getByPlaceholderText('Reply to @匿名')).toBeInTheDocument()
  })
})

describe('remembered choice (A2)', () => {
  it('keeps the chosen language on other pages and after a reload', async () => {
    mockApi()
    const router = renderAt('/')
    expect(await screen.findByText('No posts here yet.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }))
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe('zh')
    expect(screen.getByText('这里还没有文章。')).toBeInTheDocument()

    await act(() => router.navigate('/notes'))
    expect(await screen.findByText('还没有随笔。')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '随笔' })).toHaveClass('active')

    // “刷新”：整棵树卸载后重新挂载
    cleanup()
    renderAt('/about')
    expect(await screen.findByRole('link', { name: '关于' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('zh-CN')
  })

  it('prefers the saved choice over the browser language', async () => {
    setBrowserLanguage('zh-CN')
    setLanguage('en')
    mockApi()
    renderAt('/notes')
    expect(await screen.findByText('No notes yet.')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
  })
})

describe('default language (A3)', () => {
  it.each([
    ['zh-CN', 'zh'],
    ['zh-TW', 'zh'],
    ['zh', 'zh'],
    ['en-US', 'en'],
    ['en', 'en'],
    ['fr', 'en'],
    ['', 'en'],
  ] as const)('browser %j with nothing saved → %s', (browser, expected) => {
    setBrowserLanguage(browser)
    expect(detectLocale()).toBe(expected)
  })

  it('ignores an invalid saved value', () => {
    setBrowserLanguage('zh-CN')
    localStorage.setItem(LANGUAGE_KEY, 'de')
    expect(detectLocale()).toBe('zh')
  })

  it('falls back to the browser language and still switches when storage throws', async () => {
    // 只让语言这个 key 读写失败（后台 token 等其他 key 不在本用例范围内）
    const real = localStorage
    const deny = (key: string) => {
      if (key === LANGUAGE_KEY) throw new Error('denied')
    }
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (deny(key), real.getItem(key)),
      setItem: (key: string, value: string) => (deny(key), real.setItem(key, value)),
      removeItem: (key: string) => real.removeItem(key),
      clear: () => real.clear(),
    })
    setBrowserLanguage('zh-HK')
    expect(detectLocale()).toBe('zh')

    mockApi()
    renderAt('/notes')
    expect(await screen.findByText('还没有随笔。')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '切换到英文' }))
    expect(screen.getByText('No notes yet.')).toBeInTheDocument()
  })

  it('renders the site in English for a French browser', async () => {
    setBrowserLanguage('fr-FR')
    mockApi()
    renderAt('/')
    expect(await screen.findByText('No posts here yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Switch to Chinese' })).toHaveTextContent('中')
  })
})

describe('<html lang> (A5)', () => {
  it('follows the language and is restored when the public site unmounts', async () => {
    document.documentElement.setAttribute('lang', 'x-before')
    setLanguage('zh')
    mockApi()
    renderAt('/about')
    await waitFor(() => expect(document.documentElement.lang).toBe('zh-CN'))
    fireEvent.click(screen.getByRole('button', { name: '切换到英文' }))
    expect(document.documentElement.lang).toBe('en')
    cleanup()
    expect(document.documentElement.lang).toBe('x-before')
    document.documentElement.setAttribute('lang', 'zh-CN')
  })
})

describe('dictionary', () => {
  /** 把字典里所有文案（函数用示例参数调用）摊平 */
  function strings(m: Messages): [string, string][] {
    const out: [string, string][] = []
    const walk = (v: unknown, path: string) => {
      if (typeof v === 'string') out.push([path, v])
      else if (typeof v === 'function') out.push([path, String((v as (a: unknown) => unknown)(1))])
      else if (v && typeof v === 'object') for (const [k, c] of Object.entries(v)) walk(c, path ? `${path}.${k}` : k)
    }
    walk(m, '')
    return out
  }

  it('has no Chinese in English UI text except the 中 toggle', () => {
    const mixed = strings(translations.en).filter(([path, s]) => path !== 'languageToggle' && CJK.test(s))
    expect(mixed).toEqual([])
  })

  it('has the same keys and no empty strings in both languages', () => {
    const zh = strings(translations.zh)
    const en = strings(translations.en)
    expect(zh.map(([p]) => p)).toEqual(en.map(([p]) => p))
    for (const [, s] of [...zh, ...en]) expect(s.trim()).not.toBe('')
  })
})
