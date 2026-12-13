import { ArrowLeftOutlined, DeleteOutlined, PaperClipOutlined } from '@ant-design/icons'
import { App, Button, Col, Form, Image, Input, Row, Segmented, Select, Space, Spin, Switch } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { adminApi, fileUrl, formatSize, type ArticleBody, type FileInfo, type NamedItem } from '../api'
import FileUploadButton from '../components/FileUploadButton'
import PageHeader from '../components/PageHeader'
import RevalidateOnLocale from '../components/RevalidateOnLocale'
import { renderMarkdown, sanitize } from '../components/markdown'
import { useAdminT } from '../i18n'
import { useErrorText } from '../useErrorText'

interface FormValues {
  title: string
  summary: string
  coverUrl: string
  contentType: 'markdown' | 'html'
  contentMarkdown: string
  contentHtml: string
  categoryId: number | null
  tagIds: number[]
  top: boolean
  essay: boolean
}

const EMPTY: FormValues = {
  title: '',
  summary: '',
  coverUrl: '',
  contentType: 'markdown',
  contentMarkdown: '',
  contentHtml: '',
  categoryId: null,
  tagIds: [],
  top: false,
  essay: false,
}

/** 按文章 id 重新挂载编辑器：标签页从文章 A 切到文章 B 时不会复用 A 的表单和加载状态 */
export default function ArticleEditRoute() {
  const { id } = useParams()
  return <ArticleEditor key={id ?? 'new'} articleId={id ? Number(id) : null} />
}

