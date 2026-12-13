import { useSyncExternalStore } from 'react'

/** 和 admin.css 里的断点一致：不超过这个宽度时侧栏变成抽屉 */
export const NARROW_QUERY = '(max-width: 768px)'

function query(): MediaQueryList | null {
  try {
    return typeof window.matchMedia === 'function' ? window.matchMedia(NARROW_QUERY) : null
  } catch {
    return null
  }
}

function subscribe(onChange: () => void): () => void {
  const mql = query()
  if (!mql) return () => {}
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }
  mql.addListener?.(onChange)
  return () => mql.removeListener?.(onChange)
}

/** 窗口是否是窄屏（手机）；跟着窗口大小变化 */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => query()?.matches ?? false,
    () => false,
  )
}
