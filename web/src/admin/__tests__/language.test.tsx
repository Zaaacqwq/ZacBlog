import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import dayjs from 'dayjs'
import { clearToken, setToken } from '../../shared/token'
import { FIRST_RENDER_TIMEOUT, PRELOAD_TIMEOUT, preloadAdminRoutes } from '../../test/preloadAdmin'
import { mockApi, renderAt, route, setLanguage, type Call } from './helpers'

beforeAll(preloadAdminRoutes, PRELOAD_TIMEOUT)

// 用户内容一律用中文：英文界面下它们必须原样出现，而界面文字里不能再有中文
const ARTICLE = {
  id: 1,
  title: '中文文章',
  summary: '一段简介',
  coverUrl: null,
  contentType: 'markdown',
  contentMarkdown: '# 正文标题',
  contentHtml: '',
  categoryId: 1,
  categoryName: '前端',
  tags: [{ id: 2, name: '随想' }],
  top: true,
  essay: true,
  status: 'draft',
  views: 3,
  commentCount: 1,
  createdAt: '2026-10-01T00:00:00+08:00',
  updatedAt: '2026-10-01T00:00:00+08:00',
  files: [
    { id: 9, name: '附件.pdf', url: '/profile/upload/a.pdf', size: 2048, createdAt: '2026-10-01T00:00:00+08:00' },
  ],
}
const COMMENT = {
  id: 5,
  parentId: 4,
  // 接口给没填昵称的评论返回的“匿名”是数据（ZB-14），不翻译
  nickname: '匿名',
  website: null,
  avatarUrl: null,
  content: '写得真好',
  likeCount: 0,
  fromAdmin: false,
  replyToNickname: '小明',
  createdAt: '2026-10-02T00:00:00+08:00',
  email: 'reader@example.com',
  reader: 'reader@example.com',
  ip: '203.0.113.9',
  articleId: 1,
  articleTitle: '中文文章',
}
const READER = {
  email: 'reader@example.com',
  nickname: '读者甲',
  commentCount: 1,
  messageCount: 0,
  lastActiveAt: '2026-10-02T00:00:00+08:00',
  blocked: false,
}
const USER_CONTENT = [
  '中文文章',
  '一段简介',
  '正文标题',
  '前端',
  '随想',
  '附件.pdf',
  '匿名',
  '写得真好',
  '小明',
  '读者甲',
  '公告一',
  '图片.png',
  '屏蔽词',
  '刷屏',
]

const page = <T,>(rows: T[]) => ({ data: { rows, total: rows.length } })

let calls: Call[]
let override: (c: Call) => { status?: number; data?: unknown; msg?: string } | undefined

