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
import { adminApi, errorText, type Dashboard } from '../api'
import PageHeader from '../components/PageHeader'

const SERIES = [
  { key: 'articles', name: '文章', color: 'var(--ink)' },
  { key: 'comments', name: '评论', color: 'var(--admin-chart-2)' },
  { key: 'messages', name: '留言', color: 'var(--admin-chart-3)' },
] as const

function Legend() {
  return (
    <div className="admin-legend">
      {SERIES.map((s) => (
        <span key={s.key}>
          <i style={{ background: s.color }} />
          {s.name}
        </span>
      ))}
    </div>
  )
}

/** 最近 7 天新增的折线图（对应旧后台 lineChart） */
function LineChart({ data }: { data: Dashboard['last7Days'] }) {
  const w = 1000
  const h = 260
  const pad = { l: 36, r: 16, t: 12, b: 28 }
  const max = Math.max(1, ...data.flatMap((d) => [d.articles, d.comments, d.messages]))
  const x = (i: number) => pad.l + (data.length <= 1 ? 0 : (i * (w - pad.l - pad.r)) / (data.length - 1))
  const y = (v: number) => h - pad.b - (v / max) * (h - pad.t - pad.b)
  const ticks = Array.from(new Set([0, Math.round(max / 2), max]))
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label="最近 7 天新增">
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
              <title>{`${d.date} ${s.name} ${d[s.key]}`}</title>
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
  const [data, setData] = useState<Dashboard | null>(null)

  useEffect(() => {
    adminApi.dashboard().then(setData, (err) => message.error(errorText(err)))
  }, [message])

  const stats = data && [
    { icon: <FileTextOutlined />, label: '文章', value: data.articleCount },
    { icon: <ReadOutlined />, label: '随笔', value: data.essayCount },
    { icon: <EditOutlined />, label: '草稿', value: data.draftCount },
    { icon: <CommentOutlined />, label: '评论', value: data.commentCount },
    { icon: <MessageOutlined />, label: '留言', value: data.messageCount },
    { icon: <EyeOutlined />, label: '阅读量', value: data.totalViews },
  ]

  return (
    <>
      <PageHeader />
      {!data || !stats ? (
        <Spin style={{ display: 'block', margin: '80px auto' }} />
      ) : (
        <>
          <div className="admin-stats">
            {stats.map((c) => (
              <Stat key={c.label} {...c} />
            ))}
          </div>
          <section className="app-container" aria-labelledby="dash-week">
            <div className="admin-panel-head">
              <h2 id="dash-week" className="admin-section-title">
                最近 7 天新增
              </h2>
              <Legend />
            </div>
            <LineChart data={data.last7Days} />
          </section>
          <div className="admin-dash-grid">
            <section className="app-container" aria-labelledby="dash-cat">
              <h2 id="dash-cat" className="admin-section-title">
                分类文章数
              </h2>
              <BarList data={data.articlesByCategory} />
            </section>
            <section className="app-container" aria-labelledby="dash-tag">
              <h2 id="dash-tag" className="admin-section-title">
                标签文章数
              </h2>
              <BarList data={data.articlesByTag} />
            </section>
          </div>
        </>
      )}
    </>
  )
}
