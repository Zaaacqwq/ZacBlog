import { useLanguage } from '../lib/language'

/** 中 / EN 切换：按钮上显示要切到的语言（中文时显示 EN，英文时显示 中） */
export default function LanguageToggle() {
  const { locale, t, setLocale } = useLanguage()
  return (
    <button
      type="button"
      className="lang-toggle"
      aria-label={t.switchLanguage}
      title={t.switchLanguage}
      onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
    >
      {t.languageToggle}
    </button>
  )
}
