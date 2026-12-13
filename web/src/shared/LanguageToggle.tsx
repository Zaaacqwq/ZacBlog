import { useLanguage } from './language'

/** 中 / EN 切换：按钮上显示要切到的语言（中文时显示 EN，英文时显示 中）。className 追加在 lang-toggle 之后 */
export default function LanguageToggle({ className }: { className?: string }) {
  const { locale, t, setLocale } = useLanguage()
  return (
    <button
      type="button"
      className={`lang-toggle${className ? ` ${className}` : ''}`}
      aria-label={t.switchLanguage}
      title={t.switchLanguage}
      onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
    >
      {t.languageToggle}
    </button>
  )
}
