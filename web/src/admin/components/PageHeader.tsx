import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage } from '../../shared/language'
import { adminTranslations } from '../i18n'
import { pageInfoFor } from '../menu'

/** 页面头部：分组小标题、页面标题、一句说明，右边放页面的主要操作（设计稿方案 A 的 page-head） */
export default function PageHeader({ actions }: { actions?: ReactNode }) {
  const { pathname } = useLocation()
  const { locale } = useLanguage()
  const { group, title, lead } = pageInfoFor(pathname, locale)
  return (
    <div className="admin-page-head">
      <div>
        {group && <div className="admin-eyebrow">{group}</div>}
        <h1 className="admin-page-title">{title ?? adminTranslations[locale].notFound.title}</h1>
        {lead && <p className="admin-page-lead">{lead}</p>}
      </div>
      {actions && <div className="admin-page-actions">{actions}</div>}
    </div>
  )
}
