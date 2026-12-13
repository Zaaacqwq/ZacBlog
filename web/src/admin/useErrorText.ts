import { useCallback } from 'react'
import { errorText } from './api'
import { useLatestLocale } from './i18n'

/** 组件里用的 errorText：函数引用不变，按调用那一刻的语言出文字（请求途中切换了语言也用新语言） */
export function useErrorText(): (err: unknown) => string {
  const locale = useLatestLocale()
  return useCallback((err: unknown) => errorText(err, locale()), [locale])
}