beforeEach(() => {
  setToken('test-only-token')
  override = () => undefined
  calls = mockApi((c) => {
    const hit = override(c)
    if (hit) return hit
    switch (route(c)) {
      case 'GET /api/admin/me':
        return { data: { username: 'admin', nickname: 'Zac', avatarUrl: null } }
      case 'GET /api/admin/dashboard':
        return {
          data: {
            articleCount: 3,
            essayCount: 1,
            draftCount: 1,
            commentCount: 2,
            messageCount: 1,
            totalViews: 1200,
            last7Days: [{ date: '2026-10-21', articles: 1, comments: 2, messages: 0 }],
            articlesByCategory: [{ name: '前端', count: 2 }],
            articlesByTag: [{ name: '随想', count: 1 }],
          },
        }
      case 'GET /api/admin/articles':
        return page([ARTICLE])
      case 'GET /api/admin/articles/1':
        return { data: ARTICLE }
      case 'GET /api/admin/categories':
        return { data: [{ id: 1, name: '前端', articleCount: 2 }] }
      case 'GET /api/admin/tags':
        return { data: [{ id: 2, name: '随想', articleCount: 1 }] }
      case 'DELETE /api/admin/categories/1':
        return { data: null }
      case 'GET /api/admin/comments':
        return page([COMMENT])
      case 'GET /api/admin/messages':
        return page([])
      case 'GET /api/admin/readers':
        return page([READER])
      case 'GET /api/admin/readers/ip-blocks':
        return page([{ id: 3, ip: '203.0.113.7', reason: '刷屏', createdAt: '2026-10-01T00:00:00+08:00' }])
      case 'GET /api/admin/readers/keyword-blocks':
        return page([{ id: 4, keyword: '屏蔽词', reason: null, createdAt: '2026-10-01T00:00:00+08:00' }])
      case 'GET /api/admin/notices':
        return page([
          {
            id: 6,
            title: '公告一',
            content: '',
            status: 'normal',
            files: null,
            createdAt: '2026-10-01T00:00:00+08:00',
            updatedAt: null,
          },
        ])
      case 'GET /api/admin/files':
        return page([
          { id: 9, name: '图片.png', url: '/profile/upload/a.png', size: 2048, createdAt: '2026-10-01T00:00:00+08:00' },
        ])
    }
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearToken()
  localStorage.clear()
})

const CJK = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/

/**
 * 页面上所有给人看的界面文字：文本节点，以及 placeholder / aria-label / title / alt。
 * 先去掉用户内容再找中文；中 / EN 按钮上的“中”是故意的，不算。
 */
function chineseUiText(): string[] {
  const found: string[] = []
  const strip = (s: string) => USER_CONTENT.reduce((acc, u) => acc.split(u).join(''), s)
  const check = (s: string | null | undefined) => {
    if (s && CJK.test(strip(s))) found.push(s.trim())
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('.lang-toggle, style, script')) continue
    check(node.textContent)
  }
  for (const el of Array.from(document.body.querySelectorAll('*'))) {
    if (el.closest('.lang-toggle')) continue
    for (const attr of ['placeholder', 'aria-label', 'title', 'alt']) check(el.getAttribute(attr))
  }
  return found
}

const banner = () => within(screen.getByRole('banner'))
const tabs = () => within(screen.getByRole('navigation', { name: 'Tabs' }))
const switchLanguage = (name: 'Switch to Chinese' | '切换到英文') =>
  fireEvent.click(banner().getByRole('button', { name }))

describe('admin in English (A1, A5, A6)', () => {
  beforeEach(() => setLanguage('en'))

  it.each([
    ['/admin', 'Dashboard', 'Views'],
    ['/admin/articles', 'Articles', 'Pinned'],
    ['/admin/articles/new', 'New article', 'Save draft'],
    ['/admin/articles/1/edit', 'Edit article', 'Remove attachment 附件.pdf'],
    ['/admin/categories', 'Categories', 'Category name'],
    ['/admin/tags', 'Tags', 'Tag name'],
    ['/admin/comments', 'Comments', 'Reply to @小明:'],
    ['/admin/messages', 'Messages', 'No data'],
    ['/admin/readers', 'Readers', 'Last active'],
    ['/admin/notices', 'Notices', 'Notice title'],
    ['/admin/files', 'Files', 'Upload file'],
    ['/admin/profile', 'Profile', 'Current password'],
    ['/admin/nope', 'Page not found', "There's no admin page at this address."],
  ])(
    '%s shows its UI in English',
    async (path, heading, sample) => {
      renderAt(path)
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
      // 等页面的数据和第二轮渲染都到位
      await waitFor(() =>
        expect(
          screen.queryAllByText(sample, { exact: false }).length + screen.queryAllByLabelText(sample).length,
        ).toBeGreaterThan(0),
      )
      await waitFor(() =>
        expect(document.querySelector('.ant-spin-spinning, .ant-table-placeholder .ant-spin')).toBeNull(),
      )

      // 菜单、面包屑、标签页、浏览器标题
      const menu = Array.from(screen.getByRole('menu').querySelectorAll('[role="menuitem"]')).map(
        (el) => el.textContent,
      )
      expect(menu).toEqual([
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
      expect(banner().getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/admin')
      if (path !== '/admin') expect(banner().getByText(heading)).toBeInTheDocument()
      if (heading !== 'Page not found') {
        await waitFor(() =>
          expect(tabs().getByRole('link', { name: new RegExp(heading) })).toHaveAttribute('aria-current', 'page'),
        )
      }
      expect(document.title).toBe(`${heading} · ZacBlog Admin`)
      expect(document.documentElement).toHaveAttribute('lang', 'en')
      expect(banner().getByRole('button', { name: 'User menu' })).toBeInTheDocument()

      expect(chineseUiText()).toEqual([])
    },
    FIRST_RENDER_TIMEOUT,
  )

  it('shows user content exactly as stored', async () => {
    renderAt('/admin/comments')
    const row = (await screen.findByText('写得真好')).closest('tr') as HTMLElement
    expect(within(row).getByText('匿名')).toBeInTheDocument()
    expect(within(row).getByText('Reply to @小明:', { exact: false })).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: '中文文章' })).toHaveAttribute('href', '/admin/articles/1/edit')

    // 切回中文：用户内容不变，界面文字换回中文
    switchLanguage('Switch to Chinese')
    expect(within(row).getByText('匿名')).toBeInTheDocument()
    expect(within(row).getByText('回复 @小明：', { exact: false })).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: '中文文章' })).toBeInTheDocument()
  })

  it('translates dialogs, validation, confirmations and toasts', async () => {
    renderAt('/admin/categories')
    await screen.findByText('前端')

    // 新增弹窗：标题、按钮（antd 的 OK / Cancel）、必填提示
    fireEvent.click(screen.getByRole('button', { name: /New category/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('New category')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
    expect(await within(dialog).findByText('Please enter a category name')).toBeInTheDocument()

    // 原地切换：弹窗还开着，提示、标题、按钮都换成中文
    switchLanguage('Switch to Chinese')
    expect(await within(dialog).findByText('请输入分类名称')).toBeInTheDocument()
    expect(within(dialog).getByText('新增分类')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '确定' })).toBeInTheDocument()
    switchLanguage('切换到英文')
    expect(await within(dialog).findByText('Please enter a category name')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    // 删除确认和成功提示
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    const confirm = (await screen.findByText('Delete the category “前端”?')).closest('.ant-popover') as HTMLElement
    expect(within(confirm).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    fireEvent.click(within(confirm).getByRole('button', { name: 'OK' }))
    expect(await screen.findByText('Deleted')).toBeInTheDocument()
    expect(calls.some((c) => route(c) === 'DELETE /api/admin/categories/1')).toBe(true)
  })

  it('translates the reader block dialog and the blocklist tabs', async () => {
    renderAt('/admin/readers')
    await screen.findByText('读者甲')
    fireEvent.click(screen.getByRole('button', { name: 'Block' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getAllByText('Block reader@example.com?').length).toBeGreaterThan(0)
    expect(within(dialog).getByRole('textbox', { name: 'Reason for blocking' })).toHaveAttribute(
      'placeholder',
      'Reason (optional)',
    )
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    fireEvent.click(screen.getByRole('tab', { name: 'IP blocklist' }))
    expect(await screen.findByText('刷屏')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Add IP/ }))
    // 测试环境里 antd 的 id 都是 test-id，弹窗的名字会串；拿最新打开的那个
    const add = await waitFor(() => {
      const dialogs = screen.getAllByRole('dialog')
      const last = dialogs[dialogs.length - 1]
      expect(last).toHaveTextContent('Add IP')
      return last
    })
    expect(within(add).getByPlaceholderText('e.g. 203.0.113.7')).toBeInTheDocument()
    fireEvent.click(within(add).getByRole('button', { name: 'OK' }))
    expect(await within(add).findByText('Please enter an IP')).toBeInTheDocument()
    fireEvent.click(within(add).getByRole('button', { name: 'Cancel' }))

    fireEvent.click(screen.getByRole('tab', { name: 'Keyword blocklist' }))
    expect(await screen.findByText('屏蔽词')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Add keyword/ })).toBeInTheDocument()
    await waitFor(() => expect(chineseUiText()).toEqual([]))
  })

  it('translates the reply dialog and its warning', async () => {
    renderAt('/admin/comments')
    await screen.findByText('写得真好')
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reply to 匿名' })
    expect(within(dialog).getByRole('textbox', { name: 'Reply' })).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reply' }))
    expect(await screen.findByText('A reply must be 1–255 characters.')).toBeInTheDocument()
  })

  it('shows an upload error from the server in English (A4)', async () => {
    override = (c) => (route(c) === 'POST /api/admin/files' ? { status: 400, msg: '不支持的文件类型' } : undefined)
    renderAt('/admin/files')
    await screen.findByText('图片.png')
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.exe', { type: 'application/octet-stream' })] } })
    expect(await screen.findByText('This file type is not supported.')).toBeInTheDocument()
    expect(calls.some((c) => route(c) === 'POST /api/admin/files')).toBe(true)
  })

  it('shows a server message it does not know unchanged, and network errors in English (A4)', async () => {
    override = (c) =>
      route(c) === 'DELETE /api/admin/categories/1' ? { status: 400, msg: '一条新的服务器提示' } : undefined
    renderAt('/admin/categories')
    await screen.findByText('前端')
    const confirmDelete = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
      const popover = (await screen.findByText('Delete the category “前端”?')).closest('.ant-popover') as HTMLElement
      // 上一次确认后按钮的 loading 图标在 jsdom 里退不掉（没有动画结束事件），名字会变成 “loading OK”
      fireEvent.click(within(popover).getByRole('button', { name: /OK$/ }))
    }
    await confirmDelete()
    expect(await screen.findByText('一条新的服务器提示')).toBeInTheDocument()

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await confirmDelete()
    expect(await screen.findByText('Network error. Please try again later.')).toBeInTheDocument()
  })
})

