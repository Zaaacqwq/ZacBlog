import { ApiError } from '../../shared/api'
import type { ErrorKey } from '../../shared/translations'

/**
 * 把接口错误归成一种情况，由界面按当前语言显示自己的提示（docs/api.md 第 4 节）。
 * 不展示服务器的 msg：服务器只有中文，而且 403 的原因本来就不该透露。
 */
export function describeError(error: unknown): ErrorKey {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'tooFrequent'
    if (error.status === 403) return 'blocked'
    if (error.status === 404) return 'notFound'
    if (error.status >= 500) return 'server'
    if (error.status === 400) return 'invalid'
    return 'failed'
  }
  return 'network'
}
