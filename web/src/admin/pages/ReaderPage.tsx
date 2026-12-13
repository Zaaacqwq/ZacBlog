import { PlusOutlined } from '@ant-design/icons'
import { App, Button, Form, Input, Modal, Popconfirm, Select, Table, Tabs, Tag } from 'antd'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { PageResult } from '../../shared/api'
import { adminApi, formatTime, type IpBlock, type KeywordBlock, type Query, type Reader } from '../api'
import PageHeader from '../components/PageHeader'
import RevalidateOnLocale from '../components/RevalidateOnLocale'
import { useAdminT, type BlockMessages } from '../i18n'
import { useErrorText } from '../useErrorText'
import { usePaged } from '../usePaged'

const fetchReaders = adminApi.readers

function ReaderTable() {
  const { message, modal } = App.useApp()
  const tAll = useAdminT()
  const t = tAll.readers
  const errorText = useErrorText()
  const table = usePaged<Reader>(fetchReaders)
  const [keyword, setKeyword] = useState('')
  const [blocked, setBlocked] = useState<string | undefined>()

  const apply = (next: { keyword?: string; blocked?: string }) => {
    const k = next.keyword ?? keyword
    const b = 'blocked' in next ? next.blocked : blocked
    table.search({ keyword: k.trim(), blocked: b })
  }

  const block = (r: Reader) => {
    let reason = ''
    modal.confirm({
      title: t.blockTitle(r.email),
      content: (
        <Input.TextArea
          aria-label={t.blockReason}
          placeholder={t.blockReasonPlaceholder}
          maxLength={255}
          onChange={(e) => (reason = e.target.value)}
          style={{ marginTop: 8 }}
        />
      ),
      okText: t.block,
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await adminApi.blockReader(r.email, reason.trim() || undefined)
          message.success(t.blocked)
          table.reload()
        } catch (err) {
          message.error(errorText(err))
        }
      },
    })
  }

  const unblock = async (r: Reader) => {
    try {
      await adminApi.unblockReader(r.email)
      message.success(t.unblocked)
      table.reload()
    } catch (err) {
      message.error(errorText(err))
    }
  }

  return (
    <>
      <div className="toolbar">
        <Input.Search
          placeholder={t.search}
          allowClear
          style={{ width: 260 }}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onSearch={(k) => apply({ keyword: k })}
        />
        <Select
          aria-label={t.statusFilter}
          placeholder={t.allStatuses}
          allowClear
          style={{ width: 120 }}
          value={blocked}
          onChange={(b) => {
            setBlocked(b)
            apply({ blocked: b })
          }}
          options={[
            { value: 'false', label: tAll.status.normal },
            { value: 'true', label: tAll.status.blocked },
          ]}
        />
      </div>
      <Table<Reader>
        rowKey="email"
        loading={table.loading}
        dataSource={table.rows}
        pagination={table.pagination}
        columns={[
          { title: t.nickname, dataIndex: 'nickname' },
          { title: t.email, dataIndex: 'email' },
          {
            title: t.commentCount,
            dataIndex: 'commentCount',
            width: 90,
            render: (n: number, r) => <Link to={`/admin/comments?reader=${encodeURIComponent(r.email)}`}>{n}</Link>,
          },
          {
            title: t.messageCount,
            dataIndex: 'messageCount',
            width: 90,
            render: (n: number, r) => <Link to={`/admin/messages?reader=${encodeURIComponent(r.email)}`}>{n}</Link>,
          },
          { title: t.lastActive, dataIndex: 'lastActiveAt', width: 170, render: formatTime },
          {
            title: tAll.common.status,
            dataIndex: 'blocked',
            width: 90,
            render: (b: boolean) =>
              b ? <Tag color="error">{tAll.status.blocked}</Tag> : <Tag color="success">{tAll.status.normal}</Tag>,
          },
          {
            title: tAll.common.actions,
            key: 'op',
            width: 100,
            render: (_, r) =>
              r.blocked ? (
                <Popconfirm title={t.confirmUnblock(r.email)} onConfirm={() => unblock(r)}>
                  <Button type="link" size="small">
                    {t.unblock}
                  </Button>
                </Popconfirm>
              ) : r.email.startsWith('user:') ? (
                <Button type="link" size="small" disabled title={t.noEmail}>
                  {t.block}
                </Button>
              ) : (
                <Button type="link" size="small" danger onClick={() => block(r)}>
                  {t.block}
                </Button>
              ),
          },
        ]}
      />
    </>
  )
}

