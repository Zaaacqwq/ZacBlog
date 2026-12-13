import { PlusOutlined } from '@ant-design/icons'
import { App, Button, Form, Input, Modal, Popconfirm, Space, Table } from 'antd'
import { useCallback, useEffect, useState } from 'react'
import { adminApi, type NamedItem } from '../api'
import PageHeader from '../components/PageHeader'
import RevalidateOnLocale from '../components/RevalidateOnLocale'
import { useAdminT } from '../i18n'
import { useErrorText } from '../useErrorText'

/** 分类和标签结构相同：只有名称和文章数 */
export default function NamedListPage({ kind }: { kind: 'categories' | 'tags' }) {
  const tAll = useAdminT()
  const t = tAll.named[kind]
  const errorText = useErrorText()
  const { message } = App.useApp()
  const [rows, setRows] = useState<NamedItem[]>([])
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [editing, setEditing] = useState<NamedItem | 'new' | null>(null)
  const [form] = Form.useForm<{ name: string }>()

  const load = useCallback(() => {
    adminApi
      .named(kind)
      .then(setRows, (err) => message.error(errorText(err)))
      .finally(() => setLoading(false))
  }, [kind, message, errorText])

  useEffect(() => {
    load()
  }, [load])

  const open = (item: NamedItem | 'new') => {
    setEditing(item)
    form.setFieldsValue({ name: item === 'new' ? '' : item.name })
  }

  const submit = async () => {
    let name: string
    try {
      ;({ name } = await form.validateFields())
    } catch {
      // 校验没过：提示已经显示在表单里，弹窗保持打开
      return
    }
    try {
      if (editing === 'new') await adminApi.createNamed(kind, name.trim())
      else if (editing) await adminApi.updateNamed(kind, editing.id, name.trim())
      message.success(tAll.common.saved)
      setEditing(null)
      load()
    } catch (err) {
      message.error(errorText(err))
    }
  }

  const remove = async (item: NamedItem) => {
    try {
      await adminApi.deleteNamed(kind, item.id)
      message.success(tAll.common.deleted)
      load()
    } catch (err) {
      message.error(errorText(err))
    }
  }

  const shown = keyword ? rows.filter((r) => r.name.toLowerCase().includes(keyword.toLowerCase())) : rows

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
            onSearch={setKeyword}
            onChange={(e) => !e.target.value && setKeyword('')}
          />
        </div>
        <Table<NamedItem>
          rowKey="id"
          loading={loading}
          dataSource={shown}
          pagination={{ pageSize: 20, showTotal: tAll.common.total }}
          columns={[
            { title: tAll.common.id, dataIndex: 'id', width: 90 },
            { title: t.nameColumn, dataIndex: 'name' },
            { title: tAll.namedArticleCount, dataIndex: 'articleCount', width: 100 },
            {
              title: tAll.common.actions,
              key: 'op',
              width: 140,
              render: (_, item) => (
                <Space size={0}>
                  <Button type="link" size="small" onClick={() => open(item)}>
                    {tAll.common.edit}
                  </Button>
                  <Popconfirm title={t.confirmDelete(item.name)} onConfirm={() => remove(item)}>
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
          onOk={submit}
          onCancel={() => setEditing(null)}
          destroyOnHidden
        >
          <Form form={form} layout="vertical" preserve={false}>
            <RevalidateOnLocale />
            <Form.Item
              name="name"
              label={t.nameColumn}
              rules={[{ required: true, whitespace: true, message: t.nameRequired }]}
            >
              <Input maxLength={50} onPressEnter={submit} />
            </Form.Item>
          </Form>
        </Modal>
      </div>
    </>
  )
}
