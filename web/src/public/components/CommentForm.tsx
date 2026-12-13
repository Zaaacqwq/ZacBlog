import { useState, type FormEvent } from 'react'
import { writeStorage } from '../../shared/storage'
import { publicApi, type Comment, type CommentTarget } from '../api'
import { describeError } from '../lib/errors'
import { useT } from '../../shared/language'
import type { ErrorKey } from '../../shared/translations'

const PROFILE_KEY = 'zacblog_commenter'
const MAX_CONTENT = 255

interface Profile {
  nickname: string
  email: string
  website: string
}

function loadProfile(): Profile {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as Partial<Profile> | null
    return { nickname: saved?.nickname ?? '', email: saved?.email ?? '', website: saved?.website ?? '' }
  } catch {
    return { nickname: '', email: '', website: '' }
  }
}

interface Props {
  target: CommentTarget
  parentId?: number | null
  /** 被回复那条的昵称；为 null（没有昵称）时显示当前语言的兜底名 */
  replyTo?: string | null
  submitLabel?: string
  placeholder?: string
  onPosted: (comment: Comment | null) => void
  onCancel?: () => void
}

export default function CommentForm({
  target,
  parentId = null,
  replyTo,
  submitLabel,
  placeholder,
  onPosted,
  onCancel,
}: Props) {
  const messages = useT()
  const t = messages.comments
  const [profile, setProfile] = useState(loadProfile)
  const [content, setContent] = useState('')
  const [honeypot, setHoneypot] = useState('')
  // 存错误的种类而不是文字，切换语言时已经显示的提示也跟着换
  const [error, setError] = useState<ErrorKey | 'required' | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const update = (key: keyof Profile) => (value: string) => setProfile((p) => ({ ...p, [key]: value }))

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    setError(null)
    const nickname = profile.nickname.trim()
    const email = profile.email.trim()
    const website = profile.website.trim()
    if (!nickname || !email || !content.trim()) {
      setError('required')
      return
    }
    setSubmitting(true)
    try {
      const created = await publicApi.postComment(target, {
        parentId,
        nickname,
        email,
        website: website || null,
        content: content.trim(),
        homepage: honeypot,
      })
      writeStorage(PROFILE_KEY, JSON.stringify({ nickname, email, website }))
      setContent('')
      onPosted(created)
    } catch (e) {
      setError(describeError(e))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="comment-form" onSubmit={onSubmit} noValidate>
      <div className="comment-form-fields">
        <input
          aria-label={t.nickname}
          placeholder={t.nicknamePlaceholder}
          maxLength={20}
          required
          value={profile.nickname}
          onChange={(e) => update('nickname')(e.target.value)}
        />
        <input
          aria-label={t.email}
          type="email"
          placeholder={t.emailPlaceholder}
          required
          value={profile.email}
          onChange={(e) => update('email')(e.target.value)}
        />
        <input
          aria-label={t.website}
          type="url"
          placeholder={t.websitePlaceholder}
          value={profile.website}
          onChange={(e) => update('website')(e.target.value)}
        />
      </div>
      {/* 蜜罐：普通文本框，用 CSS 移出可视区域；真人看不到也不会填，机器人会填。不能用 type=hidden */}
      <div className="hp-field" aria-hidden="true" style={HONEYPOT_STYLE}>
        <label>
          Homepage
          <input
            type="text"
            name="homepage"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </label>
      </div>
      <div className="comment-textarea">
        <textarea
          aria-label={t.content}
          placeholder={
            parentId !== null ? t.replyPlaceholder(replyTo ?? t.anonymousName) : (placeholder ?? t.contentPlaceholder)
          }
          maxLength={MAX_CONTENT}
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <span className="counter">
          {content.length}/{MAX_CONTENT}
        </span>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error === 'required' ? t.required : messages.errors[error]}
        </p>
      )}
      <div className="comment-form-actions">
        <span className="hint">{t.hint}</span>
        <div>
          {onCancel && (
            <button type="button" className="btn ghost" onClick={onCancel}>
              {t.cancel}
            </button>
          )}
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? t.publishing : (submitLabel ?? t.publish)}
          </button>
        </div>
      </div>
    </form>
  )
}

// 内联样式，保证即使样式表没加载，蜜罐也不可见
const HONEYPOT_STYLE = {
  position: 'absolute',
  left: '-10000px',
  top: 'auto',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  opacity: 0,
} as const
