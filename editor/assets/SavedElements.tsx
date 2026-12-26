import { t } from '../../src/i18n/index'
import { useEffect, useState } from 'react'
import { Check, ChevronRight, Component, Download, Ellipsis, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { download } from '../model'
import {
  addElement,
  dragElement,
  elementMime,
  loadElement,
  prepareElement,
  updateElement,
  type ElementInfo,
  type PlaceSaved,
  type SaveRequest,
} from './saved-elements'
import './saved-elements.css'

export function ElementPreview({ blob }: { blob?: Blob }) {
  const [url, set] = useState<string>()
  useEffect(() => {
    if (!blob) return
    const src = URL.createObjectURL(blob)
    set(src)
    return () => URL.revokeObjectURL(src)
  }, [blob])
  return url ? <img src={url} alt="" draggable={false} /> : null
}

type FormProps = ({ request: SaveRequest; entry?: never } | { request?: never; entry: ElementInfo }) & {
  close: () => void
  saved?: (info: ElementInfo) => void
}
export function ElementForm({ request, entry, close, saved }: FormProps) {
  const [title, setTitle] = useState((entry ?? request).title)
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof prepareElement>>>()
  const [error, warn] = useState('')
  const [deleted, confirm] = useState(false)
  const [busy, saving] = useState(false)
  useEffect(() => {
    if (!request) return
    let live = true
    prepareElement(request)
      .then((d) => {
        if (live) setDraft(d)
      })
      .catch(() => {
        if (live)
          warn(t('선택한 레이어만으로 미리보기를 만들지 못했습니다. 연결된 레이어나 상위 그룹까지 함께 선택하세요.'))
      })
    return () => {
      live = false
    }
  }, [request])
  const handle = async (action: 'download' | 'save' | 'remove') => {
    if (busy) return
    saving(true)
    warn('')
    try {
      if (entry && action === 'download') {
        const doc = await loadElement(entry)
        const name = entry.title.replace(/[\\/:*?"<>|]/g, '-')
        download(name + '.figure.json', JSON.stringify(doc, null, 2), 'application/json')
        return
      }
      if (entry) await updateElement(entry, action === 'remove' ? null : title.trim())
      else if (draft) {
        const info = await addElement(title.trim(), draft)
        saved?.(info)
      }
      close()
    } catch (e) {
      warn(
        t('내 요소를 변경하지 못했습니다. {0}', (e instanceof Error ? e.message : t('브라우저 저장 공간을 확인하세요.'))),
      )
    } finally {
      saving(false)
    }
  }
  const dims = entry ?? draft?.figure.page
  return (
    <Dialog open onOpenChange={(v) => !v && !busy && close()}>
      <DialogContent className="element-form">
        <DialogTitle>
          <Component />
          {deleted ? t('내 요소에서 삭제') : entry ? t('요소 관리') : t('내 요소에 저장')}
        </DialogTitle>
        <DialogDescription>
          {deleted
            ? t('“{0}”을 보관함에서 삭제합니다. 이미 캔버스에 추가한 복사본은 유지됩니다.', entry!.title)
            : entry
              ? t('이름을 바꾸거나 편집 가능한 파일로 내려받을 수 있습니다.')
              : t('이 브라우저의 모든 파일에서 에셋 → 내 요소로 꺼내 쓸 수 있습니다. 복사본은 따로 편집됩니다.')}
        </DialogDescription>
        <div className="element-image">
          <ElementPreview blob={entry?.preview ?? draft?.preview} />
          {dims ? (
            <small>
              {dims.width} × {dims.height}
            </small>
          ) : (
            !error && t('미리보기 준비 중…')
          )}
        </div>
        {!deleted && (
          <label>
            {t('요소 이름')}
            <Input
              autoFocus
              aria-label={t('요소 이름')}
              value={title}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (!e.nativeEvent.isComposing && e.key === 'Enter' && title.trim() && (entry || draft))
                  void handle('save')
              }}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="element-actions">
          {entry && !deleted && (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                data-ui-hint=""
                aria-label={t('요소 삭제')}
                disabled={busy}
                onClick={() => confirm(true)}
              >
                <Trash2 />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                data-ui-hint="" aria-description={t('Figure JSON 다운로드')}
                disabled={busy}
                onClick={() => void handle('download')}
              >
                <Download />
                {t('JSON 받기')}
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" disabled={busy} onClick={() => (deleted ? confirm(false) : close())}>
            {t('취소')}
          </Button>
          {deleted ? (
            <Button variant="destructive" size="sm" disabled={busy} onClick={() => void handle('remove')}>
              {t('삭제')}
            </Button>
          ) : (
            <Button
              size="sm"
              className="element-save"
              disabled={busy || !title.trim() || !(entry || draft)}
              onClick={() => void handle('save')}
            >
              <Check />
              {entry ? t('변경 저장') : t('저장')}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

type ShelfProps = {
  entries: ElementInfo[]
  place: PlaceSaved
  create?: () => void
  error: boolean
  empty: boolean
}
export function ElementShelf({ entries, place, create, error, empty }: ShelfProps) {
  const [entry, edit] = useState<ElementInfo>()
  const [expanded, expand] = useState(true)
  return (
    <section className="element-shelf">
      <button className="asset-title" aria-expanded={expanded} onClick={() => expand(!expanded)}>
        <ChevronRight />{t('내 요소')}<small>{entries.length}</small>
      </button>
      {expanded && (
        <>
          {error && <p>{t('브라우저 저장소를 열 수 없습니다.')}</p>}
          {entries.length > 0 && (
            <div>
              {entries.map((item) => (
                <article key={item.id}>
                  <button
                    data-asset={'saved-' + item.id}
                    data-ui-hint="" aria-description={item.title}
                    draggable
                    onClick={() => place(item)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      edit(item)
                    }}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'copy'
                      e.dataTransfer.setData(elementMime, item.id)
                      dragElement(item)
                    }}
                    onDragEnd={() => dragElement()}
                  >
                    <span className="asset-preview">
                      <ElementPreview blob={item.preview} />
                    </span>
                    <span>{item.title}</span>
                  </button>
                  <button
                    className="element-more"
                    data-ui-hint="" aria-description={t('요소 관리')}
                    aria-label={t('{0} 관리', item.title)}
                    onClick={() => edit(item)}
                  >
                    <Ellipsis />
                  </button>
                </article>
              ))}
            </div>
          )}
          {empty && !error && !create && <p>{t('레이어를 선택하고 우클릭해 저장하세요.')}</p>}
          {create && (
            <button className="element-add" onClick={create}>
              <Component />
              {t('선택을 내 요소에 저장')}
            </button>
          )}
        </>
      )}
      {entry && <ElementForm entry={entry} close={() => edit(undefined)} />}
    </section>
  )
}
