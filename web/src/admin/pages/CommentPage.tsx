import { ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { App, Button, DatePicker, Form, Input, Modal, Popconfirm, Space, Table, Tag, Typography } from 'antd'
import type { Dayjs } from 'dayjs'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { adminApi, formatTime, type AdminComment, type CommentKind } from '../api'
import PageHeader from '../components/PageHeader'
import { useAdminT } from '../i18n'
import { useErrorText } from '../useErrorText'
import { usePaged } from '../usePaged'

interface Filters {
  keyword?: string
  reader?: string
  articleId?: string
  range?: [Dayjs | null, Dayjs | null] | null
}

/**
 * 评论管理和留言管理共用；?reader= 可从读者管理跳过来按读者筛选。
 * reader 参数变化（例如从读者页带参数进来，再点标签页回到不带参数的地址）时整体重新挂载，
 * 输入框和分页查询条件一起重置。
 */
export default function CommentPage({ kind }: { kind: CommentKind }) {
  const [params] = useSearchParams()
  const reader = params.get('reader') ?? undefined
  return <CommentTable key={reader ?? ''} kind={kind} initialReader={reader} />
}

function CommentTable({ kind, initialReader }: { kind: CommentKind; initialReader?: string }) {
  const tAll = useAdminT()
  const t = tAll.comments
  const errorText = useErrorText()
  const { message } = App.useApp()
  const [form] = Form.useForm<Filters>()
  const [replying, setReplying] = useState<AdminComment | null>(null)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const table = usePaged<AdminComment>((q) => adminApi.comments(kind, q), { reader: initialReader })

  const onSearch = (v: Filters) => {
    table.search({
      keyword: v.keyword?.trim(),
      reader: v.reader?.trim(),
      articleId: v.articleId?.trim(),
      from: v.range?.[0]?.format('YYYY-MM-DD'),
      to: v.range?.[1]?.format('YYYY-MM-DD'),
    })
  }

  const remove = async (c: AdminComment) => {
    try {
      const n = await adminApi.deleteComment(kind, c.id)
      message.success(n > 1 ? t.deletedWithReplies(n) : tAll.common.deleted)
      table.reload()
    } catch (err) {
      message.error(errorText(err))
    }
  }

  const sendReply = async () => {
    if (!replying) return
    const content = reply.trim()
    if (!content || content.length > 255) {
      message.warning(t.replyLength)
      return
    }
    setSending(true)
    try {
      await adminApi.replyComment(kind, replying.id, content)
      message.success(t.replied)
      setReplying(null)
      setReply('')
      table.reload()
    } catch (err) {
      message.error(errorText(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <PageHeader />
      <div className="app-container">
        <Form
          form={form}
          layout="vertical"
          className="admin-filters"
          onFinish={onSearch}
          initialValues={{ reader: initialReader }}
        >
          <Form.Item name="keyword" label={t.content}>
            <Input placeholder={t.contentPlaceholder[kind]} allowClear />
          </Form.Item>
          <Form.Item name="reader" label={t.reader}>
            <Input placeholder={t.readerPlaceholder} allowClear />
          </Form.Item>
          {kind === 'comments' && (
            <Form.Item name="articleId" label={t.articleId}>
              <Input placeholder={t.articleIdPlaceholder} allowClear style={{ width: 100 }} />
            </Form.Item>
          )}
          <Form.Item name="range" label={t.date}>
            <DatePicker.RangePicker allowEmpty={[true, true]} />
          </Form.Item>
          <Form.Item className="admin-filters-actions">
            <Space>
              <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
                {tAll.common.search}
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  form.resetFields()
                  form.setFieldsValue({ reader: undefined })
                  table.search({})
                }}
              >
                {tAll.common.reset}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </div>
      <div className="app-container">
        <Table<AdminComment>
          rowKey="id"
          loading={table.loading}
          dataSource={table.rows}
          pagination={table.pagination}
          scroll={{ x: 1000 }}
          columns={[
            {
              title: t.nickname,
              dataIndex: 'nickname',
              width: 140,
              render: (n: string, c) => (
                <Space size={4}>
                  {n}
                  {c.fromAdmin && <Tag className="admin-pill-ink">{t.authorBadge}</Tag>}
                </Space>
              ),
            },
            { title: t.email, dataIndex: 'email', width: 180, ellipsis: true },
            {
              title: t.content,
              dataIndex: 'content',
              render: (text: string, c) => (
                <>
                  {c.replyToNickname && (
                    <Typography.Text type="secondary">{t.replyTo(c.replyToNickname)}</Typography.Text>
                  )}
                  {text}
                </>
              ),
            },
            ...(kind === 'comments'
              ? [
                  {
                    title: t.article,
                    dataIndex: 'articleTitle',
                    width: 160,
                    ellipsis: true,
                    render: (title: string | null, c: AdminComment) =>
                      c.articleId ? <Link to={`/admin/articles/${c.articleId}/edit`}>{title}</Link> : title,
                  },
                ]
              : []),
            { title: 'IP', dataIndex: 'ip', width: 130 },
            {
              title: t.time,
              dataIndex: 'createdAt',
              width: 180,
              render: (time: string) => <span className="admin-time">{formatTime(time)}</span>,
            },
            {
              title: tAll.common.actions,
              key: 'op',
              width: 120,
              fixed: 'right' as const,
              render: (_: unknown, c: AdminComment) => (
                <Space size={0}>
                  <Button type="link" size="small" onClick={() => setReplying(c)}>
                    {t.reply}
                  </Button>
                  <Popconfirm title={t.confirmDelete[kind]} onConfirm={() => remove(c)}>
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
          title={t.replyTitle(replying?.nickname ?? '')}
          open={replying !== null}
          confirmLoading={sending}
          onOk={sendReply}
          okText={t.reply}
          onCancel={() => setReplying(null)}
        >
          <Typography.Paragraph type="secondary">{replying?.content}</Typography.Paragraph>
          <Input.TextArea
            aria-label={t.replyContent}
            rows={4}
            maxLength={255}
            showCount
            value={reply}
            onChange={(e) => setReply(e.target.value)}
          />
        </Modal>
      </div>
    </>
  )
}
