import { Link } from 'react-router-dom'
import { useT } from '../../shared/language'

export default function NotFoundPage() {
  const t = useT().notFound
  return (
    <div className="page">
      <section className="card not-found">
        <div className="eyebrow">404</div>
        <h1>{t.title}</h1>
        <p className="muted">{t.body}</p>
        <Link className="btn" to="/">
          {t.backHome}
        </Link>
      </section>
    </div>
  )
}
