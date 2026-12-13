import { theme } from 'antd'
import { readFileSync } from 'node:fs'
import { TOKEN_NAMES, buildAntdTheme, readCssTokens, tokensFrom } from './antdTheme'

// 测试环境不处理 CSS，直接读源文件
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const tokensCss = read('../shared/tokens.css')
const publicCss = read('../public/public.css')
const adminCss = read('./admin.css')

/** 一段 CSS 里定义的变量名 */
function definedVars(css: string): string[] {
  return Array.from(css.matchAll(/(--[\w-]+)\s*:/g), (m) => m[1])
}

describe('shared tokens are the one source', () => {
  let style: HTMLStyleElement
  beforeEach(() => {
    style = document.createElement('style')
    style.textContent = tokensCss
    document.head.appendChild(style)
  })
  afterEach(() => style.remove())

  it('reads the light and dark values of tokens.css regardless of the current page theme', () => {
    document.documentElement.dataset.theme = 'dark'
    const light = readCssTokens('light')
    const dark = readCssTokens('dark')
    // 和 public.css 原来的值一致（ZB-12 的浅色 / 深色）
    expect(light.ink).toBe('#1d2433')
    expect(dark.ink).toBe('#e6e9ef')
    expect(light['page-bg']).toBe('#ffffff')
    expect(dark['page-bg']).toBe('#0f1218')
    expect(light['radius-control']).toBe('14px')
    expect(light['font-sans']).toContain('Avenir Next')
    // 读完把探测用的元素拿掉
    expect(document.querySelectorAll('body > [data-theme]')).toHaveLength(0)
  })

  it('defines every token the antd theme reads, and the colour ones again for dark', () => {
    const [light, dark] = tokensCss.split("[data-theme='dark'] {")
    const lightVars = definedVars(light)
    const darkVars = definedVars(dark)
    for (const name of TOKEN_NAMES) expect(lightVars).toContain(`--${name}`)
    for (const name of TOKEN_NAMES.filter((n) => !/^(font|radius|control)-/.test(n))) {
      expect(darkVars).toContain(`--${name}`)
    }
  })

  it('public.css and admin.css only use the tokens, they do not define their own copies', () => {
    const tokenVars = new Set(definedVars(tokensCss))
    for (const css of [publicCss, adminCss]) {
      const own = definedVars(css).filter((v) => tokenVars.has(v))
      expect(own).toEqual([])
    }
    // 后台不再有自己的一套 --admin-ink / --admin-surface 之类的颜色
    expect(definedVars(adminCss).filter((v) => !v.startsWith('--admin-chart') && !v.startsWith('--sidebar'))).toEqual(
      [],
    )
    // RuoYi 的蓝色主按钮不在了
    expect(adminCss.toLowerCase()).not.toContain('#409eff')
  })
})

describe('buildAntdTheme', () => {
  const tokens = tokensFrom(
    (name) =>
      ({
        'badge-bg': '#1d2433',
        'badge-ink': '#ffffff',
        ink: '#1d2433',
        'input-bg': '#f4f5f6',
        'radius-control': '14px',
        'radius-pill': '999px',
        'control-height': '38px',
        'font-sans': "'Avenir Next', sans-serif",
        elevated: '#ffffff',
      })[name as string] ?? '',
  )

  it('maps the CSS values to antd tokens: ink primary, pill buttons, grey inputs', () => {
    const config = buildAntdTheme(tokens, 'light')
    expect(config.algorithm).toBe(theme.defaultAlgorithm)
    expect(config.token).toMatchObject({
      colorPrimary: '#1d2433',
      colorText: '#1d2433',
      borderRadius: 14,
      controlHeight: 38,
      fontFamily: "'Avenir Next', sans-serif",
      colorBgElevated: '#ffffff',
    })
    expect(config.components?.Button).toMatchObject({ borderRadius: 999, primaryColor: '#ffffff' })
    expect(config.components?.Input).toMatchObject({ colorBgContainer: '#f4f5f6' })
  })

  it('uses the dark algorithm for the dark theme', () => {
    expect(buildAntdTheme(tokens, 'dark').algorithm).toBe(theme.darkAlgorithm)
  })

  it('leaves out values it could not read so antd keeps its defaults', () => {
    const config = buildAntdTheme({}, 'light')
    expect(config.token).toBeUndefined()
    expect(Object.values(config.components?.Button ?? {})).not.toContain(undefined)
    expect(config.components?.Button).not.toHaveProperty('primaryColor')
  })
})
