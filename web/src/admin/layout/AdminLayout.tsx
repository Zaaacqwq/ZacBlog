import {
  AppstoreOutlined,
  CloseOutlined,
  CommentOutlined,
  DownOutlined,
  ExportOutlined,
  FileTextOutlined,
  FolderOutlined,
  HomeOutlined,
  LogoutOutlined,
  MenuOutlined,
  MessageOutlined,
  NotificationOutlined,
  TagsOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Avatar, Breadcrumb, Dropdown, Menu, Tooltip } from 'antd'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { UNAUTHORIZED_EVENT } from '../../shared/api'
import { useLanguage } from '../../shared/language'
import LanguageToggle from '../../shared/LanguageToggle'
import { readStorage, writeStorage } from '../../shared/storage'
import ThemeToggle from '../../shared/ThemeToggle'
import { clearToken } from '../../shared/token'
import { adminApi, fileUrl, type Me } from '../api'
import Brand from '../components/Brand'
import { adminTranslations } from '../i18n'
import { MENU, loginPath, menuKeyFor, titleFor } from '../menu'
import { useNarrow } from '../useNarrow'

const ICONS: Record<string, ReactNode> = {
  '/admin': <HomeOutlined />,
  '/admin/articles': <FileTextOutlined />,
  '/admin/categories': <AppstoreOutlined />,
  '/admin/tags': <TagsOutlined />,
  '/admin/comments': <CommentOutlined />,
  '/admin/messages': <MessageOutlined />,
  '/admin/readers': <TeamOutlined />,
  '/admin/notices': <NotificationOutlined />,
  '/admin/files': <FolderOutlined />,
}

/** 侧栏折叠的图标：方框里一条竖线（设计稿方案 A） */
function SidebarIcon() {
  return (
    <svg className="admin-svg-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <line x1="9" y1="3" x2="9" y2="21" />
    </svg>
  )
}

// 标签页只记地址，标题渲染时按当前语言取：切换中 / EN 后已打开的标签页也跟着换
const HOME_TAG = '/admin'

/**
 * 后台布局（设计稿方案 A · 玻璃侧栏）：左边白色玻璃卡片侧栏（可折叠成只剩图标），
 * 顶部玻璃条（折叠按钮、面包屑、用户下拉），下面是胶囊标签页。窄屏（≤768px）时侧栏变成抽屉。
 */
