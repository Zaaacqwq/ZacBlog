import { useEffect, useState } from 'react'
import { writeStorage } from '../../shared/storage'
import { publicApi, type Comment, type CommentTarget } from '../api'
import { formatDateTime, resolveFileUrl } from '../lib/content'
import { useT } from '../../shared/language'
import { useApi } from '../lib/useApi'
import CommentForm from './CommentForm'
import Icon from './Icon'
import Pagination from './Pagination'

const PAGE_SIZE = 10
/** 定位旧链接里的评论时最多翻多少页，防止评论特别多时无限请求 */
const MAX_LOCATE_PAGES = 50
const LIKED_KEY = 'zacblog_liked'

function loadLiked(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(LIKED_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

interface Props {
  target: CommentTarget
  /** 旧链接 ?commentId= 带过来的评论，加载后滚动过去并高亮 */
  highlightId?: number | null
  /** 留言板把发表框放在列表上方的独立卡片里；文章页放在评论区内 */
  formPlacement?: 'separate' | 'inline'
}

export default function CommentSection({ target, highlightId, formPlacement = 'inline' }: Props) {
  const t = useT().comments
  // null 表示“按 highlightId 找所在的那一页”，找到后停在那一页
  const [requestedPage, setRequestedPage] = useState<number | null>(highlightId ? null : 1)
  const [replying, setReplying] = useState<number | null>(null)
  // 存提示的种类，切换语言时跟着换
  const [notice, setNotice] = useState<'posted' | 'submitted' | null>(null)
  const [liked, setLiked] = useState(loadLiked)
  const [likeCounts, setLikeCounts] = useState<Record<number, number>>({})
  const targetKey = target.kind === 'article' ? `article-${target.articleId}` : 'messages'
  const list = useApi(
    `comments:${targetKey}:${requestedPage ?? `locate-${highlightId}`}`,
    () => (requestedPage === null ? locatePage(target, highlightId!) : fetchPage(target, requestedPage)),
  )
  const pageNum = requestedPage ?? list.data?.pageNum ?? 1
  const rows = list.data?.rows ?? []
  const total = list.data?.total ?? 0

  useEffect(() => {
    if (!highlightId || !list.data) return
    document.getElementById(`comment-${highlightId}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }, [highlightId, list.data])

  function onPosted(created: Comment | null) {
    setReplying(null)
    setNotice(created ? 'posted' : 'submitted')
    if (requestedPage === 1) list.reload()
    else setRequestedPage(1)
  }

  async function toggleLike(c: Comment) {
    const key = `${target.kind}:${c.id}`
    const next = !liked.has(key)
    try {
      const count = await publicApi.like(target, c.id, next)
      setLikeCounts((m) => ({ ...m, [c.id]: count }))
      setLiked((prev) => {
        const s = new Set(prev)
        if (next) s.add(key)
        else s.delete(key)
        writeStorage(LIKED_KEY, JSON.stringify([...s]))
        return s
      })
    } catch {
      // 点赞失败不打扰读者
    }
  }

  function likeButton(c: Comment) {
    const on = liked.has(`${target.kind}:${c.id}`)
    return (
      <button
        type="button"
        className={`like-btn${on ? ' liked' : ''}`}
        aria-pressed={on}
        aria-label={on ? t.unlike : t.like}
        onClick={() => toggleLike(c)}
      >
        <Icon name={on ? 'heartFill' : 'heart'} />
        {likeCounts[c.id] ?? c.likeCount}
      </button>
    )
  }

  function replyForm(c: Comment, floorId: number) {
    if (replying !== c.id) return null
    return (
      <CommentForm
        target={target}
        parentId={c.id}
        replyTo={c.nickname}
        submitLabel={t.reply}
        onPosted={onPosted}
        onCancel={() => setReplying(null)}
        key={`reply-${floorId}-${c.id}`}
      />
    )
  }

  function author(c: Comment) {
    const nickname = c.nickname ?? t.anonymousName
    const name = c.website ? (
      <a href={c.website} target="_blank" rel="noopener noreferrer nofollow ugc">
        {nickname}
      </a>
    ) : (
      nickname
    )
    return (
      <>
        <strong className="comment-name">{name}</strong>
        {c.fromAdmin && <span className="badge">{t.adminBadge}</span>}
      </>
    )
  }

  const form = (
    <CommentForm
      target={target}
      submitLabel={target.kind === 'message' ? t.publishMessage : t.publishComment}
      onPosted={onPosted}
    />
  )
  const offset = (pageNum - 1) * PAGE_SIZE

  return (
    <div className="comment-section">
      {formPlacement === 'separate' ? (
        <section className="card comment-composer">
          <ComposerHeader />
          {form}
        </section>
      ) : null}
      <section className="card comment-list-card">
        {formPlacement === 'inline' && (
          <div className="comment-composer inline">
            <h2 className="section-title">{t.title}</h2>
            <ComposerHeader />
            {form}
          </div>
        )}
        {notice && (
          <p className="form-success" role="status">
            {t[notice]}
          </p>
        )}
        {list.error ? <p className="empty">{t.loadError}</p> : null}
        {!list.loading && !list.error && rows.length === 0 && <p className="empty">{t.empty}</p>}
        <ol className="comment-list">
          {rows.map((c, index) => (
            <li
              key={c.id}
              id={`comment-${c.id}`}
              className={`comment-floor${highlightId === c.id ? ' highlighted' : ''}`}
            >
              <div className="comment-head">
                <Avatar comment={c} />
                <div>
                  <div>{author(c)}</div>
                  <time className="comment-time">{formatDateTime(c.createdAt)}</time>
                </div>
                <span className="floor-no">#{total - offset - index}</span>
              </div>
              <p className="comment-content">{c.content}</p>
              <div className="comment-actions">
                {likeButton(c)}
                <button type="button" className="reply-btn" onClick={() => setReplying(replying === c.id ? null : c.id)}>
                  {t.reply}
                </button>
              </div>
              {replyForm(c, c.id)}
              {c.children.length > 0 && (
                <ul className="comment-children">
                  {c.children.map((r) => (
                    <li key={r.id} id={`comment-${r.id}`} className={highlightId === r.id ? 'highlighted' : undefined}>
                      <div>
                        {author(r)}
                        {r.parentId !== null && r.parentId !== c.id && (
                          <span className="reply-to"> @{r.replyToNickname ?? t.anonymousName}</span>
                        )}
                        <span>: {r.content}</span>
                      </div>
                      <div className="comment-actions small">
                        <time className="comment-time">{formatDateTime(r.createdAt)}</time>
                        {likeButton(r)}
                        <button
                          type="button"
                          className="reply-btn"
                          onClick={() => setReplying(replying === r.id ? null : r.id)}
                        >
                          {t.reply}
                        </button>
                      </div>
                      {replyForm(r, c.id)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
        <Pagination pageNum={pageNum} pageSize={PAGE_SIZE} total={total} onChange={setRequestedPage} />
      </section>
    </div>
  )
}

async function fetchPage(target: CommentTarget, pageNum: number) {
  const data = await publicApi.comments(target, pageNum, PAGE_SIZE)
  return { pageNum, rows: data?.rows ?? [], total: data?.total ?? 0 }
}

function containsComment(rows: Comment[], id: number): boolean {
  return rows.some((c) => c.id === id || c.children.some((r) => r.id === id))
}

/** 逐页查找目标评论（顶层或楼中回复）所在的分页；找不到时退回第 1 页 */
async function locatePage(target: CommentTarget, id: number) {
  const first = await fetchPage(target, 1)
  if (containsComment(first.rows, id)) return first
  const pages = Math.min(Math.ceil(first.total / PAGE_SIZE), MAX_LOCATE_PAGES)
  for (let pageNum = 2; pageNum <= pages; pageNum++) {
    const page = await fetchPage(target, pageNum)
    if (containsComment(page.rows, id)) return page
    if (page.rows.length === 0) break
  }
  return first
}

function ComposerHeader() {
  const t = useT().comments
  return (
    <div className="composer-head">
      <span className="avatar placeholder">
        <Icon name="user" />
      </span>
      <div>
        <div>{t.anonymous}</div>
        <small>{t.composerHint}</small>
      </div>
    </div>
  )
}

function Avatar({ comment }: { comment: Comment }) {
  if (comment.avatarUrl) return <img className="avatar" src={resolveFileUrl(comment.avatarUrl)} alt="" />
  return (
    <span className="avatar placeholder">
      <Icon name="user" />
    </span>
  )
}
