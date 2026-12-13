import {
  CommentOutlined,
  EditOutlined,
  EyeOutlined,
  FileTextOutlined,
  MessageOutlined,
  ReadOutlined,
} from '@ant-design/icons'
import { App, Empty, Spin } from 'antd'
import { useEffect, useState, type ReactNode } from 'react'
import { adminApi, type Dashboard } from '../api'
import PageHeader from '../components/PageHeader'
import { useAdminT, type AdminMessages } from '../i18n'
import { useErrorText } from '../useErrorText'

const SERIES = [
  { key: 'articles', color: 'var(--ink)' },
  { key: 'comments', color: 'var(--admin-chart-2)' },
  { key: 'messages', color: 'var(--admin-chart-3)' },
] as const

const seriesName = (t: AdminMessages, key: (typeof SERIES)[number]['key']) => t.dashboard[key]

function Legend() {
  const t = useAdminT()
  return (
    <div className="admin-legend">
      {SERIES.map((s) => (
        <span key={s.key}>
          <i style={{ background: s.color }} />
          {seriesName(t, s.key)}
        </span>
      ))}
    </div>
  )
}

/** 最近 7 天新增的折线图（对应旧后台 lineChart） */
function LineChart({ data }: { data: Dashboard['last7Days'] }) {
  const t = useAdminT()
  const w = 1000
  const h = 260
  const pad = { l: 36, r: 16, t: 12, b: 28 }
  const max = Math.max(1, ...data.flatMap((d) => [d.articles, d.comments, d.messages]))
  const x = (i: number) => pad.l + (data.length <= 1 ? 0 : (i * (w - pad.l - pad.r)) / (data.length - 1))
  const y = (v: number) => h - pad.b - (v / max) * (h - pad.t - pad.b)
  const ticks = Array.from(new Set([0, Math.round(max / 2), max]))
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={t.dashboard.lastWeek}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} style={{ stroke: 'var(--line-strong)' }} />
          <text x={pad.l - 8} y={y(t) + 4} fontSize="11" textAnchor="end" style={{ fill: 'var(--ink-muted)' }}>
            {t}
          </text>
        </g>
      ))}
      {data.map((d, i) => (
        <text key={d.date} x={x(i)} y={h - 8} fontSize="11" textAnchor="middle" style={{ fill: 'var(--ink-muted)' }}>
          {d.date.slice(5)}
        </text>
      ))}
      {SERIES.map((s) => (
        <g key={s.key}>
          <polyline
            fill="none"
            style={{ stroke: s.color }}
            strokeWidth="2.2"
            strokeLinejoin="round"
            points={data.map((d, i) => `${x(i)},${y(d[s.key])}`).join(' ')}
          />
          {data.map((d, i) => (
            <circle
              key={d.date}
              cx={x(i)}
              cy={y(d[s.key])}
              r="3"
              strokeWidth="2"
              style={{ fill: 'var(--page-bg)', stroke: s.color }}
            >
              <title>{`${d.date} ${seriesName(t, s.key)} ${d[s.key]}`}</title>
            </circle>
          ))}
        </g>
      ))}
    </svg>
  )
}

/** 横向条形图（对应旧后台 pieChart / tagChart） */
function BarList({ data }: { data: { name: string; count: number }[] }) {
  if (data.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
  const max = Math.max(1, ...data.map((d) => d.count))
  return (
    <div>
      {data.slice(0, 10).map((d) => (
        <div key={d.name} className="admin-bar">
          <span className="admin-bar-name" title={d.name}>
            {d.name}
          </span>
          <div className="admin-bar-track">
            <div className="admin-bar-fill" style={{ width: `${(d.count / max) * 100}%` }} />
          </div>
          <span className="admin-bar-count admin-num">{d.count}</span>
        </div>
      ))}
    </div>
  )
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="app-container">
      <div className="admin-eyebrow">
        {icon}
        {label}
      </div>
      <strong className="admin-stat-num">{value.toLocaleString()}</strong>
    </div>
  )
}

export default function DashboardPage() {
  const { message } = App.useApp()
  const t = useAdminT().dashboard
  const errorText = useErrorText()
  const [data, setData] = useState<Dashboard | null>(null)

  useEffect(() => {
    adminApi.dashboard().then(setData, (err) => message.error(errorText(err)))
  }, [message, errorText])

  const stats = data && [
    { key: 'articles', icon: <FileTextOutlined />, label: t.articles, value: data.articleCount },
    { key: 'essays', icon: <ReadOutlined />, label: t.essays, value: data.essayCount },
    { key: 'drafts', icon: <EditOutlined />, label: t.drafts, value: data.draftCount },
    { key: 'comments', icon: <CommentOutlined />, label: t.comments, value: data.commentCount },
    { key: 'messages', icon: <MessageOutlined />, label: t.messages, value: data.messageCount },
    { key: 'views', icon: <EyeOutlined />, label: t.views, value: data.totalViews },
  ]

  return (
    <>
      <PageHeader />
      {!data || !stats ? (
        <Spin style={{ display: 'block', margin: '80px auto' }} />
      ) : (
        <>
          <div className="admin-stats">
            {stats.map(({ key, ...c }) => (
              <Stat key={key} {...c} />
            ))}
          </div>
          <section className="app-container" aria-labelledby="dash-week">
            <div className="admin-panel-head">
              <h2 id="dash-week" className="admin-section-title">
                {t.lastWeek}
              </h2>
              <Legend />
            </div>
            <LineChart data={data.last7Days} />
          </section>
          <div className="admin-dash-grid">
            <section className="app-container" aria-labelledby="dash-cat">
              <h2 id="dash-cat" className="admin-section-title">
                {t.byCategory}
              </h2>
              <BarList data={data.articlesByCategory} />
            </section>
            <section className="app-container" aria-labelledby="dash-tag">
              <h2 id="dash-tag" className="admin-section-title">
                {t.byTag}
              </h2>
              <BarList data={data.articlesByTag} />
            </section>
          </div>
        </>
      )}
    </>
  )
}
