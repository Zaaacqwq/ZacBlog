import { useT } from '../../shared/language'

export default function Footer() {
  const t = useT()
  return (
    <footer className="site-footer">
      <div className="footer-mark">Zac Blog</div>
      <span>{t.footer.copyright(new Date().getFullYear())}</span>
    </footer>
  )
}
