import { matchPath } from 'react-router-dom'
import type { Locale } from '../shared/language'
import { adminTranslations, type AdminGroup, type AdminPage } from './i18n'

/** 页面和地址的对应；标题、说明按语言在 i18n.ts 里 */
export interface MenuEntry {
  path: string
  page: AdminPage
}

// 侧栏菜单只有这些；个人中心放在右上角用户下拉里
export const MENU: MenuEntry[] = [
  { path: '/admin', page: 'dashboard' },
  { path: '/admin/articles', page: 'articles' },
  { path: '/admin/categories', page: 'categories' },
  { path: '/admin/tags', page: 'tags' },
  { path: '/admin/comments', page: 'comments' },
  { path: '/admin/messages', page: 'messages' },
  { path: '/admin/readers', page: 'readers' },
  { path: '/admin/notices', page: 'notices' },
  { path: '/admin/files', page: 'files' },
]

const EXTRA: MenuEntry[] = [
  { path: '/admin/articles/new', page: 'newArticle' },
  { path: '/admin/articles/:id/edit', page: 'editArticle' },
  { path: '/admin/profile', page: 'profile' },
]

const normalize = (pathname: string) => pathname.replace(/\/+$/, '') || '/'

/** 地址对应的页面；未知路径返回 null */
export function pageFor(pathname: string): AdminPage | null {
  const normalized = normalize(pathname)
  for (const entry of [...EXTRA, ...MENU]) {
    if (matchPath({ path: entry.path, end: true }, normalized)) return entry.page
  }
  return null
}

/** 页面标题，用于面包屑、标签页和浏览器标题；未知路径返回 null */
export function titleFor(pathname: string, locale: Locale): string | null {
  const page = pageFor(pathname)
  return page && adminTranslations[locale].pages[page].title
}

/** 当前路径属于哪个菜单项（新建/编辑文章归到“文章”）；个人中心等不在菜单里的页面返回 null */
export function menuKeyFor(pathname: string): string | null {
  if (pathname === '/admin') return '/admin'
  const hit = MENU.find((m) => m.path !== '/admin' && (pathname === m.path || pathname.startsWith(`${m.path}/`)))
  return hit?.path ?? null
}

/** 页面标题上方的小标题（分组），和设计稿方案 A 一致；新建 / 编辑文章归到“内容”，个人中心归到“概览” */
const GROUPS: Record<string, AdminGroup> = {
  '/admin': 'overview',
  '/admin/articles': 'content',
  '/admin/categories': 'content',
  '/admin/tags': 'content',
  '/admin/comments': 'engagement',
  '/admin/messages': 'engagement',
  '/admin/readers': 'engagement',
  '/admin/notices': 'site',
  '/admin/files': 'site',
  '/admin/profile': 'overview',
}

export interface PageInfo {
  group: string | null
  title: string | null
  lead: string | null
}

/** 页面头部（分组、标题、页面标题下面的一句说明）；未知路径各项为 null */
export function pageInfoFor(pathname: string, locale: Locale): PageInfo {
  const t = adminTranslations[locale]
  const normalized = normalize(pathname)
  const key = normalized === '/admin/profile' ? normalized : menuKeyFor(normalized)
  const page = pageFor(normalized)
  const group = key ? GROUPS[key] : undefined
  return {
    group: group ? t.groups[group] : null,
    title: page && t.pages[page].title,
    lead: page && t.pages[page].lead,
  }
}

/** 登录页地址，登录成功后回到 redirect */
export function loginPath(redirect: string): string {
  return `/admin/login?redirect=${encodeURIComponent(redirect)}`
}
