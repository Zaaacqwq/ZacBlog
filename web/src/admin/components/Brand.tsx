import logo from '../../public/assets/logo.png'
import '../../shared/brand.css'

/** 品牌：和前台导航栏同一个 logo 方块 + ZAC BLOG（shared/brand.css），下面一行小字 */
export default function Brand({ sub = '后台' }: { sub?: string }) {
  return (
    <>
      <span className="brand-badge">
        <img src={logo} alt="" />
      </span>
      <span className="brand-copy">
        <strong>Zac Blog</strong>
        <small>{sub}</small>
      </span>
    </>
  )
}