describe('switching in place (A2, A3, A6)', () => {
  it(
    'switches menu, tabs, page, antd text and date picker without reloading the page data',
    async () => {
      setLanguage('zh')
      const router = renderAt('/admin/files')
      await screen.findByText('图片.png')
      await act(() => router.navigate('/admin/comments'))
      await screen.findByText('写得真好')
      const listCalls = () => calls.filter((c) => route(c) === 'GET /api/admin/comments').length
      const loaded = listCalls()

      // 中文：antd 的分页、日期框、星期
      expect(screen.getByText('共 1 条')).toBeInTheDocument()
      expect(document.querySelector('.ant-select-selection-item')).toHaveTextContent('10 条/页')
      const [from, to] = Array.from(document.querySelectorAll('.ant-picker-input input')) as HTMLInputElement[]
      expect(from).toHaveAttribute('placeholder', '开始日期')
      expect(to).toHaveAttribute('placeholder', '结束日期')
      expect(dayjs.locale()).toBe('zh-cn')
      expect(document.documentElement).toHaveAttribute('lang', 'zh-CN')
      expect(document.title).toBe('评论 · ZacBlog 后台')

      // 选一个日期范围
      fireEvent.mouseDown(from)
      fireEvent.click(from)
      const panel = (await waitFor(() => document.querySelector('.ant-picker-dropdown'))) as HTMLElement
      expect(within(panel).getAllByText('一').length).toBeGreaterThan(0)
      const first = dayjs().startOf('month')
      fireEvent.click(panel.querySelector(`td[title="${first.format('YYYY-MM-DD')}"]`) as HTMLElement)
      fireEvent.click(panel.querySelector(`td[title="${first.add(2, 'day').format('YYYY-MM-DD')}"]`) as HTMLElement)
      await waitFor(() => expect(from.value).toBe(first.format('YYYY-MM-DD')))

      switchLanguage('切换到英文')

      // 同一个页面原地换成英文：菜单、标签页、标题、浏览器标题、<html lang>
      expect(screen.getByRole('heading', { level: 1, name: 'Comments' })).toBeInTheDocument()
      expect(
        tabs()
          .getAllByRole('link')
          .map((a) => a.textContent),
      ).toEqual(['Dashboard', 'Files', 'Comments'])
      expect(document.title).toBe('Comments · ZacBlog Admin')
      expect(document.documentElement).toHaveAttribute('lang', 'en')
      expect(localStorage.getItem('zacblog_lang')).toBe('en')
      // antd 的文字和 dayjs 跟着换；已选的日期还在，格式不变
      expect(screen.getByText('1 item in total')).toBeInTheDocument()
      expect(document.querySelector('.ant-select-selection-item')).toHaveTextContent('10 / page')
      expect(from).toHaveAttribute('placeholder', 'Start date')
      expect(to).toHaveAttribute('placeholder', 'End date')
      expect(dayjs.locale()).toBe('en')
      expect(from.value).toBe(first.format('YYYY-MM-DD'))
      expect(to.value).toBe(first.add(2, 'day').format('YYYY-MM-DD'))
      fireEvent.mouseDown(from)
      fireEvent.click(from)
      await waitFor(() =>
        expect(
          within(document.querySelector('.ant-picker-dropdown') as HTMLElement).getAllByText('Mo').length,
        ).toBeGreaterThan(0),
      )

      // Popconfirm 的按钮
      fireEvent.keyDown(from, { key: 'Escape' })
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
      const confirm = (await screen.findByText('Delete this comment and all its replies?')).closest(
        '.ant-popover',
      ) as HTMLElement
      expect(within(confirm).getByRole('button', { name: 'OK' })).toBeInTheDocument()
      expect(within(confirm).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()

      // 切换语言没有重新取数；查询参数里的日期格式和语言无关
      expect(listCalls()).toBe(loaded)
      fireEvent.click(screen.getByRole('button', { name: /Search/ }))
      await waitFor(() => expect(listCalls()).toBe(loaded + 1))
      const last = calls.filter((c) => route(c) === 'GET /api/admin/comments').at(-1) as Call
      expect(last.url).toContain(`from=${first.format('YYYY-MM-DD')}`)
      expect(last.url).toContain(`to=${first.add(2, 'day').format('YYYY-MM-DD')}`)
    },
    FIRST_RENDER_TIMEOUT,
  )

  it('shows the default empty table text in the current language', async () => {
    setLanguage('en')
    renderAt('/admin/messages')
    // antd 的空状态：插图的 <title> 和下面的说明各一处
    expect((await screen.findAllByText('No data')).length).toBeGreaterThan(0)
    switchLanguage('Switch to Chinese')
    expect((await screen.findAllByText('暂无数据')).length).toBeGreaterThan(0)
    expect(screen.queryByText('No data')).not.toBeInTheDocument()
  })

  it('keeps what was typed in a dialog form when switching', async () => {
    setLanguage('zh')
    renderAt('/admin/notices')
    await screen.findByText('公告一')
    fireEvent.click(screen.getByRole('button', { name: /新增公告/ }))
    const dialog = await screen.findByRole('dialog', { name: '新增公告' })
    const content = within(dialog).getByRole('textbox', { name: '公告内容' }) as HTMLTextAreaElement
    fireEvent.change(content, { target: { value: '<p>还没写完</p>' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '确定' }))
    expect(await within(dialog).findByText('请输入公告标题')).toBeInTheDocument()

    switchLanguage('切换到英文')
    expect(await within(dialog).findByText('Please enter a notice title')).toBeInTheDocument()
    expect(within(dialog).getByText('New notice')).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: 'Notice content' })).toBe(content)
    expect(content.value).toBe('<p>还没写完</p>')
    expect(within(dialog).getByRole('radio', { name: 'Active' })).toBeChecked()
  })
})
