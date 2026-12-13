import { App, Button, Form, Input } from 'antd'
import { useState } from 'react'
import { adminApi } from '../api'
import PageHeader from '../components/PageHeader'
import RevalidateOnLocale from '../components/RevalidateOnLocale'
import { useAdminT } from '../i18n'
import { useErrorText } from '../useErrorText'

interface PasswordForm {
  oldPassword: string
  newPassword: string
  confirmPassword: string
}

const utf8Bytes = (s: string) => new TextEncoder().encode(s).length

/** 个人中心只有修改密码（docs/api.md 6.3） */
export default function ProfilePage() {
  const { message } = App.useApp()
  const tAll = useAdminT()
  const t = tAll.profile
  const errorText = useErrorText()
  const [form] = Form.useForm<PasswordForm>()
  const [saving, setSaving] = useState(false)

  const onFinish = async (values: PasswordForm) => {
    setSaving(true)
    try {
      await adminApi.changePassword(values.oldPassword, values.newPassword)
      message.success(t.changed)
      form.resetFields()
    } catch (err) {
      message.error(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader />
      <section className="app-container" style={{ maxWidth: 560 }} aria-labelledby="profile-password">
        <h2 id="profile-password" className="admin-section-title">
          {t.changePassword}
        </h2>
        <Form form={form} layout="vertical" onFinish={onFinish}>
          <RevalidateOnLocale />
          <Form.Item
            name="oldPassword"
            label={t.oldPassword}
            rules={[{ required: true, message: t.oldPasswordRequired }]}
          >
            <Input.Password placeholder={t.oldPasswordPlaceholder} autoComplete="current-password" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label={t.newPassword}
            dependencies={['oldPassword']}
            rules={[
              { required: true, message: t.newPasswordRequired },
              { min: 6, max: 64, message: t.length },
              {
                validator: (_, v: string | undefined) =>
                  !v || utf8Bytes(v) <= 72 ? Promise.resolve() : Promise.reject(new Error(t.tooLong)),
              },
              ({ getFieldValue }) => ({
                validator: (_, v: string | undefined) =>
                  !v || v !== getFieldValue('oldPassword') ? Promise.resolve() : Promise.reject(new Error(t.sameAsOld)),
              }),
            ]}
          >
            <Input.Password placeholder={t.newPasswordPlaceholder} autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label={t.confirmPassword}
            dependencies={['newPassword']}
            rules={[
              { required: true, message: t.confirmPasswordRequired },
              ({ getFieldValue }) => ({
                validator: (_, v: string | undefined) =>
                  !v || v === getFieldValue('newPassword') ? Promise.resolve() : Promise.reject(new Error(t.mismatch)),
              }),
            ]}
          >
            <Input.Password placeholder={t.confirmPasswordPlaceholder} autoComplete="new-password" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={saving}>
              {tAll.common.save}
            </Button>
            <Button style={{ marginLeft: 8 }} onClick={() => form.resetFields()}>
              {tAll.common.reset}
            </Button>
          </Form.Item>
        </Form>
      </section>
    </>
  )
}
