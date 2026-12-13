import { fireEvent, screen, waitFor } from '@testing-library/react'
import CommentForm from '../components/CommentForm'
import { translations, type Locale } from '../../shared/translations'
import { fail, mockApi, ok, renderWithLanguage } from './helpers'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

function fillAndSubmit(locale: Locale = 'zh') {
  const t = translations[locale].comments
  fireEvent.change(screen.getByLabelText(t.nickname), { target: { value: '访客' } })
  fireEvent.change(screen.getByLabelText(t.email), { target: { value: 'a@example.com' } })
  fireEvent.change(screen.getByLabelText(t.content), { target: { value: '写得好' } })
  fireEvent.click(screen.getByRole('button', { name: t.publish }))
}

describe('CommentForm', () => {
  it('renders a honeypot text field that is present but not visible', () => {
    mockApi()
    const { container } = renderWithLanguage(<CommentForm target={{ kind: 'message' }} onPosted={() => {}} />)
    const honeypot = container.querySelector<HTMLInputElement>('input[name="homepage"]')
    expect(honeypot).not.toBeNull()
    expect(honeypot!.type).toBe('text')
    expect(honeypot).not.toBeVisible()
    expect(honeypot!.tabIndex).toBe(-1)
    expect(screen.getByLabelText('昵称')).toBeVisible()
  })

  it('posts nickname, email, content and an empty honeypot', async () => {
    const fetchMock = mockApi({
      'POST /api/public/articles/3/comments': () => ok({ id: 9 }),
    })
    const onPosted = vi.fn()
    renderWithLanguage(<CommentForm target={{ kind: 'article', articleId: 3 }} onPosted={onPosted} />)
    fillAndSubmit()
    await waitFor(() => expect(onPosted).toHaveBeenCalledWith({ id: 9 }))
    const [, init] = fetchMock.mock.calls[0]
    expect(JSON.parse(String(init!.body))).toEqual({
      parentId: null,
      nickname: '访客',
      email: 'a@example.com',
      website: null,
      content: '写得好',
      homepage: '',
    })
  })

  it.each([
    ['zh', ['昵称 *', '邮箱 *（不会公开）', '网站（选填）', '写下你想说的话'], '回复 @读者甲', '昵称、邮箱和内容都要填写'],
    [
      'en',
      ['Nickname *', 'Email * (never shown)', 'Website (optional)', 'Enter your message'],
      'Reply to @读者甲',
      'Nickname, email and message are all required',
    ],
  ] as const)('shows placeholders, reply placeholder and validation in %s', async (locale, placeholders, reply, required) => {
    const fetchMock = mockApi()
    const t = translations[locale].comments
    const { unmount } = renderWithLanguage(<CommentForm target={{ kind: 'message' }} onPosted={() => {}} />, locale)
    for (const p of placeholders) expect(screen.getByPlaceholderText(p)).toBeInTheDocument()
    for (const label of [t.nickname, t.email, t.website, t.content]) expect(screen.getByLabelText(label)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: t.publish }))
    expect(await screen.findByRole('alert')).toHaveTextContent(required)
    expect(fetchMock).not.toHaveBeenCalled()
    unmount()

    // 回复别人时，昵称是读者的内容，原样嵌进当前语言的提示里
    renderWithLanguage(
      <CommentForm target={{ kind: 'message' }} parentId={1} replyTo="读者甲" onPosted={() => {}} onCancel={() => {}} />,
      locale,
    )
    expect(screen.getByPlaceholderText(reply)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.cancel })).toBeInTheDocument()
  })

  it.each([
    ['zh', '回复 @匿名', '回复 @匿名'],
    ['en', 'Reply to @Anonymous', 'Reply to @匿名'],
  ] as const)('in %s, replying to a comment without a nickname uses the translated fallback', (locale, nameless, literal) => {
    mockApi()
    const { unmount } = renderWithLanguage(
      <CommentForm target={{ kind: 'message' }} parentId={1} replyTo={null} onPosted={() => {}} />,
      locale,
    )
    expect(screen.getByPlaceholderText(nameless)).toBeInTheDocument()
    unmount()
    // 读者真的填了「匿名」：原样
    renderWithLanguage(<CommentForm target={{ kind: 'message' }} parentId={1} replyTo="匿名" onPosted={() => {}} />, locale)
    expect(screen.getByPlaceholderText(literal)).toBeInTheDocument()
  })

  it('keeps the typed content and shows a slow-down hint on 429', async () => {
    mockApi({ 'POST /api/public/messages': () => fail(429, '操作太频繁') })
    const onPosted = vi.fn()
    renderWithLanguage(<CommentForm target={{ kind: 'message' }} onPosted={onPosted} />)
    fillAndSubmit()
    expect(await screen.findByRole('alert')).toHaveTextContent('发得太频繁了，请稍后再试')
    expect(onPosted).not.toHaveBeenCalled()
    // 内容保留，方便稍后重试
    expect(screen.getByLabelText('内容')).toHaveValue('写得好')
  })

  // 服务器的 msg 只有中文（403 还故意不说原因），界面一律按状态码显示自己的文案
  it.each([
    [403, 'zh', '提交失败，请稍后再试或联系博主'],
    [403, 'en', "Couldn't post this. Please try again later or contact the author."],
    [400, 'zh', '提交失败，请检查填写的内容后重试'],
    [400, 'en', "Couldn't post this. Please check what you entered and try again."],
  ] as const)('shows its own text instead of the server message on %i in %s', async (status, locale, expected) => {
    const serverMsg = status === 403 ? '暂时无法发表' : '邮箱格式不正确'
    mockApi({ 'POST /api/public/messages': () => fail(status, serverMsg) })
    renderWithLanguage(<CommentForm target={{ kind: 'message' }} onPosted={() => {}} />, locale)
    fillAndSubmit(locale)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(expected)
    expect(alert).not.toHaveTextContent(serverMsg)
  })
})