interface BlockRow {
  id: number
  reason: string | null
  createdAt: string
}

/** IP 黑名单和关键字黑名单结构相同，只有主字段不同 */
function BlockTable<T extends BlockRow>({
  field,
  fetcher,
  add,
  remove,
}: {
  field: 'ip' | 'keyword'
  fetcher: (q: Query) => Promise<PageResult<T>>
  add: (value: string, reason: string) => Promise<unknown>
  remove: (id: number) => Promise<unknown>
}) {
  const { message } = App.useApp()
  const tAll = useAdminT()
  const t: BlockMessages = tAll.readers[field]
  const errorText = useErrorText()
  const table = usePaged<T>(fetcher)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm<{ value: string; reason: string }>()

  const submit = async () => {
    let v: { value: string; reason: string }
    try {
      v = await form.validateFields()
    } catch {
      // 校验没过：提示已经显示在表单里，弹窗保持打开
      return
    }
    try {
      await add(v.value.trim(), v.reason?.trim() ?? '')
      message.success(tAll.common.added)
      setOpen(false)
      form.resetFields()
      table.reload()
    } catch (err) {
      message.error(errorText(err))
    }
  }

  const del = async (id: number) => {
    try {
      await remove(id)
      message.success(tAll.common.deleted)
      table.reload()
    } catch (err) {
      message.error(errorText(err))
    }
  }

  return (
    <>
      <div className="toolbar">
        <Button icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          {t.add}
        </Button>
      </div>
      <Table<T>
        rowKey="id"
        loading={table.loading}
        dataSource={table.rows}
        pagination={table.pagination}
        columns={[
          { title: t.column, dataIndex: field },
          { title: tAll.common.reason, dataIndex: 'reason' },
          { title: tAll.common.createdAt, dataIndex: 'createdAt', width: 170, render: formatTime },
          {
            title: tAll.common.actions,
            key: 'op',
            width: 100,
            render: (_, row) => (
              <Popconfirm title={tAll.common.confirmDelete} onConfirm={() => del(row.id)}>
                <Button type="link" size="small" danger>
                  {tAll.common.delete}
                </Button>
              </Popconfirm>
            ),
          },
        ]}
      />
      <Modal title={t.add} open={open} onOk={submit} onCancel={() => setOpen(false)}>
        <Form form={form} layout="vertical">
          <RevalidateOnLocale />
          <Form.Item name="value" label={t.column} rules={[{ required: true, whitespace: true, message: t.required }]}>
            <Input placeholder={t.placeholder} />
          </Form.Item>
          <Form.Item name="reason" label={tAll.common.reason}>
            <Input maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}

export default function ReaderPage() {
  const t = useAdminT().readers
  return (
    <>
      <PageHeader />
      <div className="app-container">
        <Tabs
          className="admin-seg-tabs"
          destroyOnHidden
          items={[
            { key: 'readers', label: t.tabReaders, children: <ReaderTable /> },
            {
              key: 'ip',
              label: t.tabIp,
              children: (
                <BlockTable<IpBlock>
                  field="ip"
                  fetcher={adminApi.ipBlocks}
                  add={adminApi.addIpBlock}
                  remove={adminApi.deleteIpBlock}
                />
              ),
            },
            {
              key: 'keyword',
              label: t.tabKeyword,
              children: (
                <BlockTable<KeywordBlock>
                  field="keyword"
                  fetcher={adminApi.keywordBlocks}
                  add={adminApi.addKeywordBlock}
                  remove={adminApi.deleteKeywordBlock}
                />
              ),
            },
          ]}
        />
      </div>
    </>
  )
}
