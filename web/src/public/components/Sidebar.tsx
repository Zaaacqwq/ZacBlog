import type { ReactNode } from 'react'
import avatar from '../assets/avatar.png'
import { publicApi } from '../api'
import { stripHtml } from '../lib/content'
import { useT } from '../../shared/language'
import type { Messages } from '../../shared/translations'
import { useApi } from '../lib/useApi'
import Icon, { type IconName } from './Icon'

// 平台名是专名，不翻译；只有 Portfolio 走字典
const SOCIAL: { href: string; label: (t: Messages) => string; icon: IconName }[] = [
  { href: 'https://github.com/Zaaacqwq', label: () => 'GitHub', icon: 'github' },
  { href: 'https://portfolio.zaaac.vip/', label: (t) => t.sidebar.portfolio, icon: 'user' },
  { href: 'https://www.instagram.com/zaaacqwq', label: () => 'Instagram', icon: 'instagram' },
  { href: 'https://www.linkedin.com/in/zaaac', label: () => 'LinkedIn', icon: 'linkedin' },
]

/** 右侧栏：博主卡片、站点说明、最新公告、站点数据；children 追加在后面（首页的分类、标签、推荐） */
export default function Sidebar({ children }: { children?: ReactNode }) {
  const messages = useT()
  const t = messages.sidebar
  const site = useApi('site', publicApi.site).data
  const notice = useApi('notice', publicApi.latestNotice)
  const num = (n: number | undefined) => (n === undefined ? '–' : n)

  return (
    <aside className="sidebar">
      <section className="card side-card profile-card">
        <div className="eyebrow">{t.editor}</div>
        <img className="profile-avatar" src={avatar} alt={t.avatarAlt} />
        <h3>Zac</h3>
        <p className="muted">{t.bio}</p>
        <div className="stats-grid">
          <div className="stat-box">
            <strong>{num(site?.articleCount)}</strong>
            <span>{t.posts}</span>
          </div>
          <div className="stat-box">
            <strong>{num(site?.totalViews)}</strong>
            <span>{t.views}</span>
          </div>
        </div>
        <div className="social-links">
          {SOCIAL.map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label(messages)}>
              <Icon name={s.icon} />
            </a>
          ))}
        </div>
      </section>
      <section className="card side-card">
        <div className="eyebrow">{t.aboutSite}</div>
        <p className="muted">{t.aboutSiteText}</p>
      </section>
      <section className="card side-card">
        <div className="eyebrow">{t.latestNotice}</div>
        <p className="muted">
          {notice.loading ? t.noticeLoading : notice.data ? stripHtml(notice.data.content) || notice.data.title : t.noNotice}
        </p>
      </section>
      <section className="card side-card">
        <div className="eyebrow">{t.siteNumbers}</div>
        <dl className="stat-rows">
          <div>
            <dt>{t.articles}</dt>
            <dd>{num(site?.articleCount)}</dd>
          </div>
          <div>
            <dt>{t.views}</dt>
            <dd>{num(site?.totalViews)}</dd>
          </div>
          <div>
            <dt>{t.comments}</dt>
            <dd>{num(site?.commentCount)}</dd>
          </div>
          <div>
            <dt>{t.messages}</dt>
            <dd>{num(site?.messageCount)}</dd>
          </div>
        </dl>
      </section>
      {children}
    </aside>
  )
}
