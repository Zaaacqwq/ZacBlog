import { UploadOutlined } from '@ant-design/icons'
import { App, Button, Upload } from 'antd'
import { useState } from 'react'
import { adminApi, type FileInfo } from '../api'
import { useAdminT } from '../i18n'
import { useErrorText } from '../useErrorText'

const MAX_SIZE = 10 * 1024 * 1024

/** 上传到 POST /admin/files，成功后回调 FileInfo；不传 children 时按钮文字是“上传文件” */
export default function FileUploadButton({
  onUploaded,
  accept,
  children,
  primary = false,
}: {
  onUploaded: (file: FileInfo) => void
  accept?: string
  children?: string
  /** 页面头部的主要操作用墨色主按钮 */
  primary?: boolean
}) {
  const { message } = App.useApp()
  const t = useAdminT().upload
  const errorText = useErrorText()
  const [busy, setBusy] = useState(false)
  return (
    <Upload
      accept={accept}
      showUploadList={false}
      beforeUpload={(file) => {
        if (file.size > MAX_SIZE) {
          message.error(t.tooLarge)
          return Upload.LIST_IGNORE
        }
        setBusy(true)
        adminApi
          .uploadFile(file)
          .then((info) => {
            message.success(t.uploaded(info.name))
            onUploaded(info)
          })
          .catch((err) => message.error(errorText(err)))
          .finally(() => setBusy(false))
        return false
      }}
    >
      <Button type={primary ? 'primary' : 'default'} icon={<UploadOutlined />} loading={busy}>
        {children ?? t.button}
      </Button>
    </Upload>
  )
}
