import { Button, Result } from 'antd'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'

export default function NotFoundPage() {
  return (
    <>
      <PageHeader />
      <div className="app-container">
        <Result
          status="404"
          title="404"
          subTitle="这个地址没有对应的后台页面"
          extra={
            <Link to="/admin">
              <Button type="primary">返回首页</Button>
            </Link>
          }
        />
      </div>
    </>
  )
}
