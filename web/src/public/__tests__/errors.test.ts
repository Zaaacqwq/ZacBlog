import { ApiError } from '../../shared/api'
import { describeError } from '../lib/errors'
import { translations } from '../../shared/translations'

// 服务器 msg 故意用和界面不同的语言，确认任何一种都不会原样透出去
const SERVER_MSG = 'server-only text 服务器原文'

describe('describeError', () => {
  it.each([
    [400, 'invalid'],
    [403, 'blocked'],
    [404, 'notFound'],
    [413, 'failed'],
    [429, 'tooFrequent'],
    [500, 'server'],
    [502, 'server'],
  ] as const)('maps HTTP %i to %s', (status, key) => {
    expect(describeError(new ApiError(status, status, SERVER_MSG))).toBe(key)
  })

  it('treats a failed fetch as a network error', () => {
    expect(describeError(new TypeError('Failed to fetch'))).toBe('network')
  })

  it.each(['zh', 'en'] as const)('has its own %s text for every case, never the server message', (locale) => {
    const statuses = [400, 403, 404, 413, 429, 500]
    const texts = [
      ...statuses.map((s) => translations[locale].errors[describeError(new ApiError(s, s, SERVER_MSG))]),
      translations[locale].errors[describeError(new TypeError('offline'))],
    ]
    for (const text of texts) {
      expect(text).toBeTruthy()
      expect(text).not.toContain(SERVER_MSG)
      // 中文界面的提示都含汉字，英文界面的都不含
      expect(/[一-鿿]/.test(text)).toBe(locale === 'zh')
    }
  })
})
