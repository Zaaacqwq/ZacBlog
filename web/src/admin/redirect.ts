const BASE = 'http://zacblog.invalid'

/**
 * 登录后的跳转目标：只接受站内、规范化后仍在 /admin 下（且不是登录页本身）的地址，防止开放重定向。
 * 用 URL 解析，所以 //host、/\host、%2e%2e、反斜杠、制表符这类绕法都会先被还原再检查；合法地址保留查询参数和 #。
 */
export function safeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith('/')) return '/admin'
  let url: URL
  try {
    url = new URL(raw, BASE)
  } catch {
    return '/admin'
  }
  if (url.origin !== BASE) return '/admin'
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const inAdmin = path === '/admin' || path.startsWith('/admin/')
  const isLogin = path === '/admin/login' || path.startsWith('/admin/login/')
  if (!inAdmin || isLogin) return '/admin'
  return url.pathname + url.search + url.hash
}
