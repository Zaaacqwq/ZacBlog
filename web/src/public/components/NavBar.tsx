import { useState, type FormEvent } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import '../../shared/brand.css'
import ThemeToggle from '../../shared/ThemeToggle'
import logo from '../assets/logo.png'
import { useT } from '../../shared/language'
import type { Messages } from '../../shared/translations'
import Icon, { type IconName } from './Icon'
import LanguageToggle from '../../shared/LanguageToggle'

const MENU: { to: string; label: keyof Messages['nav']; icon: IconName }[] = [
  { to: '/', label: 'home', icon: 'home' },
  { to: '/notes', label: 'notes', icon: 'pen' },
  { to: '/messages', label: 'messages', icon: 'chat' },
  { to: '/about', label: 'about', icon: 'user' },
]

export default function NavBar() {
  const messages = useT()
  const t = messages.nav
  const navigate = useNavigate()
  const location = useLocation()
  const [keyword, setKeyword] = useState('')
  const [open, setOpen] = useState(false)
  // 首页顶部压在大图上时导航栏用半透明深色，其余页面是白色玻璃
  const onHero = location.pathname === '/'

  function onSearch(event: FormEvent) {
    event.preventDefault()
    const q = keyword.trim()
    setOpen(false)
    navigate(q ? `/?keyword=${encodeURIComponent(q)}` : '/')
  }

  const search = (
    <form className="nav-search" role="search" onSubmit={onSearch}>
      <Icon name="search" />
      <input
        type="search"
        aria-label={t.searchLabel}
        placeholder={t.searchPlaceholder}
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
      />
    </form>
  )

  const links = MENU.map((item) => (
    <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={() => setOpen(false)}>
      <Icon name={item.icon} />
      {t[item.label]}
    </NavLink>
  ))

  return (
    <header className={`site-nav${onHero ? ' on-hero' : ''}`}>
      <Link className="brand" to="/">
        <span className="brand-badge">
          <img src={logo} alt={t.logoAlt} />
        </span>
        <span className="brand-copy">
          <strong>Zac Blog</strong>
          <small>{t.tagline}</small>
        </span>
      </Link>
      <nav className="nav-menu" aria-label={t.mainNav}>
        {links}
      </nav>
      <div className="nav-right">
        {search}
        <ThemeToggle className="nav-theme" labels={messages.theme} />
        <LanguageToggle />
        {/* 只有博主登录后台；读者不需要注册或登录 */}
        <Link className="nav-login" to="/admin/login">
          {t.login}
        </Link>
        <button
          className="nav-toggle"
          type="button"
          aria-label={t.menu}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name="menu" />
        </button>
      </div>
      {open && (
        <div className="nav-mobile">
          <nav aria-label={t.mobileNav}>{links}</nav>
          {search}
          <div className="nav-mobile-tools">
            <ThemeToggle className="nav-theme-mobile" labels={messages.theme} showLabel />
            <LanguageToggle />
          </div>
        </div>
      )}
    </header>
  )
}
