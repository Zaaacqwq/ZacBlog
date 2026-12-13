import { safeRedirect } from './redirect'

describe('safeRedirect', () => {
  it.each([
    ['/admin', '/admin'],
    ['/admin/files', '/admin/files'],
    ['/admin/comments?reader=a%40example.com&pageNum=2', '/admin/comments?reader=a%40example.com&pageNum=2'],
    ['/admin/articles/3/edit#body', '/admin/articles/3/edit#body'],
  ])('keeps the admin address %s', (raw, expected) => {
    expect(safeRedirect(raw)).toBe(expected)
  })

  it.each([
    null,
    '',
    'admin',
    'https://evil.example/admin',
    '//evil.example/admin',
    '/\\evil.example/admin',
    '\\\\evil.example',
    '/\t/evil.example',
    '/adminx',
    '/admin.evil.example',
    '/admin/../',
    '/admin/%2e%2e/about',
    '/admin/..\\..\\posts/1',
    '/ADMIN',
    '/admin/login',
    '/admin/login?redirect=/admin',
    '/admin/./login',
    '/posts/1',
  ])('falls back to /admin for %s', (raw) => {
    expect(safeRedirect(raw)).toBe('/admin')
  })
})
