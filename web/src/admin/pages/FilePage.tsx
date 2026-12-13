import { App, Button, Input, Popconfirm, Space, Table, Typography } from 'antd'
import { adminApi, fileUrl, formatSize, formatTime, type FileInfo } from '../api'
import FileUploadButton from '../components/FileUploadButton'
import PageHeader from '../components/PageHeader'
import { useAdminT } from '../i18n'
import { useErrorText } from '../useErrorText'
import { usePaged } from '../usePaged'

const fetchFiles = adminApi.files

export default function FilePage() {
  const { message } = App.useApp()
  const tAll = useAdminT()
  const t = tAll.files
  const errorText = useErrorText()
  const table = usePaged<FileInfo>(fetchFiles)

  const remove = async (f: FileInfo) => {
    try {
      await adminApi.deleteFile(f.id)
      message.success(tAll.common.deleted)
      table.reload()
    } catch (err) {
      message.error(errorText(err))
    }
  }

  return (
    <>
      <PageHeader actions={<FileUploadButton primary onUploaded={table.reload} />} />
      <div className="app-container">
        <div className="toolbar">
          <Input.Search
            placeholder={t.search}
            allowClear
            style={{ width: 240 }}
            onSearch={(keyword) => table.search({ keyword })}
          />
        </div>
        <Table<FileInfo>
          rowKey="id"
          loading={table.loading}
          dataSource={table.rows}
          pagination={table.pagination}
          columns={[
            { title: tAll.common.id, dataIndex: 'id', width: 80 },
            {
              title: t.name,
              dataIndex: 'name',
              render: (name: string, f) => (
                <a href={fileUrl(f.url)} target="_blank" rel="noreferrer">
                  {name}
                </a>
              ),
            },
            {
              title: t.url,
              dataIndex: 'url',
              render: (url: string) => (
                <Typography.Text copyable style={{ fontSize: 12 }}>
                  {url}
                </Typography.Text>
              ),
            },
            {
              title: t.size,
              dataIndex: 'size',
              width: 100,
              render: (n: number) => <span className="admin-num">{formatSize(n)}</span>,
            },
            {
              title: t.uploadedAt,
              dataIndex: 'createdAt',
              width: 180,
              render: (time: string) => <span className="admin-time">{formatTime(time)}</span>,
            },
            {
              title: tAll.common.actions,
              key: 'op',
              width: 90,
              render: (_, f) => (
                <Space>
                  <Popconfirm title={t.confirmDelete} onConfirm={() => remove(f)}>
                    <Button type="link" size="small" danger>
                      {tAll.common.delete}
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
