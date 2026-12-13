import { Form } from 'antd'
import { useEffect } from 'react'
import { useLanguage } from '../../shared/language'

/**
 * 放在 <Form> 里：切换中 / EN 时，已经显示出来的校验提示换成新语言。
 * 只重新校验现在有错的字段，输入的内容和没碰过的字段都不动（不会凭空冒出“必填”提示）。
 */
export default function RevalidateOnLocale() {
  const form = Form.useFormInstance()
  const { locale } = useLanguage()
  useEffect(() => {
    const withErrors = form
      .getFieldsError()
      .filter((f) => f.errors.length > 0)
      .map((f) => f.name)
    if (withErrors.length > 0) form.validateFields(withErrors).catch(() => {})
  }, [form, locale])
  return null
}
