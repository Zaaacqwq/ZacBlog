import { matchPath } from 'react-router-dom'

export interface MenuEntry {
  path: string
  title: string
}

// 侧栏菜单只有这些；个人中心放在右上角用户下拉里
export const MENU: MenuEntry[] = [
  { path: '/admin', title: '首页' },
  { path: '/admin/articles', title: '文章' },
  { path: '/admin/categories', title: '分类' },
  { path: '/admin/tags', title: '标签' },
  { path: '/admin/comments', title: '评论' },
  { path: '/admin/messages', title: '留言' },
  { path: '/admin/readers', title: '读者管理' },
  { path: '/admin/notices', title: '通知公告' },
  { path: '/admin/files', title: '文件' },
]

const EXTRA: MenuEntry[] = [
  { path: '/admin/articles/new', title: '新建文章' },
  { path: '/admin/articles/:id/edit', title: '编辑文章' },
  { path: '/admin/profile', title: '个人中心' },
]

/** 页面标题，用于面包屑和标签页；未知路径返回 null */
export function titleFor(pathname: string): string | null {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  for (const entry of [...EXTRA, ...MENU]) {
    if (matchPath({ path: entry.path, end: true }, normalized)) return entry.title
  }
  return null
}

/** 当前路径属于哪个菜单项（新建/编辑文章归到“文章”）；个人中心等不在菜单里的页面返回 null */
export function menuKeyFor(pathname: string): string | null {
  if (pathname === '/admin') return '/admin'
  const hit = MENU.find((m) => m.path !== '/admin' && (pathname === m.path || pathname.startsWith(`${m.path}/`)))
  return hit?.path ?? null
}

/** 页面标题上方的小标题（分组），和设计稿方案 A 一致；新建 / 编辑文章归到“内容”，个人中心归到“概览” */
const GROUPS: Record<string, string> = {
  '/admin': '概览',
  '/admin/articles': '内容',
  '/admin/categories': '内容',
  '/admin/tags': '内容',
  '/admin/comments': '互动',
  '/admin/messages': '互动',
  '/admin/readers': '互动',
  '/admin/notices': '站点',
  '/admin/files': '站点',
  '/admin/profile': '概览',
}

/** 页面标题下面的一句说明 */
const LEADS: { path: string; lead: string }[] = [
  { path: '/admin', lead: '全站的文章、互动和阅读数据，以及最近 7 天的新增。' },
  { path: '/admin/articles', lead: '写过的文章和随笔，置顶在前，再按创建时间倒序。' },
  { path: '/admin/articles/new', lead: '左边写 Markdown，右边实时预览。' },
  { path: '/admin/articles/:id/edit', lead: '左边写 Markdown，右边实时预览。' },
  { path: '/admin/categories', lead: '分类出现在前台侧栏和文章卡片上。' },
  { path: '/admin/tags', lead: '标签用于前台标签云和筛选。' },
  { path: '/admin/comments', lead: '文章下的评论，可以回复或删除。' },
  { path: '/admin/messages', lead: '留言板上的留言，可以回复或删除。' },
  { path: '/admin/readers', lead: '留下过评论或留言的读者，以及黑名单。' },
  { path: '/admin/notices', lead: '显示在前台侧栏“最新公告”。' },
  { path: '/admin/files', lead: '上传到服务器的图片和附件。' },
  { path: '/admin/profile', lead: '修改登录密码。' },
]

export interface PageInfo {
  group: string | null
  title: string | null
  lead: string | null
}

/** 页面头部（分组、标题、说明）；未知路径各项为 null */
export function pageInfoFor(pathname: string): PageInfo {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  const key = normalized === '/admin/profile' ? normalized : menuKeyFor(normalized)
  const lead = LEADS.find((l) => matchPath({ path: l.path, end: true }, normalized))?.lead ?? null
  return { group: (key && GROUPS[key]) ?? null, title: titleFor(normalized), lead }
}

/** 登录页地址，登录成功后回到 redirect */
export function loginPath(redirect: string): string {
  return `/admin/login?redirect=${encodeURIComponent(redirect)}`
}
