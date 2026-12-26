import { t } from '../../src/i18n/index'
import { useRef, useState } from 'react'
import { Ellipsis, Star, Download, Expand, Layers2, FolderOpen, ExternalLink, PencilRuler, Link, Copy } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import { caption, libraryLink, openLabel, type Entry, type LibraryMode, type OpenMode } from './library-data'
import './library-item.css'

type Props = {
  row: Entry
  badge: string
  saved: boolean
  toggle: () => void
  preview: () => void
  choose: (row: Entry, img: HTMLImageElement, mode?: LibraryMode | 'layers') => void
  copied: (message: string, manual?: string) => void
}
export function LibraryItem({ row, badge, choose, copied, saved, toggle, preview }: Props) {
  const [menu, showMenu] = useState(false)
  const thumbnail = useRef<HTMLImageElement>(null)
  function select(mode?: LibraryMode | 'layers') {
    if (thumbnail.current) choose(row, thumbnail.current, mode)
  }
  async function copy(mode: OpenMode) {
    const href = libraryLink(row.id, mode)
    try {
      await navigator.clipboard.writeText(href)
      copied(mode === 'blank' ? t('참조 도판과 백지를 여는 링크를 복사했습니다.') : t('기출 도판 링크를 복사했습니다.'))
    } catch {
      copied(t('아래 링크를 선택해 복사하세요.'), href)
    }
  }
  return (
    <div
      className="library-item"
      onContextMenu={(e) => {
        e.preventDefault()
        showMenu(true)
      }}
    >
      <button
        className="library-card"
        data-ui-hint="" aria-description={row.id + ' · ' + row.evidence}
        aria-keyshortcuts="Space"
        onKeyDown={(e) => {
          if (e.key === ' ') {
            e.preventDefault()
            if (!e.repeat) preview()
          }
        }}
        onClick={() => select()}
      >
        <img ref={thumbnail} loading="lazy" alt={row.id} src={'/library/' + row.id + '.png'} />
        <strong>{caption(row)}</strong>
        <span>
          <em className={row.editable ? 'blue' : ''}>{badge}</em>
          {t(row.sub)} · {row.id.split('-').at(-1)}
        </span>
      </button>
      <button
        className="library-save"
        aria-label={t('{0} 즐겨찾기', caption(row))}
        aria-pressed={saved}
        data-ui-hint="" aria-description={saved ? t('즐겨찾기 해제') : t('즐겨찾기')}
        onClick={toggle}
      >
        <Star />
      </button>
      <button
        className="library-peek"
        aria-label={t('{0} 미리보기', caption(row))}
        data-ui-hint="" aria-description={t('미리보기 (Space)')}
        onClick={preview}
      >
        <Expand />
      </button>
      <DropdownMenu open={menu} onOpenChange={showMenu}>
        <DropdownMenuTrigger
          className="library-more"
          aria-label={t('{0} 작업', caption(row))}
          data-ui-hint="" aria-description={t('기출 작업 · 우클릭')}
        >
          <Ellipsis size={17} />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="library-item-menu"
          align="end"
          onPointerUpCapture={(e) => {
            // Right mouse down can open the menu directly under the pointer.
            // Only an intentional primary-button release should select an item.
            if (e.button !== 0 || e.ctrlKey) e.preventDefault()
          }}
        >
          <DropdownMenuItem onSelect={preview}>
            <Expand />
            {t('미리보기')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={toggle}>
            <Star />
            {saved ? t('즐겨찾기 해제') : t('즐겨찾기 추가')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => select('open')}>
            <FolderOpen />
            {openLabel(row)}
          </DropdownMenuItem>
          {row.pixelLayers && row.editable && (
            <DropdownMenuItem onSelect={() => select('layers')}>
              <Layers2 />
              {t('원본 픽셀 레이어로 열기')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => select('blank')}>
            <PencilRuler />
            {t('백지에서 그리기')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => select('reference')}>
            <Layers2 />
            {row.vectorPreview ? t('재구성본 참조') : t('원본만 참조')}
          </DropdownMenuItem>
          {row.pixelLayers && (
            <DropdownMenuItem asChild>
              <a href={'/library/' + row.id + '.png'} download={row.id + '.png'}>
                <Download />
                {t('원본 크기 PNG 저장')}
              </a>
            </DropdownMenuItem>
          )}
          {row.paper && (
            <DropdownMenuItem asChild>
              <a href={row.paper} rel="noreferrer" target="_blank">
                <ExternalLink />
                {t('원문 PDF · ')}{row.paperPage}{t('쪽')}
              </a>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void copy('open')}>
            <Link />
            {t('기출 링크 복사')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void copy('blank')}>
            <Copy />
            {t('백지로 시작하는 링크 복사')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
