import { InboxOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { App, Button, Form, Input, Popconfirm, Select, Space, Table, Tag } from 'antd'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { adminApi, formatTime, type Article, type NamedItem } from '../api'
import PageHeader from '../components/PageHeader'
import { useLanguage } from '../../shared/language'
import { useAdminT } from '../i18n'
import { useErrorText } from '../useErrorText'
import { usePaged } from '../usePaged'

const fetchArticles = adminApi.articles

export default function ArticleListPage() {
  const { message } = App.useApp()
  const t = useAdminT()
  const a = t.articles
  const { locale } = useLanguage()
  const errorText = useErrorText()
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [categories, setCategories] = useState<NamedItem[]>([])
  const [tags, setTags] = useState<NamedItem[]>([])
  const table = usePaged<Article>(fetchArticles)

  useEffect(() => {
    adminApi.named('categories').then(setCategories, () => {})
    adminApi.named('tags').then(setTags, () => {})
  }, [])

  const remove = async (id: number) => {
    try {
      await adminApi.deleteArticle(id)
      message.success(t.common.deleted)
      table.reload()
    } catch (err) {
      message.error(errorText(err))
    }
  }

  // 有筛选条件时空结果提示“换个关键词”，否则就是还没有文章
  const filtered = Object.values(table.filters).some((v) => v !== undefined && v !== null && v !== '')

  return (
    <>
      <PageHeader
        actions={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/admin/articles/new')}>
            {a.new}
          </Button>
        }
      />
      <div className="app-container">
        <Form form={form} layout="vertical" className="admin-filters" onFinish={table.search}>
          <Form.Item name="keyword" label={a.title}>
            <Input prefix={<SearchOutlined />} placeholder={a.titlePlaceholder} allowClear style={{ width: 220 }} />
          </Form.Item>
          <Form.Item name="categoryId" label={a.category}>
            <Select
              placeholder={t.common.all}
              allowClear
              style={{ width: 140 }}
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </Form.Item>
          <Form.Item name="tagId" label={a.tag}>
            <Select
              placeholder={t.common.all}
              allowClear
              style={{ width: 140 }}
              options={tags.map((t) => ({ value: t.id, label: t.name }))}
            />
          </Form.Item>
          <Form.Item name="status" label={t.common.status}>
            <Select
              placeholder={t.common.all}
              allowClear
              style={{ width: 120 }}
              options={[
                { value: 'published', label: t.status.published },
                { value: 'draft', label: t.status.draft },
              ]}
            />
          </Form.Item>
          <Form.Item name="essay" label={a.type}>
            <Select
              placeholder={t.common.all}
              allowClear
              style={{ width: 120 }}
              options={[
                { value: false, label: a.article },
                { value: true, label: a.essay },
              ]}
            />
          </Form.Item>
          <Form.Item className="admin-filters-actions">
            <Space>
              <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
                {t.common.search}
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  form.resetFields()
                  table.search({})
                }}
              >
                {t.common.reset}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </div>
      <div className="app-container">
        <Table<Article>
          rowKey="id"
          loading={table.loading}
          dataSource={table.rows}
          pagination={table.pagination}
          scroll={{ x: 1120 }}
          locale={{
            emptyText: (
              <div className="admin-empty">
                <InboxOutlined />
                <div>{filtered ? a.emptyFiltered : a.empty}</div>
                {filtered && <div className="admin-empty-hint">{a.emptyHint}</div>}
              </div>
            ),
          }}
          columns={[
            {
              title: a.title,
              dataIndex: 'title',
              render: (title: string, row) => (
                <Space size={4}>
                  {row.top && <Tag className="admin-pill-ink">{a.top}</Tag>}
                  {row.essay && <Tag className="admin-pill-outline">{a.essay}</Tag>}
                  <Link className="admin-title-link" to={`/admin/articles/${row.id}/edit`}>
                    {title}
                  </Link>
                </Space>
              ),
            },
            { title: a.category, dataIndex: 'categoryName', width: 110 },
            {
              title: a.tag,
              dataIndex: 'tags',
              width: 180,
              render: (list: Article['tags']) => list.map((tag) => <Tag key={tag.id}>{tag.name}</Tag>),
            },
            {
              title: t.common.status,
              dataIndex: 'status',
              width: 80,
              render: (s: Article['status']) =>
                s === 'published' ? (
                  <Tag color="success">{t.status.published}</Tag>
                ) : (
                  <Tag color="warning">{t.status.draft}</Tag>
                ),
            },
            {
              title: a.views,
              dataIndex: 'views',
              width: 80,
              render: (n: number) => <span className="admin-num">{n.toLocaleString()}</span>,
            },
            {
              title: a.comments,
              dataIndex: 'commentCount',
              // 英文表头是大写加字距的 COMMENTS，80 放不下
              width: locale === 'en' ? 110 : 80,
              render: (n: number) => <span className="admin-num">{n}</span>,
            },
            {
              title: t.common.createdAt,
              dataIndex: 'createdAt',
              width: 180,
              render: (time: string) => <span className="admin-time">{formatTime(time)}</span>,
            },
            {
              title: t.common.actions,
              key: 'op',
              width: 120,
              fixed: 'right',
              render: (_, row) => (
                <Space size={0}>
                  <Button type="link" size="small" onClick={() => navigate(`/admin/articles/${row.id}/edit`)}>
                    {t.common.edit}
                  </Button>
                  <Popconfirm title={a.confirmDelete(row.title)} onConfirm={() => remove(row.id)}>
                    <Button type="link" size="small" danger>
                      {t.common.delete}
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </div>
    </>
  )
}
