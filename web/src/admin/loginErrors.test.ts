import { ApiError } from '../shared/api'
import { translations } from '../shared/translations'
import { errorText } from './api'
import { loginErrorText } from './loginErrors'

const zh = translations.zh.admin.login.errors
const en = translations.en.admin.login.errors

describe('loginErrorText', () => {
  it.each([
    ['wrong or expired captcha', new ApiError(400, 400, '验证码错误或已过期'), '验证码错误或已过期', 'Wrong or expired captcha.'],
    ['wrong password', new ApiError(401, 401, '用户名或密码错误'), '用户名或密码错误', 'Wrong username or password.'],
    [
      'rate limit with Retry-After',
      new ApiError(429, 429, '请求太频繁，请稍后再试', 42),
      '操作太频繁，请 42 秒后再试',
      'Too many attempts. Please try again in 42 seconds.',
    ],
    [
      'rate limit without Retry-After',
      new ApiError(429, 429, '请求太频繁，请稍后再试'),
      '操作太频繁，请稍后再试',
      'Too many attempts. Please try again later.',
    ],
    ['network failure', new TypeError('Failed to fetch'), '网络错误，请稍后再试', 'Network error. Please try again later.'],
    ['server error', new ApiError(500, 500, '服务器内部错误'), '登录失败，请稍后再试', 'Sign-in failed. Please try again later.'],
  ])('maps a %s by status, never showing the server message in English', (_, err, zhText, enText) => {
    expect(loginErrorText(err, zh)).toBe(zhText)
    expect(loginErrorText(err, en)).toBe(enText)
    expect(loginErrorText(err, en)).not.toMatch(/[\u4e00-\u9fff]/)
  })

  it('reads in Chinese exactly as the server / errorText did for the login errors', () => {
    for (const err of [
      new ApiError(400, 400, '验证码错误或已过期'),
      new ApiError(401, 401, '用户名或密码错误'),
      new ApiError(429, 429, '请求太频繁，请稍后再试', 7),
      new ApiError(429, 429, '请求太频繁，请稍后再试'),
      new TypeError('Failed to fetch'),
    ]) {
      expect(loginErrorText(err, zh)).toBe(errorText(err))
    }
  })
})

describe('errorText (rest of the admin) is unchanged', () => {
  it('still shows the server message and the old rate-limit / network text', () => {
    expect(errorText(new ApiError(400, 400, '分类名已存在'))).toBe('分类名已存在')
    expect(errorText(new ApiError(500, 500, ''))).toBe('请求失败（500）')
    expect(errorText(new ApiError(429, 429, 'x', 42))).toBe('操作太频繁，请 42 秒后再试')
    expect(errorText(new ApiError(429, 429, 'x'))).toBe('操作太频繁，请稍后再试')
    expect(errorText(new TypeError('Failed to fetch'))).toBe('网络错误，请稍后再试')
  })
})
