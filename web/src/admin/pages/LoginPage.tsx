import { ArrowLeftOutlined, LockOutlined, ReloadOutlined, SafetyOutlined, UserOutlined } from '@ant-design/icons'
import { Alert, Button, Checkbox, Form, Input, type InputRef } from 'antd'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import hero from '../../public/assets/hero.jpg'
import { readStorage, removeStorage, writeStorage } from '../../shared/storage'
import ThemeToggle from '../../shared/ThemeToggle'
import { getToken, setToken } from '../../shared/token'
import Wave from '../../shared/Wave'
import { adminApi, errorText, type Captcha } from '../api'
import Brand from '../components/Brand'
import { safeRedirect } from '../redirect'

const REMEMBER_KEY = 'zacblog_admin_username'

interface LoginForm {
  username: string
  password: string
  captchaCode: string
  rememberMe: boolean
}

/** 登录页（设计稿方案 A）：铺满前台首页的大图和波浪，中间一张玻璃卡片放表单 */
export default function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form] = Form.useForm<LoginForm>()
  const passwordRef = useRef<InputRef>(null)
  const [captcha, setCaptcha] = useState<Captcha | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 登录失败后：密码和验证码框标红，直到重新输入；新验证码真的换好了才提示“已换一张”
  const [failed, setFailed] = useState(false)
  const [renewed, setRenewed] = useState(false)
  const redirect = safeRedirect(params.get('redirect'))

  /** 换一张验证码并清空输入；失败时返回错误文案 */
  const loadCaptcha = useCallback(async (): Promise<string | null> => {
    form.setFieldValue('captchaCode', '')
    try {
      setCaptcha(await adminApi.captcha())
      return null
    } catch (err) {
      // 旧的验证码已经不能用了
      setCaptcha(null)
      return errorText(err)
    }
  }, [form])

  // 打开页面时取第一张验证码
  useEffect(() => {
    let alive = true
    adminApi.captcha().then(
      (c) => alive && setCaptcha(c),
      (err) => alive && setError(errorText(err)),
    )
    return () => {
      alive = false
    }
  }, [])

  if (getToken()) return <Navigate to={redirect} replace />

  const refreshByClick = async () => {
    setRenewed(false)
    const err = await loadCaptcha()
    if (err) setError(err)
  }

  const onFinish = async (values: LoginForm) => {
    if (!captcha) {
      setError('验证码还没加载出来，请点验证码图片重试')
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
      setError(errorText(err))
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

  return (
    <div className="admin-login" style={{ backgroundImage: `url(${hero})` }}>
      <div className="admin-login-top">
        <Link to="/" className="admin-glass-pill">
          <ArrowLeftOutlined aria-hidden="true" />
          回到博客
        </Link>
        <ThemeToggle className="admin-glass-pill round" />
      </div>
      <div className="admin-login-word" aria-hidden="true">
        Zac Blog
      </div>
      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <div className="admin-login-head">
          <div className="brand">
            <Brand />
          </div>
          <h1 id="admin-login-title">登录后台</h1>
          <p className="admin-login-lead">只有博主能登录。读者不需要账号。</p>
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
          {error && (
            <Alert
              className="admin-login-alert"
              type="error"
              showIcon
              role="alert"
              message={
                <>
                  <span>{error}</span>
                  {renewed && (
                    <span className="admin-login-renewed">
                      {/[。！？.!?]$/.test(error) ? '' : '。'}验证码已换一张。
                    </span>
                  )}
                </>
              }
            />
          )}
          <Form.Item name="username" rules={[{ required: true, whitespace: true, message: '请输入您的账号' }]}>
            <Input prefix={<UserOutlined />} placeholder="账号" autoComplete="username" aria-label="账号" />
          </Form.Item>
          <Form.Item name="password" rules={[{ required: true, message: '请输入您的密码' }]}>
            <Input.Password
              ref={passwordRef}
              prefix={<LockOutlined />}
              placeholder="密码"
              autoComplete="current-password"
              aria-label="密码"
              status={invalid}
            />
          </Form.Item>
          <Form.Item extra="看不清？点图换一张">
            <div className="admin-captcha-row">
              <Form.Item
                name="captchaCode"
                noStyle
                rules={[{ required: true, whitespace: true, message: '请输入验证码' }]}
              >
                <Input
                  prefix={<SafetyOutlined />}
                  placeholder="验证码"
                  autoComplete="off"
                  aria-label="验证码"
                  status={invalid}
                />
              </Form.Item>
              <button
                type="button"
                // 换图后闪一下，提示验证码已经换了
                key={captcha?.captchaId ?? 'none'}
                className={`admin-captcha-img${renewed ? ' fresh' : ''}`}
                onClick={refreshByClick}
                aria-label="换一张验证码"
                title="看不清？点图换一张"
              >
                {captcha && <img src={captcha.image} alt="验证码" />}
                <ReloadOutlined className="admin-captcha-refresh" />
              </button>
            </div>
          </Form.Item>
          <Form.Item name="rememberMe" valuePropName="checked">
            <Checkbox>记住我</Checkbox>
          </Form.Item>
          <Form.Item className="admin-login-submit">
            <Button type="primary" htmlType="submit" block loading={loading}>
              {loading ? '登录中…' : '登录'}
            </Button>
          </Form.Item>
        </Form>
      </section>
      <Wave fade={false} />
      <div className="admin-login-copy">Copyright © 2023-{new Date().getFullYear()} Zac。随笔、笔记与代码。</div>
    </div>
  )
}
