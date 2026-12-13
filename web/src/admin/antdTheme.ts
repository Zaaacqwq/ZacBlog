import { theme, type ThemeConfig } from 'antd'
import type { ResolvedTheme } from '../shared/theme'

/**
 * antd 的主题从 shared/tokens.css 读出来，不在这里另写一套颜色：
 * readCssTokens 取某一主题下 CSS 变量的实际值，buildAntdTheme 把它们映射成 ConfigProvider 的 token。
 * 读不到的变量（例如测试环境没有加载 CSS）直接省略，antd 用自己的默认值。
 */
export const TOKEN_NAMES = [
  'font-sans',
  'font-mono',
  'radius-card',
  'radius-control',
  'radius-pill',
  'control-height',
  'control-height-lg',
  'control-height-sm',
  'ink',
  'ink-soft',
  'ink-muted',
  'ink-faint',
  'line',
  'line-strong',
  'card',
  'chip',
  'chip-hover',
  'chip-active',
  'accent',
  'page-bg',
  'btn-bg',
  'md-link',
  'input-bg',
  'input-focus-line',
  'input-focus-bg',
  'error-bg',
  'error-ink',
  'success-bg',
  'success-ink',
  'warn-bg',
  'warn-ink',
  'badge-bg',
  'badge-ink',
  'elevated',
] as const

export type TokenName = (typeof TOKEN_NAMES)[number]
export type CssTokens = Partial<Record<TokenName, string>>

/** 按名字读 CSS 变量的值（不带 --），读不到返回空串 */
export type TokenReader = (name: TokenName) => string

export function tokensFrom(read: TokenReader): CssTokens {
  const out: CssTokens = {}
  for (const name of TOKEN_NAMES) {
    const value = read(name).trim()
    if (value) out[name] = value
  }
  return out
}

/**
 * 读取某一主题下的变量值。不能直接读 <html>：主题切换时 AdminRoot 先于 ThemeProvider 改写 data-theme 重新渲染，
 * 所以放一个带 data-theme 的隐藏元素，取它的计算样式（tokens.css 的浅色也写在 [data-theme='light'] 上）。
 */
export function readCssTokens(resolved: ResolvedTheme, doc: Document = document): CssTokens {
  const probe = doc.createElement('div')
  probe.dataset.theme = resolved
  probe.hidden = true
  doc.body.appendChild(probe)
  try {
    const style = doc.defaultView?.getComputedStyle(probe)
    return tokensFrom((name) => style?.getPropertyValue(`--${name}`) ?? '')
  } finally {
    probe.remove()
  }
}

const px = (value: string | undefined): number | undefined => {
  if (!value) return undefined
  const n = Number.parseFloat(value)
  return Number.isFinite(n) ? n : undefined
}

/** 去掉值为 undefined 的键：传 undefined 给 antd 会盖掉它的默认值 */
function compact<T extends object>(obj: T): T {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const inner = compact(v)
      if (Object.keys(inner).length > 0) out[k] = inner
    } else {
      out[k] = v
    }
  }
  return out as T
}

