import { App, ConfigProvider } from 'antd'
// 用 es 目录下的 ESM 版本：antd/locale/zh_CN 是 CommonJS，经 Vite 转换后默认导出会多包一层，表格、分页、日期选择器会退回英文
import zhCN from 'antd/es/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { useMemo } from 'react'
import { Outlet } from 'react-router-dom'
import { useTheme } from '../shared/useTheme'
import './admin.css'
import { buildAntdTheme, readCssTokens } from './antdTheme'

dayjs.locale('zh-cn')

/**
 * 后台所有页面（含登录页）共用的 antd 主题和中文语言包。
 * 颜色、字体、圆角、控件高度都从 shared/tokens.css 读（和前台同一份），深浅色跟随前后台共用的主题选择。
 */
export default function AdminRoot() {
  const { resolved } = useTheme()
  const themeConfig = useMemo(() => buildAntdTheme(readCssTokens(resolved), resolved), [resolved])
  return (
    // 按钮文字照稿子写（“登录”“搜索”），不要 antd 在两个汉字之间自动加的空格
    <ConfigProvider locale={zhCN} theme={themeConfig} button={{ autoInsertSpace: false }}>
      <App className="admin-root">
        <Outlet />
      </App>
    </ConfigProvider>
  )
}
