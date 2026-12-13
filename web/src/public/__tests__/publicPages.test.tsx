import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { translations, type Locale } from '../../shared/translations'
import { fail, mockApi, ok, renderAt, setLanguage } from './helpers'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

const LOCALES: Locale[] = ['zh', 'en']
const broken = () => fail(500, '服务器内部错误')

const article = {
  id: 5,
  title: '置顶的文章',
  summary: '摘要',
  coverUrl: null,
  categoryId: null,
  categoryName: null,
  tags: [],
  top: true,
  essay: false,
  views: 1,
  commentCount: 0,
  createdAt: '2026-07-07T06:02:03Z',
  updatedAt: '2026-07-07T06:02:03Z',
}
const comment = {
  id: 11,
  parentId: null,
  nickname: 'Zac',
  website: null,
  avatarUrl: null,
  content: '博主的评论',
  likeCount: 1,
  fromAdmin: true,
  replyToNickname: null,
  createdAt: '2026-07-08T00:00:00Z',
  children: [],
}

describe.each(LOCALES)('public pages in %s (A4)', (locale) => {
  const t = translations[locale]
  beforeEach(() => setLanguage(locale))

  it('home: empty state and headings', async () => {
    mockApi({ 'GET /api/public/articles': { rows: [], total: 0 } })
    renderAt('/')
    expect(await screen.findByText(t.home.empty)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: t.home.allPosts })).toBeInTheDocument()
    expect(screen.getByText(t.home.heroSubtitle)).toBeInTheDocument()
  })

  it('home: load error, filter heading and back button', async () => {
    mockApi({ 'GET /api/public/articles': broken })
    renderAt('/?keyword=%E4%B8%8D%E5%AD%98%E5%9C%A8')
    expect(await screen.findByText(t.home.loadError)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.home.backToAll })).toBeInTheDocument()
  })

  it('home: pinned mark and pagination labels; the owner title stays as stored', async () => {
    mockApi({ 'GET /api/public/articles': { rows: [article], total: 25 } })
    renderAt('/')
    expect(await screen.findByText('置顶的文章')).toBeInTheDocument()
    expect(screen.getByTitle(t.home.pinned)).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: t.pagination.label })
    expect(within(nav).getByText(t.pagination.total(25))).toBeInTheDocument()
    expect(within(nav).getByRole('button', { name: t.pagination.prev })).toBeDisabled()
    expect(within(nav).getByRole('button', { name: t.pagination.next })).toBeEnabled()
  })

  it('notes: empty state', async () => {
    mockApi({ 'GET /api/public/articles': { rows: [], total: 0 } })
    renderAt('/notes')
    expect(await screen.findByText(t.notes.empty)).toBeInTheDocument()
  })

  it('notes: load error', async () => {
    mockApi({ 'GET /api/public/articles': broken })
    renderAt('/notes')
    expect(await screen.findByText(t.notes.loadError)).toBeInTheDocument()
  })

  it('post: load error on 5xx and the 404 page on 404', async () => {
    mockApi({ 'GET /api/public/articles/5': broken, 'GET /api/public/articles/6': () => fail(404, '文章不存在') })
    const router = renderAt('/posts/5')
    expect(await screen.findByText(t.post.loadError)).toBeInTheDocument()
    await router.navigate('/posts/6')
    expect(await screen.findByRole('heading', { name: t.notFound.title })).toBeInTheDocument()
    expect(screen.getByText(t.notFound.body)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: t.notFound.backHome })).toHaveAttribute('href', '/')
  })

  it('about: load error', async () => {
    mockApi({ 'GET /api/public/about': broken })
    renderAt('/about')
    expect(await screen.findByText(t.about.loadError)).toBeInTheDocument()
  })

  it('messages: load error', async () => {
    mockApi({ 'GET /api/public/messages': broken })
    renderAt('/messages')
    expect(await screen.findByText(t.comments.loadError)).toBeInTheDocument()
  })

  it('messages: admin badge, like/unlike labels and the "submitted" notice', async () => {
    mockApi({
      'GET /api/public/messages': { rows: [comment], total: 1 },
      'POST /api/public/messages': () => ok(null),
      'POST /api/public/messages/11/like': () => ok(2),
    })
    renderAt('/messages')
    expect(await screen.findByText('博主的评论')).toBeInTheDocument()
    expect(screen.getByText(t.comments.adminBadge, { selector: '.badge' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: t.comments.like }))
    expect(await screen.findByRole('button', { name: t.comments.unlike })).toHaveTextContent('2')

    fireEvent.change(screen.getByLabelText(t.comments.nickname), { target: { value: 'a' } })
    fireEvent.change(screen.getByLabelText(t.comments.email), { target: { value: 'a@example.com' } })
    fireEvent.change(screen.getByLabelText(t.comments.content), { target: { value: 'b' } })
    fireEvent.click(screen.getByRole('button', { name: t.comments.publishMessage }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(t.comments.submitted))
  })
})