function ArticleEditor({ articleId }: { articleId: number | null }) {
  const navigate = useNavigate()
  const { message } = App.useApp()
  const tAll = useAdminT()
  const t = tAll.editor
  // 切换中 / EN 只换文字：语言不进下面取数、回填表单的 effect 依赖，草稿不会被服务器上的版本覆盖
  const errorText = useErrorText()
  const [form] = Form.useForm<FormValues>()
  const [loading, setLoading] = useState(articleId !== null)
  const [saving, setSaving] = useState(false)
  // 编辑已有文章时，加载失败就不允许保存，避免把空表单写回去
  const [loadFailed, setLoadFailed] = useState(false)
  const [categories, setCategories] = useState<NamedItem[]>([])
  const [tags, setTags] = useState<NamedItem[]>([])
  const [files, setFiles] = useState<FileInfo[]>([])
  // 窄屏下正文区显示编辑还是预览
  const [showPreview, setShowPreview] = useState(false)

  const contentType = Form.useWatch('contentType', form) ?? 'markdown'
  const markdown = Form.useWatch('contentMarkdown', form) ?? ''
  const html = Form.useWatch('contentHtml', form) ?? ''
  const coverUrl = Form.useWatch('coverUrl', form) ?? ''
  const preview = useMemo(
    () => (contentType === 'markdown' ? renderMarkdown(markdown) : sanitize(html)),
    [contentType, markdown, html],
  )

  useEffect(() => {
    adminApi.named('categories').then(setCategories, () => {})
    adminApi.named('tags').then(setTags, () => {})
  }, [])

  useEffect(() => {
    if (articleId === null) return
    let alive = true
    adminApi
      .article(articleId)
      .then((a) => {
        if (!alive || a.id !== articleId) return
        form.setFieldsValue({
          title: a.title,
          summary: a.summary ?? '',
          coverUrl: a.coverUrl ?? '',
          contentType: a.contentType ?? 'markdown',
          contentMarkdown: a.contentMarkdown ?? '',
          contentHtml: a.contentHtml ?? '',
          categoryId: a.categoryId,
          tagIds: a.tags.map((t) => t.id),
          top: a.top,
          essay: a.essay,
        })
        setFiles(a.files ?? [])
        setLoading(false)
      })
      .catch((err) => {
        if (!alive) return
        message.error(errorText(err))
        setLoadFailed(true)
        setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [articleId, form, message, errorText])

  const canSave = !loading && !loadFailed && !saving

  const save = async (status: ArticleBody['status']) => {
    if (!canSave) return
    let values: FormValues
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    const body: ArticleBody = {
      title: values.title.trim(),
      summary: values.summary?.trim() ?? '',
      coverUrl: values.coverUrl?.trim() || null,
      contentType: values.contentType,
      contentMarkdown: values.contentMarkdown ?? '',
      // Markdown 文章同时保存渲染好的 HTML，旧前台和摘要等场景可直接使用
      contentHtml:
        values.contentType === 'markdown' ? renderMarkdown(values.contentMarkdown ?? '') : (values.contentHtml ?? ''),
      categoryId: values.categoryId ?? null,
      tagIds: values.tagIds ?? [],
      top: values.top,
      essay: values.essay,
      status,
      fileIds: files.map((f) => f.id),
    }
    setSaving(true)
    try {
      const saved =
        articleId === null ? await adminApi.createArticle(body) : await adminApi.updateArticle(articleId, body)
      message.success(status === 'published' ? t.published : t.drafted)
      if (articleId === null) navigate(`/admin/articles/${saved.id}/edit`, { replace: true })
    } catch (err) {
      message.error(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader />
      <Spin spinning={loading}>
        <Form form={form} layout="vertical" initialValues={EMPTY}>
          <RevalidateOnLocale />
          <section className="app-container" aria-label={t.info}>
            <Row gutter={16}>
              <Col xs={24} lg={12}>
                <Form.Item
                  name="title"
                  label={t.titleLabel}
                  rules={[{ required: true, whitespace: true, message: t.titleRequired }, { max: 50 }]}
                >
                  <Input placeholder={t.titlePlaceholder} showCount maxLength={50} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Form.Item name="categoryId" label={t.category}>
                  <Select
                    allowClear
                    placeholder={t.categoryPlaceholder}
                    options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Form.Item name="tagIds" label={t.tags}>
                  <Select
                    mode="multiple"
                    allowClear
                    placeholder={t.tagsPlaceholder}
                    optionFilterProp="label"
                    options={tags.map((t) => ({ value: t.id, label: t.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} lg={12}>
                <Form.Item name="summary" label={t.summary} rules={[{ max: 100 }]}>
                  <Input.TextArea rows={3} showCount maxLength={100} placeholder={t.summaryPlaceholder} />
                </Form.Item>
              </Col>
              <Col xs={24} lg={12}>
                <Form.Item label={t.cover} required={false}>
                  <Space.Compact style={{ width: '100%' }}>
                    <Form.Item name="coverUrl" noStyle rules={[{ max: 100 }]}>
                      <Input placeholder={t.coverPlaceholder} allowClear />
                    </Form.Item>
                    <FileUploadButton accept="image/*" onUploaded={(f) => form.setFieldValue('coverUrl', f.url)}>
                      {t.uploadCover}
                    </FileUploadButton>
                  </Space.Compact>
                  {coverUrl && (
                    <div className="admin-cover-preview">
                      <Image src={fileUrl(coverUrl)} height={72} style={{ marginTop: 10 }} alt={t.coverPreview} />
                    </div>
                  )}
                </Form.Item>
              </Col>
            </Row>
            <div className="admin-switch-row">
              <label className="admin-switch">
                <span>{t.top}</span>
                <Form.Item name="top" valuePropName="checked" noStyle>
                  <Switch />
                </Form.Item>
              </label>
              <label className="admin-switch">
                <span>{t.essay}</span>
                <Form.Item name="essay" valuePropName="checked" noStyle>
                  <Switch />
                </Form.Item>
              </label>
              <div className="admin-switch" role="group" aria-labelledby="article-format-label">
                <span id="article-format-label">{t.format}</span>
                <Form.Item name="contentType" noStyle>
                  <Segmented
                    options={[
                      { value: 'markdown', label: 'Markdown' },
                      { value: 'html', label: t.htmlLegacy },
                    ]}
                  />
                </Form.Item>
              </div>
            </div>
          </section>

          <section className="app-container" aria-labelledby="article-body-title">
            <div className="admin-panel-head">
              <h2 id="article-body-title" className="admin-section-title">
                {t.body}
              </h2>
              {/* 手机上编辑和预览放不下两列，切换着看；只是隐藏另一边，正文不会丢 */}
              <Segmented
                className="admin-only-narrow"
                aria-label={t.writeOrPreview}
                value={showPreview ? 'preview' : 'write'}
                onChange={(v) => setShowPreview(v === 'preview')}
                options={[
                  { value: 'write', label: t.write },
                  { value: 'preview', label: t.preview },
                ]}
              />
            </div>
            <div className={`md-editor${showPreview ? ' show-preview' : ''}`}>
              <Form.Item name={contentType === 'markdown' ? 'contentMarkdown' : 'contentHtml'} noStyle>
                <Input.TextArea
                  className="md-editor-input"
                  aria-label={t.body}
                  style={{ minHeight: 460, maxHeight: 640 }}
                  autoSize={{ minRows: 20, maxRows: 30 }}
                  placeholder={contentType === 'markdown' ? t.markdownPlaceholder : t.htmlPlaceholder}
                />
              </Form.Item>
              <div className="md-preview" aria-label={t.preview} dangerouslySetInnerHTML={{ __html: preview }} />
            </div>
            {/* 另一种格式的内容也保留在表单里，切换格式时不丢 */}
            <Form.Item name={contentType === 'markdown' ? 'contentHtml' : 'contentMarkdown'} hidden>
              <Input />
            </Form.Item>
          </section>

          <section className="app-container" aria-labelledby="article-files-title">
            <h2 id="article-files-title" className="admin-section-title">
              {tAll.common.attachments}
            </h2>
            <div className="admin-attach">
              {files.map((f) => (
                <div key={f.id} className="admin-attach-row">
                  <PaperClipOutlined />
                  <a href={fileUrl(f.url)} target="_blank" rel="noreferrer">
                    {f.name}
                  </a>
                  <span className="admin-attach-size">{formatSize(f.size)}</span>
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
          </section>

          <div className="admin-save-bar">
            <Button type="primary" loading={saving} disabled={!canSave && !saving} onClick={() => save('published')}>
              {t.publish}
            </Button>
            <Button loading={saving} disabled={!canSave && !saving} onClick={() => save('draft')}>
              {t.saveDraft}
            </Button>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/articles')}>
              {t.back}
            </Button>
          </div>
        </Form>
      </Spin>
    </>
  )
}
