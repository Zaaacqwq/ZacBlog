import { ArrowLeftOutlined, LockOutlined, ReloadOutlined, SafetyOutlined, UserOutlined } from '@ant-design/icons'
import { Alert, Button, Checkbox, Form, Input, type InputRef } from 'antd'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import hero from '../../public/assets/hero.jpg'
import { useLanguage } from '../../shared/language'
import LanguageProvider from '../../shared/LanguageProvider'
import LanguageToggle from '../../shared/LanguageToggle'
import { readStorage, removeStorage, writeStorage } from '../../shared/storage'
import ThemeToggle from '../../shared/ThemeToggle'
import { getToken, setToken } from '../../shared/token'
import Wave from '../../shared/Wave'
import { adminApi, type Captcha } from '../api'
import Brand from '../components/Brand'
import { loginErrorText } from '../loginErrors'
import { safeRedirect } from '../redirect'

const REMEMBER_KEY = 'zacblog_admin_username'

interface LoginForm {
  username: string
  password: string
  captchaCode: string
  rememberMe: boolean
}

/**
 * 页面上的错误：存原因而不是文字，渲染时按当前语言生成，切换语言后已显示的提示也跟着换。
 * request 是接口抛出的错误（按状态码翻译，见 loginErrors.ts）。
 */
type LoginError = { kind: 'request'; err: unknown } | { kind: 'captchaNotLoaded' }

/**
 * 登录页（设计稿方案 A）：铺满前台首页的大图和波浪，中间一张玻璃卡片放表单。
 * 跟随前台的中 / EN 设置（zacblog_lang）；登录后的后台页面仍只有中文。
 */
export default function LoginPage() {
  return (
    <LanguageProvider>
      <LoginContent />
    </LanguageProvider>
  )
}

