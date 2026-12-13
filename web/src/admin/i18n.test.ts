import { ApiError } from '../shared/api'
import { translations } from '../shared/translations'
import { errorText } from './api'
import { SERVER_MESSAGES_EN, adminTranslations, translateServerMessage, type AdminMessages } from './i18n'
import { pageInfoFor, titleFor } from './menu'

const CJK = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/

/** 把文案表摊平成 [路径, 文字]；函数用一个中文参数调用，参数本身是用户内容，检查前去掉 */
const USER = '用户内容'
function strings(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  if (typeof value === 'function') {
    const out = (value as (...args: unknown[]) => unknown)(USER, USER)
    return strings(typeof out === 'string' ? out.split(USER).join('') : out, path)
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k))
  }
  return []
}

describe('admin translations', () => {
  it('has the same keys and no empty strings in both languages', () => {
    const keys = (t: AdminMessages) => strings(t).map(([path]) => path)
    expect(keys(adminTranslations.en)).toEqual(keys(adminTranslations.zh))
    for (const locale of ['zh', 'en'] as const) {
      expect(strings(adminTranslations[locale]).filter(([, s]) => !s.trim())).toEqual([])
    }
  })

  it('has no Chinese left in English', () => {
    expect(strings(adminTranslations.en).filter(([, s]) => CJK.test(s))).toEqual([])
  })

  it('puts user content into sentences unchanged', () => {
    const { en, zh } = adminTranslations
    expect(en.articles.confirmDelete('我的第一篇')).toBe('Delete the article “我的第一篇”?')
    expect(zh.articles.confirmDelete('我的第一篇')).toBe('确认删除文章「我的第一篇」？')
    expect(en.named.tags.confirmDelete('随想')).toBe('Delete the tag “随想”?')
    expect(en.comments.replyTo('匿名')).toBe('Reply to @匿名: ')
    expect(zh.comments.replyTo('匿名')).toBe('回复 @匿名：')
    expect(en.comments.replyTitle('小明')).toBe('Reply to 小明')
    expect(en.upload.uploaded('图片.png')).toBe('Uploaded 图片.png')
    expect(en.common.removeAttachment('附件.pdf')).toBe('Remove attachment 附件.pdf')
  })

  it('counts in English with singular and plural', () => {
    const { en, zh } = adminTranslations
    expect(en.common.total(1)).toBe('1 item in total')
    expect(en.common.total(12)).toBe('12 items in total')
    expect(zh.common.total(12)).toBe('共 12 条')
    expect(en.comments.deletedWithReplies(3)).toBe('Deleted 3 items (including replies)')
    expect(zh.comments.deletedWithReplies(3)).toBe('已删除 3 条（含回复）')
  })
})

describe('menu titles', () => {
  it.each([
    ['/admin', 'Dashboard', '首页', 'Overview', '概览'],
    ['/admin/articles', 'Articles', '文章', 'Content', '内容'],
    ['/admin/articles/new', 'New article', '新建文章', 'Content', '内容'],
    ['/admin/articles/7/edit', 'Edit article', '编辑文章', 'Content', '内容'],
    ['/admin/categories', 'Categories', '分类', 'Content', '内容'],
    ['/admin/tags', 'Tags', '标签', 'Content', '内容'],
    ['/admin/comments', 'Comments', '评论', 'Engagement', '互动'],
    ['/admin/messages', 'Messages', '留言', 'Engagement', '互动'],
    ['/admin/readers', 'Readers', '读者管理', 'Engagement', '互动'],
    ['/admin/notices', 'Notices', '通知公告', 'Site', '站点'],
    ['/admin/files/', 'Files', '文件', 'Site', '站点'],
    ['/admin/profile', 'Profile', '个人中心', 'Overview', '概览'],
  ])('%s is %s / %s', (path, en, zh, groupEn, groupZh) => {
    expect(titleFor(path, 'en')).toBe(en)
    expect(titleFor(path, 'zh')).toBe(zh)
    expect(pageInfoFor(path, 'en')).toMatchObject({ title: en, group: groupEn })
    expect(pageInfoFor(path, 'zh')).toMatchObject({ title: zh, group: groupZh })
    expect(pageInfoFor(path, 'en').lead).not.toMatch(CJK)
  })

  it('has no title for an unknown address', () => {
    expect(titleFor('/admin/nope', 'en')).toBeNull()
    expect(pageInfoFor('/admin/nope', 'en')).toEqual({ group: null, title: null, lead: null })
  })
})

describe('errorText in English', () => {
  it.each(Object.entries(SERVER_MESSAGES_EN))('translates the server message “%s”', (zh, en) => {
    expect(errorText(new ApiError(400, 400, zh), 'en')).toBe(en)
    expect(en).not.toMatch(CJK)
    // 中文界面照旧显示服务器原文
    expect(errorText(new ApiError(400, 400, zh), 'zh')).toBe(zh)
    expect(errorText(new ApiError(400, 400, zh))).toBe(zh)
  })

  it.each([
    ['status 只能是 published 或 draft', 'status must be published or draft'],
    ['status 只能是 normal 或 closed', 'status must be normal or closed'],
    ['contentType 只能是 markdown 或 html', 'contentType must be markdown or html'],
    ['ip 不能为空', 'ip must not be empty'],
    ['keyword 不能为空', 'keyword must not be empty'],
    ['title 个数必须在0和50之间', 'title size must be between 0 and 50'],
    ['website 必须是 http(s) 地址', 'website must be an http(s) URL'],
  ])('translates the field message “%s”, keeping the field name', (zh, en) => {
    expect(errorText(new ApiError(400, 400, zh), 'en')).toBe(en)
    expect(errorText(new ApiError(400, 400, zh), 'zh')).toBe(zh)
  })

  it.each(['分类名已存在了吗', 'title 奇怪的新说明', 'Request Entity Too Large', '某个新加的中文错误'])(
    'shows a message it does not know unchanged: %s',
    (msg) => {
      expect(translateServerMessage(msg)).toBeNull()
      expect(errorText(new ApiError(400, 400, msg), 'en')).toBe(msg)
    },
  )

  it('has its own rate-limit, failure and network text', () => {
    expect(errorText(new ApiError(429, 429, '请求太频繁，请稍后再试', 42), 'en')).toBe(
      'Too many requests. Please try again in 42 seconds.',
    )
    expect(errorText(new ApiError(429, 429, '请求太频繁，请稍后再试', 1), 'en')).toBe(
      'Too many requests. Please try again in 1 second.',
    )
    expect(errorText(new ApiError(429, 429, '请求太频繁，请稍后再试'), 'en')).toBe(
      'Too many requests. Please try again later.',
    )
    expect(errorText(new ApiError(502, 502, ''), 'en')).toBe('Request failed (502)')
    expect(errorText(new TypeError('Failed to fetch'), 'en')).toBe('Network error. Please try again later.')
    // 中文不变（loginErrors.test.ts 也有一份）
    expect(errorText(new ApiError(429, 429, 'x', 42), 'zh')).toBe('操作太频繁，请 42 秒后再试')
    expect(errorText(new ApiError(502, 502, ''), 'zh')).toBe('请求失败（502）')
    expect(errorText(new TypeError('Failed to fetch'), 'zh')).toBe('网络错误，请稍后再试')
  })
})

describe('login page rate limit (ZB-15 plural)', () => {
  it('says “1 second”, not “1 seconds”', () => {
    const t = translations.en.admin.login.errors
    expect(t.tooFrequent(1)).toBe('Too many attempts. Please try again in 1 second.')
    expect(t.tooFrequent(42)).toBe('Too many attempts. Please try again in 42 seconds.')
  })
})