export function buildAntdTheme(t: CssTokens, resolved: ResolvedTheme): ThemeConfig {
  const radius = px(t['radius-control'])
  const pill = px(t['radius-pill'])
  // 前台的“输入框”：灰底、细边框，聚焦时变成白底（深色下是更亮一层）
  const field = {
    colorBgContainer: t['input-bg'],
    hoverBg: t['input-bg'],
    activeBg: t['input-focus-bg'],
    colorBorder: t.line,
    hoverBorderColor: t['input-focus-line'],
    activeBorderColor: t['input-focus-line'],
    activeShadow: 'none',
  }
  // 状态标签：前台 .pill 的样子，颜色用成功 / 警告 / 错误三组变量
  const pills = {
    colorSuccess: t['success-ink'],
    colorSuccessBg: t['success-bg'],
    colorSuccessBorder: 'transparent',
    colorWarning: t['warn-ink'],
    colorWarningBg: t['warn-bg'],
    colorWarningBorder: 'transparent',
    colorError: t['error-ink'],
    colorErrorBg: t['error-bg'],
    colorErrorBorder: 'transparent',
  }

  return compact<ThemeConfig>({
    algorithm: resolved === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      // 主色是前台的墨色（深色下是浅色），按钮上的字用对应的反色
      colorPrimary: t['badge-bg'],
      colorLink: t['md-link'],
      colorText: t.ink,
      colorTextHeading: t.ink,
      colorTextSecondary: t['ink-soft'],
      colorTextTertiary: t['ink-muted'],
      colorTextQuaternary: t['ink-faint'],
      colorTextPlaceholder: t['ink-faint'],
      colorTextDescription: t['ink-muted'],
      colorBorder: t['line-strong'],
      colorBorderSecondary: t.line,
      colorSplit: t.line,
      colorBgLayout: t['page-bg'],
      colorBgContainer: t.elevated,
      colorBgElevated: t.elevated,
      colorFillAlter: t.chip,
      colorBgTextHover: t.chip,
      colorBgTextActive: t['chip-active'],
      controlItemBgHover: t.chip,
      controlItemBgActive: t['chip-active'],
      controlItemBgActiveHover: t['chip-active'],
      colorError: t['error-ink'],
      colorErrorBg: t['error-bg'],
      colorSuccess: t['success-ink'],
      colorSuccessBg: t['success-bg'],
      colorWarning: t['warn-ink'],
      colorWarningBg: t['warn-bg'],
      fontFamily: t['font-sans'],
      fontFamilyCode: t['font-mono'],
      borderRadius: radius,
      borderRadiusLG: radius,
      borderRadiusSM: radius === undefined ? undefined : Math.round(radius / 2),
      controlHeight: px(t['control-height']),
      controlHeightLG: px(t['control-height-lg']),
      controlHeightSM: px(t['control-height-sm']),
    },
    components: {
      // 墨色胶囊主按钮；普通按钮是前台 .btn 的浅灰胶囊。悬停的透明度在 admin.css
      Button: {
        borderRadius: pill,
        borderRadiusLG: pill,
        borderRadiusSM: pill,
        primaryColor: t['badge-ink'],
        colorPrimaryHover: t['badge-bg'],
        colorPrimaryActive: t['badge-bg'],
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        defaultBg: t['btn-bg'],
        defaultColor: t.ink,
        defaultBorderColor: t['line-strong'],
        defaultHoverBg: t.accent,
        defaultHoverColor: t.ink,
        defaultHoverBorderColor: t['line-strong'],
        defaultActiveBg: t['chip-active'],
        defaultActiveColor: t.ink,
        defaultActiveBorderColor: t['line-strong'],
        textHoverBg: t.chip,
      },
      Input: field,
      InputNumber: field,
      DatePicker: field,
      Select: {
        selectorBg: t['input-bg'],
        colorBorder: t.line,
        hoverBorderColor: t['input-focus-line'],
        activeBorderColor: t['input-focus-line'],
        activeOutlineColor: 'transparent',
        optionSelectedBg: t['chip-active'],
        optionSelectedColor: t.ink,
        optionActiveBg: t.chip,
        multipleItemBg: t['chip-active'],
      },
      // 勾选框、单选、开关选中时是墨色，里面的勾 / 点用反色，深色下也看得见
      Checkbox: { colorWhite: t['badge-ink'], colorPrimaryHover: t['badge-bg'] },
      Radio: { colorWhite: t['badge-ink'], colorPrimaryHover: t['badge-bg'] },
      Switch: {
        colorPrimaryHover: t['badge-bg'],
        handleBg: t.elevated,
        colorTextQuaternary: t.accent,
        colorTextTertiary: t['chip-active'],
      },
      Segmented: {
        trackBg: t.chip,
        itemColor: t['ink-soft'],
        itemHoverColor: t.ink,
        itemHoverBg: 'transparent',
        itemSelectedBg: t.card,
        itemSelectedColor: t.ink,
        borderRadius: pill,
        borderRadiusSM: pill,
      },
      Tag: {
        colorBorder: 'transparent',
        defaultBg: t.chip,
        defaultColor: t['ink-soft'],
        borderRadiusSM: pill,
        ...pills,
      },
      Alert: { colorErrorBorder: 'transparent', colorSuccessBorder: 'transparent', colorWarningBorder: 'transparent' },
      Table: {
        colorBgContainer: 'transparent',
        headerBg: 'transparent',
        headerColor: t['ink-muted'],
        headerSplitColor: 'transparent',
        borderColor: t.line,
        rowHoverBg: t.chip,
        cellPaddingBlock: 14,
        cellPaddingInline: 12,
      },
      Pagination: { itemActiveBg: t['chip-active'], colorPrimary: t.ink, colorPrimaryHover: t.ink, itemBg: t.chip },
      Menu: {
        itemBg: 'transparent',
        subMenuItemBg: 'transparent',
        itemColor: t['ink-soft'],
        itemHoverColor: t.ink,
        itemHoverBg: t.chip,
        itemSelectedBg: t.accent,
        itemSelectedColor: t.ink,
        itemActiveBg: t['chip-active'],
        itemBorderRadius: radius,
        itemHeight: 44,
        itemMarginInline: 0,
        itemMarginBlock: 2,
        iconSize: 17,
        collapsedIconSize: 17,
        activeBarBorderWidth: 0,
        // 侧栏折叠后 76px 宽，减去左右内边距和边框
        collapsedWidth: 50,
      },
      Breadcrumb: {
        itemColor: t['ink-muted'],
        linkColor: t['ink-muted'],
        linkHoverColor: t.ink,
        lastItemColor: t.ink,
        separatorColor: t['ink-faint'],
      },
      Tabs: {
        inkBarColor: t.ink,
        itemColor: t['ink-soft'],
        itemHoverColor: t.ink,
        itemSelectedColor: t.ink,
        itemActiveColor: t.ink,
      },
      Modal: { borderRadiusLG: px(t['radius-card']), contentBg: t.elevated, headerBg: t.elevated },
    },
  })
}