function LoginContent() {
  const { locale, t: messages } = useLanguage()
  const t = messages.admin.login
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form] = Form.useForm<LoginForm>()
  const passwordRef = useRef<InputRef>(null)
  const [captcha, setCaptcha] = useState<Captcha | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<LoginError | null>(null)
  // 登录失败后：密码和验证码框标红，直到重新输入；新验证码真的换好了才提示“已换一张”
  const [failed, setFailed] = useState(false)
  const [renewed, setRenewed] = useState(false)
  const redirect = safeRedirect(params.get('redirect'))

  /** 换一张验证码并清空输入；失败时返回错误 */
  const loadCaptcha = useCallback(async (): Promise<LoginError | null> => {
    form.setFieldValue('captchaCode', '')
    try {
      setCaptcha(await adminApi.captcha())
      return null
    } catch (err) {
      // 旧的验证码已经不能用了
      setCaptcha(null)
      return { kind: 'request', err }
    }
  }, [form])

  // 打开页面时取第一张验证码
  useEffect(() => {
    let alive = true
    adminApi.captcha().then(
      (c) => alive && setCaptcha(c),
      (err) => alive && setError({ kind: 'request', err }),
    )
    return () => {
      alive = false
    }
  }, [])

  // 切换语言：已经显示的必填提示换成新语言（只重校验有错的字段，输入不动）
  useEffect(() => {
    const withErrors = form
      .getFieldsError()
      .filter((f) => f.errors.length > 0)
      .map((f) => f.name)
    if (withErrors.length > 0) form.validateFields(withErrors).catch(() => {})
  }, [form, locale])

  if (getToken()) return <Navigate to={redirect} replace />

  const refreshByClick = async () => {
    setRenewed(false)
    const err = await loadCaptcha()
    if (err) setError(err)
  }

  const onFinish = async (values: LoginForm) => {
    if (!captcha) {
      setError({ kind: 'captchaNotLoaded' })
      return
    }
    setLoading(true)
    setError(null)
    setRenewed(false)
    try {
      const { token } = await adminApi.login({
        username: values.username.trim(),
        password: values.password,
        captchaId: captcha.captchaId,
        captchaCode: values.captchaCode.trim(),
      })
      if (values.rememberMe) writeStorage(REMEMBER_KEY, values.username.trim())
      else removeStorage(REMEMBER_KEY)
      setToken(token)
      navigate(redirect, { replace: true })
    } catch (err) {
      setError({ kind: 'request', err })
      setFailed(true)
      // 验证码只能用一次，失败后必须换一张；密码也清空重输
      form.setFieldValue('password', '')
      passwordRef.current?.focus()
      const captchaErr = await loadCaptcha()
      if (captchaErr) setError(captchaErr)
      else setRenewed(true)
    } finally {
      setLoading(false)
    }
  }

  const remembered = readStorage(REMEMBER_KEY)
  const invalid = failed ? 'error' : undefined
  const errorMessage =
    error && (error.kind === 'request' ? loginErrorText(error.err, t.errors) : t.captchaNotLoaded)

  return (
    <div className="admin-login" style={{ backgroundImage: `url(${hero})` }}>
      <div className="admin-login-top">
        <Link to="/" className="admin-glass-pill">
          <ArrowLeftOutlined aria-hidden="true" />
          {t.backToBlog}
        </Link>
        <div className="admin-login-tools">
          <LanguageToggle className="admin-glass-pill round" />
          <ThemeToggle className="admin-glass-pill round" labels={messages.theme} />
        </div>
      </div>
      <div className="admin-login-word" aria-hidden="true">
        Zac Blog
      </div>
      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <div className="admin-login-head">
          <div className="brand">
            <Brand sub={t.brandSub} />
          </div>
          <h1 id="admin-login-title">{t.title}</h1>
          <p className="admin-login-lead">{t.lead}</p>
        </div>
        <Form
          form={form}
          className="admin-login-form"
          size="large"
          onFinish={onFinish}
          onValuesChange={(changed: Partial<LoginForm>) => {
            if ('password' in changed || 'captchaCode' in changed) setFailed(false)
          }}
          initialValues={{ username: remembered ?? '', rememberMe: remembered !== null }}
        >
          {errorMessage && (
            <Alert
              className="admin-login-alert"
              type="error"
              showIcon
              role="alert"
              message={
                <>
                  <span>{errorMessage}</span>
                  {renewed && (
                    <span className="admin-login-renewed">
                      {t.renewedJoin(errorMessage)}
                      {t.captchaRenewed}
                    </span>
                  )}
                </>
              }
            />
          )}
          <Form.Item name="username" rules={[{ required: true, whitespace: true, message: t.usernameRequired }]}>
            <Input prefix={<UserOutlined />} placeholder={t.username} autoComplete="username" aria-label={t.username} />
          </Form.Item>
          <Form.Item name="password" rules={[{ required: true, message: t.passwordRequired }]}>
            <Input.Password
              ref={passwordRef}
              prefix={<LockOutlined />}
              placeholder={t.password}
              autoComplete="current-password"
              aria-label={t.password}
              status={invalid}
            />
          </Form.Item>
          <Form.Item extra={t.captchaHint}>
            <div className="admin-captcha-row">
              <Form.Item
                name="captchaCode"
                noStyle
                rules={[{ required: true, whitespace: true, message: t.captchaRequired }]}
              >
                <Input
                  prefix={<SafetyOutlined />}
                  placeholder={t.captcha}
                  autoComplete="off"
                  aria-label={t.captcha}
                  status={invalid}
                />
              </Form.Item>
              <button
                type="button"
                // 换图后闪一下，提示验证码已经换了
                key={captcha?.captchaId ?? 'none'}
                className={`admin-captcha-img${renewed ? ' fresh' : ''}`}
                onClick={refreshByClick}
                aria-label={t.refreshCaptcha}
                title={t.captchaHint}
              >
                {captcha && <img src={captcha.image} alt={t.captcha} />}
                <ReloadOutlined className="admin-captcha-refresh" />
              </button>
            </div>
          </Form.Item>
          <Form.Item name="rememberMe" valuePropName="checked">
            <Checkbox>{t.rememberMe}</Checkbox>
          </Form.Item>
          <Form.Item className="admin-login-submit">
            <Button type="primary" htmlType="submit" block loading={loading}>
              {loading ? t.submitting : t.submit}
            </Button>
          </Form.Item>
        </Form>
      </section>
      <Wave fade={false} />
      <div className="admin-login-copy">{messages.footer.copyright(new Date().getFullYear())}</div>
    </div>
  )
}
