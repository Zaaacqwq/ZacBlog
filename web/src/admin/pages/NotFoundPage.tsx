import { Button, Result } from 'antd'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { useAdminT } from '../i18n'

export default function NotFoundPage() {
  const t = useAdminT().notFound
  return (
    <>
      <PageHeader />
      <div className="app-container">
        <Result
          status="404"
          title="404"
          subTitle={t.subTitle}
          extra={
            <Link to="/admin">
              <Button type="primary">{t.back}</Button>
            </Link>
          }
        />
      </div>
    </>
  )
}
