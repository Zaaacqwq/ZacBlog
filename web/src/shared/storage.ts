// localStorage 在隐私模式或被浏览器策略禁用时，访问属性本身或 getItem/setItem 都可能抛错。
// 这里统一吞掉：读不到当作没有，写不进去就算了，页面照常工作。

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // 存储不可用：不记住
  }
}

export function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // 存储不可用：本来也没存
  }
}
