import { t, localeTag } from '../../src/i18n/index'
import { Slider } from '@/components/ui/slider'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Columns2,
  Eye,
  FilePenLine,
  FolderOpen,
  Layers2,
  PencilRuler,
  Star,
  X,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { caption, openLabel, readFigure, type Entry, type LibraryMode } from './library-data'
import { draw, type Drawing } from '../render'
import './library-preview.css'

type View = 'original' | 'render' | 'compare'
type Props = {
  row: Entry
  position: number
  total: number
  move: (by: number) => void
  close: () => void
  restore: () => void
  choose: (row: Entry, image: HTMLImageElement, mode: LibraryMode) => void
  intent: LibraryMode
  saved: boolean
  toggle: () => void
}

function useDrawing(id: string, requested: boolean) {
  const [loaded, set] = useState<{ id: string; drawing?: Drawing }>()
  useEffect(() => {
    if (!requested || id === loaded?.id) return
    let active = true
    // Debounce rapid browsing, particularly before compiling detailed maps.
    const timer = window.setTimeout(async () => {
      try {
        const drawing = await draw(await readFigure(id))
        if (active) set({ id, drawing })
      } catch {
        if (active) set({ id })
      }
    }, 80)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [requested, id, loaded?.id])
  return loaded?.id === id ? loaded : undefined
}

export function LibraryPreview({
  row,
  position,
  total,
  move,
  close,
  restore,
  choose,
  intent,
  saved,
  toggle,
}: Props) {
  const [requested, view] = useState<View>('original')
  const current = row.editable && !row.vectorPreview ? requested : 'original'
  const [split, divide] = useState(50)
  const loaded = useDrawing(row.id, current !== 'original')
  const image = useRef<HTMLImageElement>(null)
  const use = (mode: LibraryMode) => image.current && choose(row, image.current, mode)
  const open = openLabel(row)
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent
        className="library-preview"
        showCloseButton={false}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          restore()
        }}
        onKeyDown={(e) => {
          if (
            e.nativeEvent.isComposing ||
            e.metaKey ||
            e.ctrlKey ||
            e.altKey ||
            e.target instanceof HTMLInputElement
          )
            return
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            move(e.key === 'ArrowLeft' ? -1 : 1)
          } else if (e.key === ' ' && e.target === e.currentTarget) {
            e.preventDefault()
            close()
          } else if (e.key === 'Enter' && e.target === e.currentTarget) {
            e.preventDefault()
            use(intent)
          }
        }}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.target as HTMLElement)?.focus({ preventScroll: true })
        }}
      >
        <div className="peek-heading">
          <div>
            <DialogTitle>{caption(row)}</DialogTitle>
            <DialogDescription>
              {t(row.sub)} · {row.id.split('-').at(-1)} · {row.parameterCount
                ? t('속성 → 도판 변수 {0}개', row.parameterCount)
                : row.editable ? t('요소별 편집 가능') : row.pixelLayers ? t('픽셀 레이어 {0}개', row.pixelLayers) : t('이미지')}
            </DialogDescription>
          </div>
          <button className="peek-star" aria-pressed={saved} aria-label={t('즐겨찾기')} onClick={toggle}>
            <Star />
          </button>
          <button aria-label={t('미리보기 닫기')} data-ui-hint="" aria-description={t('닫기 (Esc)')} onClick={close}>
            <X />
          </button>
        </div>
        <div className="peek-nav">
          <div className="peek-views" role="group" aria-label={t('비교 방식')}>
            {row.vectorPreview ? <span>{t('벡터 재구성본')}</span> : (
              <button aria-pressed={current === 'original'} onClick={() => view('original')}>
                <Eye />
                {t('원본')}
              </button>
            )}
            {row.editable && !row.vectorPreview && (
              <>
                <button aria-pressed={current === 'render'} onClick={() => view('render')}>
                  <FilePenLine />
                  {t('편집본')}
                </button>
                <button aria-pressed={current === 'compare'} onClick={() => view('compare')}>
                  <Columns2 />
                  {t('비교')}
                </button>
              </>
            )}
          </div>
          <div className="peek-steps">
            <button
              aria-label={t('이전 기출')}
              data-ui-hint="" aria-description={t('이전 기출 (←)')}
              disabled={position === 0}
              onClick={() => move(-1)}
            >
              <ArrowLeft />
            </button>
            <span>
              {position + 1} / {total.toLocaleString(localeTag())}
            </span>
            <button
              aria-label={t('다음 기출')}
              data-ui-hint="" aria-description={t('다음 기출 (→)')}
              disabled={position + 1 >= total}
              onClick={() => move(1)}
            >
              <ArrowRight />
            </button>
          </div>
        </div>
        <div className="peek-page" data-view={current}>
          <img ref={image} key={row.id} alt={caption(row) + (row.vectorPreview ? t(' 재구성본') : t(' 원본'))} src={'/library/' + row.id + '.png'} />
          {current !== 'original' &&
            (loaded?.drawing ? (
              <>
                <div
                  role="img"
                  aria-label={t('편집 도판 미리보기')}
                  className="peek-vector"
                  style={{ clipPath: current === 'compare' ? 'inset(0 0 0 ' + split + '%)' : undefined }}
                  dangerouslySetInnerHTML={{ __html: loaded.drawing.svg }}
                />
                {current === 'compare' && (
                  <>
                    <span className="peek-split" style={{ left: split + '%' }} />
                    <Slider
                      min={0}
                      max={100}
                      value={split}
                      aria-label={t('원본과 편집본 비교 경계')}
                      aria-valuetext={t('원본 {0}%, 편집본 {1}%', split, (100 - split))}
                      onValueChange={divide}
                    />
                    <span className="peek-old">{t('원본')}</span>
                    <span className="peek-new">{t('편집본')}</span>
                  </>
                )}
              </>
            ) : (
              <span role="status" className="peek-status">
                {loaded ? t('편집본을 불러오지 못했습니다. 원본을 표시합니다.') : t('편집본을 그리고 있어요…')}
              </span>
            ))}
        </div>
        <div className="peek-actions">
          <button data-primary={intent === 'reference'} onClick={() => use('reference')}>
            <Layers2 />
            {row.vectorPreview ? t('재구성본 참조') : t('원본만 참조')}
          </button>
          <button data-primary={intent === 'blank'} onClick={() => use('blank')}>
            <PencilRuler />
            {t('백지에서 그리기')}
          </button>
          <button data-primary={intent === 'open'} onClick={() => use('open')}>
            <FolderOpen />
            {open}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
