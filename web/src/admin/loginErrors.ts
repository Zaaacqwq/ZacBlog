import { ApiError } from '../shared/api'
import type { LoginMessages } from '../shared/translations'

/**
 * 登录页的错误提示：按 HTTP 状态码给出当前语言的文案，不展示服务器返回的中文 msg（见 docs/api.md）。
 * 只给登录页用；后台其余页面仍走 api.ts 的 errorText。
 */
export function loginErrorText(err: unknown, t: LoginMessages['errors']): string {
  if (!(err instanceof ApiError)) return t.network
  switch (err.status) {
    case 400:
      return t.badCaptcha
    case 401:
      return t.badCredentials
    case 429:
      return t.tooFrequent(err.retryAfter)
    default:
      return t.failed
  }
}
