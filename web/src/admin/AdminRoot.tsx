import { App, ConfigProvider } from 'antd'
// 用 es 目录下的 ESM 版本：antd/locale/zh_CN 是 CommonJS，经 Vite 转换后默认导出会多包一层，表格、分页、日期选择器会退回英文
import enUS from 'antd/es/locale/en_US'
import zhCN from 'antd/es/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { useMemo } from 'react'
import { Outlet } from 'react-router-dom'
import { useLanguage, type Locale } from '../shared/language'
import LanguageProvider from '../shared/LanguageProvider'
import { useTheme } from '../shared/useTheme'
import './admin.css'
import { buildAntdTheme, readCssTokens } from './antdTheme'

/** antd 语言包和 dayjs 语言，跟着中 / EN 一起换 */
const ANTD_LOCALE = { zh: zhCN, en: enUS } satisfies Record<Locale, unknown>
const DAYJS_LOCALE: Record<Locale, string> = { zh: 'zh-cn', en: 'en' }

/**
 * 后台所有页面（含登录页）共用的 antd 主题、语言包和中 / EN 选择。
 * 颜色、字体、圆角、控件高度都从 shared/tokens.css 读（和前台同一份），深浅色跟随前后台共用的主题选择；
 * 语言和前台共用 zacblog_lang，<html lang> 由 LanguageProvider 维护。
 */
export default function AdminRoot() {
  return (
    <LanguageProvider>
      <AdminConfig />
    </LanguageProvider>
  )
}

function AdminConfig() {
  const { resolved } = useTheme()
  const { locale } = useLanguage()
  const themeConfig = useMemo(() => buildAntdTheme(readCssTokens(resolved), resolved), [resolved])
  // dayjs 的全局语言要在子组件渲染（创建日期对象）之前换好，所以在渲染时同步设置；重复设置同一个值没有副作用
  const antdLocale = useMemo(() => {
    dayjs.locale(DAYJS_LOCALE[locale])
    return ANTD_LOCALE[locale]
  }, [locale])
  return (
    // 按钮文字照稿子写（“登录”“搜索”），不要 antd 在两个汉字之间自动加的空格
    <ConfigProvider locale={antdLocale} theme={themeConfig} button={{ autoInsertSpace: false }}>
      <App className="admin-root">
        <Outlet />
      </App>
    </ConfigProvider>
  )
}
