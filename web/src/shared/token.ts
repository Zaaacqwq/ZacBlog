import { readStorage, removeStorage, writeStorage } from './storage'

const TOKEN_KEY = 'zacblog_admin_token'

/** 存储不可用时读不到 token，按匿名访问处理 */
export function getToken(): string | null {
  return readStorage(TOKEN_KEY)
}

export function setToken(token: string): void {
  writeStorage(TOKEN_KEY, token)
}

export function clearToken(): void {
  removeStorage(TOKEN_KEY)
}
