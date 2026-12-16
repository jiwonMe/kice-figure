import { SearchField } from '@/components/ui/search-field'
import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  CircleAlert,
  FileDown,
  Frame,
  History,
  LoaderCircle,
  Save,
  Search,
  Trash2,
  X,
  CopyPlus,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { recentFiles, loadDraft, deleteDraft, type DraftStatus, type DraftInfo, type Draft } from './local-drafts'
import { download } from '../model'
import './documents.css'

export const fileName = (input: string) =>
  input
    .replace(/[\\/<>:"|?*\u0000-\u001F]/g, '-')
    .trim()
    .replace(/(\.figure)?\.json$/i, '')
    .slice(0, 140)
    .trim()
export type DocumentActions = {
  title: string
  rename: (s: string) => void
  recent: () => void
  status: DraftStatus
  save: () => void
}
export const storageLabel = window.figureStudio ? '이 앱' : '이 브라우저'
const statusLabel: Record<DraftStatus, string> = {
  downloaded: 'JSON으로 내보냄',
  writing: storageLabel + '에 저장 중',
  empty: '최근 문서 열기',
  saved: storageLabel + '에 저장됨',
  failure: '저장 실패 · JSON으로 내보내세요',
  fork: '다른 탭에서 편집되어 사본으로 저장됨',
}
export function DocumentName({
  name,
  library,
  local,
}: {
  name: string
  library: () => void
  local: DocumentActions
}) {
  const [editing, edit] = useState(false)
  const cancelled = useRef(false)
  const Icon =
    local.status === 'failure'
      ? CircleAlert
      : local.status === 'writing'
        ? LoaderCircle
        : local.status === 'saved'
          ? Check
          : local.status === 'fork'
            ? CopyPlus
            : History
  function change() {
    cancelled.current = false
    edit(true)
  }
  return (
    <div className="document-bar">
      {editing ? (
        <input
          autoFocus
          defaultValue={local.title}
          aria-label="문서 이름"
          maxLength={140}
          onFocus={(e) => e.target.select()}
          onBlur={(e) => {
            const value = fileName(e.currentTarget.value)
            if (value && !cancelled.current) local.rename(value)
            edit(false)
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.keyCode === 229) return
            if (e.key === 'Escape') {
              cancelled.current = true
              e.currentTarget.blur()
            }
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      ) : (
        <button
          className="document-title"
          data-ui-hint="" aria-description={name + ' · 더블클릭하여 이름 변경'}
          aria-label={'문서 이름 변경 · ' + name}
          onDoubleClick={change}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'F2') change()
          }}
        >
          <span>{name}</span>
        </button>
      )}
      <button
        className="filename"
        data-ui-hint=""
        aria-label="기출 라이브러리 열기"
        onClick={library}
      >
        <ChevronDown />
      </button>
      <div className="spacer" />
      <button
        className="document-state"
        data-state={local.status}
        aria-label="최근 문서"
        data-ui-hint="" aria-description={statusLabel[local.status] + ' · 최근 문서'}
        onClick={local.recent}
      >
        <Icon className="save-badge" />
        <History className="history-icon" />
        <span className="sr-only" role="status">
          {statusLabel[local.status]}
        </span>
      </button>
    </div>
  )
}
function Thumbnail({ item }: { item: DraftInfo }) {
  const [src, set] = useState('')
  useEffect(() => {
    if (!item.thumbnail) return
    const url = URL.createObjectURL(item.thumbnail)
    set(url)
    return () => URL.revokeObjectURL(url)
  }, [item.thumbnail])
  return <div className="draft-preview">{src ? <img src={src} alt="" /> : <Frame />}</div>
}
export function RecentDocuments({
  ready,
  current,
  restore,
  forget,
  close,
}: {
  ready: Promise<void>
  current?: string
  restore: (d: Draft) => Promise<void>
  forget: (id: string) => void
  close: () => void
}) {
  const [files, show] = useState<DraftInfo[]>()
  const [remove, question] = useState<string>()
  const [query, search] = useState('')
  const [error, warn] = useState('')
  const [busy, set] = useState(false)
  useEffect(() => {
    let active = true
    void ready
      .then(recentFiles)
      .then((rows) => {
        if (active) show(rows)
      })
      .catch(() => {
        if (active) warn('저장소를 열 수 없습니다. JSON 파일로 내보내 작업을 보관하세요.')
      })
    return () => {
      active = false
    }
  }, [ready])
  const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s/g, '')
  const visible = files?.filter((item) => norm(item.title).includes(norm(query)))
  async function run(task: () => Promise<void>) {
    if (busy) return
    set(true)
    warn('')
    try {
      await task()
    } catch (e) {
      warn(e instanceof Error ? e.message : '문서를 열 수 없습니다.')
    } finally {
      set(false)
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent className="recent-dialog">
        <header>
          <DialogTitle>
            <History />
            최근 문서
          </DialogTitle>
          <DialogDescription>
            {storageLabel}에 자동 저장됩니다. 다른 기기에서 쓰거나 오래 보관하려면 JSON으로 내보내세요.
          </DialogDescription>
        </header>
        <label className="draft-search">
          <Search />
          <SearchField
            value={query}
            name="최근 문서 검색"
            placeholder="이름으로 검색"
            onValueChange={search}
          />
        </label>
        {error && (
          <div className="draft-error" role="alert">
            {error}
          </div>
        )}
        <div className="draft-list" aria-busy={busy || (!files && !error)}>
          {!error && !files && <p>불러오는 중…</p>}
          {!error && !visible?.length && files && (
            <p>{query ? '일치하는 문서가 없습니다.' : '아트보드에서 그리기 시작하면 여기에 저장됩니다.'}</p>
          )}
          {visible?.map((item) => (
            <div key={item.id} data-current={item.id === current} className="draft-row">
              <button
                className="draft-open"
                disabled={busy || remove === item.id}
                data-ui-hint="" aria-description={item.title}
                aria-label={'열기 · ' + item.title}
                onClick={() =>
                  run(async () => {
                    const saved = await loadDraft(item.id)
                    await restore(saved)
                    close()
                  })
                }
              >
                <Thumbnail item={item} />
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    {item.fork ? '사본 · ' : ''}
                    {item.id === current ? '현재 문서 · ' : ''}
                    {Math.round(item.width)} × {Math.round(item.height)} · 레이어 {item.count}개
                  </small>
                  <time>
                    {new Date(item.timestamp).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })}
                  </time>
                </div>
              </button>
              {remove === item.id ? (
                <div className="draft-confirm">
                  <span>이 기기에서 삭제할까요?</span>
                  <button onClick={() => question(undefined)} aria-label="취소">
                    <X />
                  </button>
                  <button
                    disabled={busy}
                    className="draft-remove"
                    onClick={() =>
                      run(async () => {
                        await deleteDraft(item)
                        forget(item.id)
                        question(undefined)
                        show((files) => files?.filter((f) => f.id !== item.id))
                      })
                    }
                  >
                    삭제
                  </button>
                </div>
              ) : (
                <>
                  <button
                    disabled={busy}
                    data-ui-hint="" aria-description="JSON 내보내기"
                    aria-label={'내보내기 · ' + item.title}
                    onClick={() =>
                      run(async () => {
                        const saved = await loadDraft(item.id)
                        download(
                          saved.title + '.figure.json',
                          JSON.stringify(saved.doc, null, 2),
                          'application/json',
                        )
                      })
                    }
                  >
                    <FileDown />
                  </button>
                  <button
                    disabled={busy}
                    data-ui-hint="" aria-description="저장된 문서 삭제"
                    aria-label={'삭제 · ' + item.title}
                    onClick={() => question(item.id)}
                  >
                    <Trash2 />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
        <footer>
          <Save /> 직접 올린 원본은 ‘원본도 저장’을 켠 도판에만 보관합니다.
        </footer>
      </DialogContent>
    </Dialog>
  )
}