export default function AdminLayout() {
  const location = useLocation()
  const { locale, t: shared } = useLanguage()
  const t = adminTranslations[locale]
  const navigate = useNavigate()
  const narrow = useNarrow()
  const [collapsed, setCollapsed] = useState(() => readStorage('zacblog_sidebar') === 'closed')
  // 抽屉在哪个地址上打开的：换页面后自然就关了，不需要额外的副作用
  const [drawerAt, setDrawerAt] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([HOME_TAG])
  const [me, setMe] = useState<Me | null>(null)

  const path = location.pathname.replace(/\/+$/, '') || '/admin'
  const title = titleFor(path, locale)
  const drawerOpen = narrow && drawerAt === location.key
  const menuCollapsed = collapsed && !narrow

  useEffect(() => {
    const onUnauthorized = () =>
      navigate(loginPath(window.location.pathname + window.location.search), { replace: true })
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [navigate])

  useEffect(() => {
    adminApi.me().then(setMe, () => {})
  }, [])

  // 标签页跟着地址追加。在渲染时就补上（地址变了才补），新页面和它的标签页同一次提交出现，
  // 不用等 effect 再渲染一遍；只在地址变化时补，关掉当前标签页、还没跳走的那一刻不会被加回来
  const [taggedPath, setTaggedPath] = useState<string | null>(null)
  if (taggedPath !== path) {
    setTaggedPath(path)
    if (title && !tags.includes(path)) setTags([...tags, path])
  }

  // 浏览器标签页标题跟着页面和语言变；离开后台（退出登录、回到博客）时还原。
  // 记原值的 effect 必须写在改标题的前面，才能记到改之前的值
  useEffect(() => {
    const previous = document.title
    return () => {
      document.title = previous
    }
  }, [])
  const documentTitle = t.documentTitle(title ?? t.notFound.title)
  useEffect(() => {
    document.title = documentTitle
  }, [documentTitle])

  // 抽屉打开时按 Esc 关闭
  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerAt(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  const toggle = () => {
    if (narrow) {
      setDrawerAt(drawerOpen ? null : location.key)
      return
    }
    setCollapsed((c) => {
      writeStorage('zacblog_sidebar', c ? 'opened' : 'closed')
      return !c
    })
  }

  const closeTag = (target: string) => {
    const index = tags.indexOf(target)
    const next = tags.filter((tag) => tag !== target)
    setTags(next)
    if (target === path) navigate(next[Math.min(index, next.length) - 1] ?? '/admin')
  }

  const closeOthers = (keep: string) => {
    setTags((prev) => prev.filter((tag) => tag === HOME_TAG || tag === keep))
    if (keep !== path) navigate(keep)
  }

  const closeAll = () => {
    setTags([HOME_TAG])
    navigate('/admin')
  }

  const logout = () => {
    clearToken()
    navigate('/admin/login', { replace: true })
  }

  const menuKey = menuKeyFor(path)
  const menuTitle = menuKey ? titleFor(menuKey, locale) : null
  const homeTitle = t.pages.dashboard.title

  const crumbs = [{ title: <Link to="/admin">{homeTitle}</Link> }]
  if (path !== '/admin') {
    if (menuKey && menuKey !== '/admin' && menuTitle && menuTitle !== title) {
      crumbs.push({ title: <Link to={menuKey}>{menuTitle}</Link> })
    }
    crumbs.push({ title: <span className="no-redirect">{title ?? t.notFound.title}</span> })
  }

  const toggleLabel = narrow
    ? drawerOpen
      ? t.layout.closeMenu
      : t.layout.openMenu
    : collapsed
      ? t.layout.expandMenu
      : t.layout.collapseMenu
  const wrapperClass = [
    'app-wrapper',
    menuCollapsed && 'hideSidebar',
    narrow && 'is-narrow',
    drawerOpen && 'drawer-open',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={wrapperClass}>
      <aside
        id="admin-sidebar"
        className="sidebar-container"
        aria-label={t.layout.sidebar}
        aria-hidden={narrow && !drawerOpen ? true : undefined}
      >
        <Link to="/admin" className="brand sidebar-brand" aria-label={t.layout.homeLink}>
          <Brand sub={t.layout.brandSub} />
        </Link>
        <div className="sidebar-menu">
          <Menu
            mode="inline"
            inlineCollapsed={menuCollapsed}
            selectedKeys={menuKey ? [menuKey] : []}
            items={MENU.map((m) => ({
              key: m.path,
              icon: ICONS[m.path],
              label: <Link to={m.path}>{t.pages[m.page].title}</Link>,
            }))}
          />
        </div>
        <div className="sidebar-foot">
          <Link to="/" className="sidebar-blog" title={t.layout.viewBlog}>
            <ExportOutlined aria-hidden="true" />
            <span>{t.layout.viewBlog}</span>
          </Link>
        </div>
      </aside>
      {drawerOpen && <div className="sidebar-scrim" aria-hidden="true" onClick={() => setDrawerAt(null)} />}

      <div className="main-container">
        <header className="navbar">
          <button
            type="button"
            className="admin-icon-btn hamburger-container"
            aria-label={toggleLabel}
            aria-controls="admin-sidebar"
            aria-expanded={narrow ? drawerOpen : !collapsed}
            onClick={toggle}
          >
            {narrow ? <MenuOutlined /> : <SidebarIcon />}
          </button>
          <Breadcrumb className="breadcrumb-container" items={crumbs} />
          <div className="right-menu">
            {/* 中 / EN 和主题和前台、登录页共用同一个选择；窄屏下也一直在顶栏上 */}
            <LanguageToggle className="admin-icon-btn" />
            <ThemeToggle className="admin-icon-btn" labels={shared.theme} />
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              // 挂在顶栏里而不是 body 上：顶栏是 sticky 的，菜单跟着它走，滚动后不会留在原地
              getPopupContainer={(trigger) => trigger.parentElement ?? document.body}
              menu={{
                items: [
                  {
                    key: 'profile',
                    icon: <UserOutlined />,
                    label: <Link to="/admin/profile">{t.layout.profile}</Link>,
                  },
                  { key: 'blog', icon: <ExportOutlined />, label: <Link to="/">{t.layout.viewBlog}</Link> },
                  { type: 'divider' },
                  { key: 'logout', icon: <LogoutOutlined />, label: t.layout.logout, onClick: logout },
                ],
              }}
            >
              <button type="button" className="avatar-wrapper" aria-label={t.layout.userMenu}>
                <Avatar size={34} src={me?.avatarUrl ? fileUrl(me.avatarUrl) : undefined} icon={<UserOutlined />} />
                <span className="user-name">{me?.nickname || me?.username || t.layout.defaultUser}</span>
                <DownOutlined className="user-caret" />
              </button>
            </Dropdown>
          </div>
        </header>

        <nav className="tags-view-container" aria-label={t.layout.tabs}>
          {tags.map((tag) => {
            const tagTitle = titleFor(tag, locale) ?? tag
            return (
              <Dropdown
                key={tag}
                trigger={['contextMenu']}
                menu={{
                  items: [
                    { key: 'close', label: t.layout.close, disabled: tag === HOME_TAG },
                    { key: 'others', label: t.layout.closeOthers },
                    { key: 'all', label: t.layout.closeAll },
                  ],
                  onClick: ({ key }) => {
                    if (key === 'close') closeTag(tag)
                    if (key === 'others') closeOthers(tag)
                    if (key === 'all') closeAll()
                  },
                }}
              >
                <Link
                  to={tag}
                  className={`tags-view-item${tag === path ? ' active' : ''}`}
                  aria-current={tag === path ? 'page' : undefined}
                >
                  {tagTitle}
                  {tag !== HOME_TAG && (
                    <Tooltip title={t.layout.close} mouseEnterDelay={0.6}>
                      <CloseOutlined
                        className="tag-close"
                        aria-label={t.layout.closeTab(tagTitle)}
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          closeTag(tag)
                        }}
                      />
                    </Tooltip>
                  )}
                </Link>
              </Dropdown>
            )
          })}
        </nav>

        <main className="app-main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
