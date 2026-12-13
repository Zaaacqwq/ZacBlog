import { DeleteOutlined, PaperClipOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Button, Form, Input, Modal, Popconfirm, Radio, Space, Table, Tag } from 'antd'
import { useState } from 'react'
import { adminApi, fileUrl, formatTime, type FileInfo, type Notice, type NoticeBody } from '../api'
import FileUploadButton from '../components/FileUploadButton'
import PageHeader from '../components/PageHeader'
import RevalidateOnLocale from '../components/RevalidateOnLocale'
import { sanitize } from '../components/markdown'
import { useAdminT } from '../i18n'
import { useErrorText } from '../useErrorText'
import { usePaged } from '../usePaged'

const fetchNotices = adminApi.notices

export default function NoticePage() {
  const { message } = App.useApp()
  const tAll = useAdminT()
  const t = tAll.notices
  const errorText = useErrorText()
  const table = usePaged<Notice>(fetchNotices)
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [files, setFiles] = useState<FileInfo[]>([])
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm<Omit<NoticeBody, 'fileIds'>>()
  const content = Form.useWatch('content', form) ?? ''

  const open = async (id: number | 'new') => {
    form.resetFields()
    setFiles([])
    if (id === 'new') {
      form.setFieldsValue({ title: '', content: '', status: 'normal' })
      setEditing('new')
      return
    }
    try {
      const n = await adminApi.notice(id)
      form.setFieldsValue({ title: n.title, content: n.content, status: n.status })
      setFiles(n.files ?? [])
      setEditing(id)
    } catch (err) {
      message.error(errorText(err))
    }
  }

  const submit = async () => {
    let values: Omit<NoticeBody, 'fileIds'>
    try {
      values = await form.validateFields()
    } catch {
      // 校验没过：提示已经显示在表单里，弹窗保持打开
      return
    }
    const body: NoticeBody = { ...values, title: values.title.trim(), fileIds: files.map((f) => f.id) }
    setSaving(true)
    try {
      if (editing === 'new') await adminApi.createNotice(body)
      else if (editing !== null) await adminApi.updateNotice(editing, body)
      message.success(tAll.common.saved)
      setEditing(null)
      table.reload()
    } catch (err) {
      message.error(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: number) => {
    try {
      await adminApi.deleteNotice(id)
      message.success(tAll.common.deleted)
      table.reload()
    } catch (err) {
      message.error(errorText(err))
    }
  }

  return (
    <>
      <PageHeader
        actions={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>
            {t.add}
          </Button>
        }
      />
      <div className="app-container">
        <div className="toolbar">
          <Input.Search
            placeholder={t.search}
            allowClear
            style={{ width: 240 }}
            onSearch={(keyword) => table.search({ keyword })}
          />
        </div>
        <Table<Notice>
          rowKey="id"
          loading={table.loading}
          dataSource={table.rows}
          pagination={table.pagination}
          columns={[
            { title: tAll.common.id, dataIndex: 'id', width: 80 },
            { title: t.title, dataIndex: 'title' },
            {
              title: tAll.common.status,
              dataIndex: 'status',
              width: 90,
              render: (s: Notice['status']) =>
                s === 'normal' ? <Tag color="success">{tAll.status.normal}</Tag> : <Tag>{tAll.status.closed}</Tag>,
            },
            { title: tAll.common.createdAt, dataIndex: 'createdAt', width: 170, render: formatTime },
            {
              title: tAll.common.actions,
              key: 'op',
              width: 130,
              render: (_, n) => (
                <Space size={0}>
                  <Button type="link" size="small" onClick={() => open(n.id)}>
                    {tAll.common.edit}
                  </Button>
                  <Popconfirm title={t.confirmDelete(n.title)} onConfirm={() => remove(n.id)}>
                    <Button type="link" size="small" danger>
                      {tAll.common.delete}
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
        <Modal
          title={editing === 'new' ? t.add : t.edit}
          open={editing !== null}
          width={860}
          confirmLoading={saving}
          onOk={submit}
          onCancel={() => setEditing(null)}
        >
          <Form form={form} layout="vertical">
            <RevalidateOnLocale />
            <Form.Item
              name="title"
              label={t.title}
              rules={[{ required: true, whitespace: true, message: t.titleRequired }, { max: 50 }]}
            >
              <Input maxLength={50} showCount />
            </Form.Item>
            <Form.Item name="status" label={tAll.common.status}>
              <Radio.Group
                options={[
                  { value: 'normal', label: tAll.status.normal },
                  { value: 'closed', label: tAll.status.closed },
                ]}
              />
            </Form.Item>
            <Form.Item label={t.contentLabel}>
              <div className="md-editor">
                <Form.Item name="content" noStyle>
                  <Input.TextArea aria-label={t.content} autoSize={{ minRows: 10, maxRows: 20 }} />
                </Form.Item>
                <div
                  className="md-preview"
                  style={{ minHeight: 200 }}
                  dangerouslySetInnerHTML={{ __html: sanitize(content) }}
                />
              </div>
            </Form.Item>
            <Form.Item label={tAll.common.attachments}>
              <div className="admin-attach">
                {files.map((f) => (
                  <div key={f.id} className="admin-attach-row">
                    <PaperClipOutlined />
                    <a href={fileUrl(f.url)} target="_blank" rel="noreferrer">
                      {f.name}
                    </a>
                    <span className="admin-attach-size" />
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label={tAll.common.removeAttachment(f.name)}
                      onClick={() => setFiles((prev) => prev.filter((x) => x.id !== f.id))}
                    />
                  </div>
                ))}
                <div>
                  <FileUploadButton onUploaded={(f) => setFiles((prev) => [...prev, f])}>
                    {tAll.common.uploadAttachment}
                  </FileUploadButton>
                </div>
              </div>
            </Form.Item>
          </Form>
        </Modal>
      </div>
    </>
  )
}
