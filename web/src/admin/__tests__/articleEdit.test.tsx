import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { clearToken, setToken } from '../../shared/token'
import { mockApi, renderAt, route, setLanguage, type Call } from './helpers'
import { FIRST_RENDER_TIMEOUT, PRELOAD_TIMEOUT, preloadAdminRoutes } from '../../test/preloadAdmin'

beforeAll(preloadAdminRoutes, PRELOAD_TIMEOUT)

const article = (id: number, title: string) => ({
  id,
  title,
  summary: '',
  coverUrl: null,
  contentType: 'markdown',
  contentMarkdown: `# ${title}`,
  contentHtml: '',
  categoryId: null,
  categoryName: null,
  tags: [],
  top: false,
  essay: false,
  status: 'published',
  views: 0,
  commentCount: 0,
  createdAt: '2026-10-01T00:00:00+08:00',
  updatedAt: '2026-10-01T00:00:00+08:00',
  files: [],
})

function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

type Reply = { status?: number; data?: unknown; msg?: string }

let calls: Call[]
let pending: Record<string, ReturnType<typeof deferred<Reply>>>

beforeEach(() => {
  setToken('test-only-token')
  setLanguage('zh')
  pending = { '1': deferred<Reply>(), '2': deferred<Reply>() }
  calls = mockApi((c) => {
    const r = route(c)
    if (r === 'GET /api/admin/me') return { data: { username: 'admin', nickname: 'Zac', avatarUrl: null } }
    if (r === 'GET /api/admin/categories' || r === 'GET /api/admin/tags') return { data: [] }
    const m = r.match(/^GET \/api\/admin\/articles\/(\d+)$/)
    if (m) return pending[m[1]].promise
    if (r.startsWith('PUT /api/admin/articles/')) return { data: article(Number(r.split('/').pop()), 'saved') }
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearToken()
})

const publishButton = () => screen.getByRole('button', { name: /发\s*布/ })
const titleInput = () => screen.getByPlaceholderText('文章标题') as HTMLInputElement

describe('article editor', () => {
  it(
    'ignores a late response for the previous article and saves to the current one',
    async () => {
      const router = renderAt('/admin/articles/1/edit')
      await screen.findByPlaceholderText('文章标题')
      expect(publishButton()).toBeDisabled()

      // 通过标签页切到文章 2，文章 1 的响应还没回来
      await act(() => router.navigate('/admin/articles/2/edit'))
      expect(publishButton()).toBeDisabled()
      // 文章 2 先返回，文章 1 后返回（乱序）
      await act(async () => pending['2'].resolve({ data: article(2, '文章B') }))
      await act(async () => pending['1'].resolve({ data: article(1, '文章A') }))

      await waitFor(() => expect(titleInput().value).toBe('文章B'))
      await waitFor(() => expect(publishButton()).toBeEnabled())
      fireEvent.click(publishButton())
      await waitFor(() => expect(calls.some((c) => route(c).startsWith('PUT '))).toBe(true))
      const put = calls.filter((c) => route(c).startsWith('PUT '))
      expect(put).toHaveLength(1)
      expect(route(put[0])).toBe('PUT /api/admin/articles/2')
      expect(put[0].body).toMatchObject({ title: '文章B', contentMarkdown: '# 文章B' })
    },
    FIRST_RENDER_TIMEOUT,
  )

  it('does not allow saving while loading or after the load failed', async () => {
    renderAt('/admin/articles/1/edit')
    await screen.findByPlaceholderText('文章标题')
    fireEvent.click(publishButton())
    await act(async () => pending['1'].resolve({ status: 404, msg: '资源不存在' }))
    expect(await screen.findByText('资源不存在')).toBeInTheDocument()
    expect(publishButton()).toBeDisabled()
    expect(screen.getByRole('button', { name: /暂\s*存/ })).toBeDisabled()
    expect(calls.some((c) => route(c).startsWith('PUT '))).toBe(false)
  })
})

describe('article editor on a phone', () => {
  it(
    'switches between writing and preview without losing the body, and saves it',
    async () => {
      renderAt('/admin/articles/1/edit')
      await act(async () => pending['1'].resolve({ data: article(1, '文章A') }))
      const body = (await screen.findByRole('textbox', { name: '正文' })) as HTMLTextAreaElement
      await waitFor(() => expect(body.value).toBe('# 文章A'))
      fireEvent.change(body, { target: { value: '# 文章A\n\n新的一段' } })

      const editor = body.closest('.md-editor') as HTMLElement
      fireEvent.click(screen.getByText('预览', { selector: '.admin-only-narrow *' }))
      // 只切换显示，编辑框还在表单里
      expect(editor).toHaveClass('show-preview')
      expect(screen.getByRole('textbox', { name: '正文' })).toBe(body)
      expect(editor.querySelector('.md-preview')).toHaveTextContent('新的一段')

      fireEvent.click(screen.getByText('编辑', { selector: '.admin-only-narrow *' }))
      expect(editor).not.toHaveClass('show-preview')
      expect(body.value).toBe('# 文章A\n\n新的一段')

      fireEvent.click(publishButton())
      await waitFor(() => expect(calls.some((c) => route(c).startsWith('PUT '))).toBe(true))
      expect(calls.find((c) => route(c).startsWith('PUT '))?.body).toMatchObject({
        contentMarkdown: '# 文章A\n\n新的一段',
      })
    },
    FIRST_RENDER_TIMEOUT,
  )
})

describe('article editor language switch (ZB-16)', () => {
  it(
    'switches to English in place without reloading the article or losing the unsaved draft',
    async () => {
      calls = mockApi((c) => {
        const r = route(c)
        if (r === 'GET /api/admin/me') return { data: { username: 'admin', nickname: 'Zac', avatarUrl: null } }
        if (r === 'GET /api/admin/categories') return { data: [{ id: 1, name: '前端', articleCount: 1 }] }
        if (r === 'GET /api/admin/tags') return { data: [{ id: 2, name: '随想', articleCount: 1 }] }
        if (r === 'GET /api/admin/articles/1') return { data: article(1, '文章A') }
        if (r === 'PUT /api/admin/articles/1') return { data: article(1, 'saved') }
      })
      renderAt('/admin/articles/1/edit')
      const title = (await screen.findByPlaceholderText('文章标题')) as HTMLInputElement
      await waitFor(() => expect(title.value).toBe('文章A'))
      const body = screen.getByRole('textbox', { name: '正文' }) as HTMLTextAreaElement

      // 改过还没保存的草稿：标题、正文、分类、标签
      fireEvent.change(title, { target: { value: '改过的标题' } })
      fireEvent.change(body, { target: { value: '# 改过的正文' } })
      const pick = async (label: string, option: string) => {
        const field = screen.getByText(label, { selector: 'label' }).closest('.ant-form-item') as HTMLElement
        fireEvent.mouseDown(field.querySelector('.ant-select-selector') as HTMLElement)
        const item = await waitFor(() => {
          const el = document.querySelector(`.ant-select-item-option[title="${option}"]`)
          expect(el).not.toBeNull()
          return el as HTMLElement
        })
        fireEvent.click(item)
      }
      await pick('分类', '前端')
      await pick('标签', '随想')
      const detailLoads = () => calls.filter((c) => route(c) === 'GET /api/admin/articles/1').length
      expect(detailLoads()).toBe(1)

      fireEvent.click(screen.getByRole('button', { name: '切换到英文' }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Edit article' })).toBeInTheDocument()
      // 同一个输入框，内容都还在；没有重新取文章把草稿覆盖掉
      expect(screen.getByPlaceholderText('Article title')).toBe(title)
      expect(title.value).toBe('改过的标题')
      expect(screen.getByRole('textbox', { name: 'Body' })).toBe(body)
      expect(body.value).toBe('# 改过的正文')
      expect(detailLoads()).toBe(1)

      fireEvent.click(screen.getByRole('button', { name: /Publish/ }))
      await waitFor(() => expect(calls.some((c) => route(c) === 'PUT /api/admin/articles/1')).toBe(true))
      expect(calls.find((c) => route(c) === 'PUT /api/admin/articles/1')?.body).toMatchObject({
        title: '改过的标题',
        contentMarkdown: '# 改过的正文',
        categoryId: 1,
        tagIds: [2],
        status: 'published',
      })
      expect(await screen.findByText('Published')).toBeInTheDocument()
      expect(detailLoads()).toBe(1)
    },
    FIRST_RENDER_TIMEOUT,
  )
})
