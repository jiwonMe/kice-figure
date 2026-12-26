import { t } from '../../src/i18n/index'
import { useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Check, Copy, Download, LayoutGrid, PlayCircle, X } from 'lucide-react'
import { Brand } from '../home/Brand'
import { bundles, films, sources, type Film } from './course'
import { filmLink, galleryLink } from './links'

export function Header({ part, practice }: { part?: number; practice: boolean }) {
  return (
    <header className="learn-header">
      <Brand />
      <nav aria-label={t('튜토리얼 메뉴')}>
        <a href={filmLink(part ?? 1)} aria-current={practice ? undefined : 'page'}><PlayCircle />{t('영상')}</a>
        <a href={galleryLink(practice ? undefined : part)} aria-current={practice ? 'page' : undefined}><LayoutGrid />{t('실습 자료')}</a>
      </nav>
      <a className="open-editor" href="/editor" target="_blank" rel="noopener">
        {t('편집기 열기 ')}<ArrowUpRight size={17} strokeWidth={2.2} />
      </a>
    </header>
  )
}

export function Parts({ selected, practice = false }: { selected?: Film; practice?: boolean }) {
  return (
    <nav className="segments parts" aria-label={practice ? t('실습 자료 선택') : t('영상 선택')}>
      {practice && <a href={galleryLink()} aria-current={!selected ? 'page' : undefined}>{t('전체')}</a>}
      {films.map(f => (
        <a key={f.number} href={practice ? galleryLink(f.number) : filmLink(f.number)}
          aria-current={f === selected ? 'page' : undefined}>
          <span>{t('{0}편', f.number)}</span>{f.title}
        </a>
      ))}
    </nav>
  )
}

export function DownloadLink({ href, name, children }: { href: string; name?: string; children: ReactNode }) {
  return <a className="control" href={href} download={name ?? true}>{children}<Download /></a>
}

export function Footer() {
  return (
    <footer id="downloads" className="learn-footer">
      <div>
        <h2>{t('실습 자료 다운로드')}</h2>
        <p>{t('편집용 도판과 입력 자료를 내려받을 수 있습니다. 단계별 조작 화면은 웹에서 확인하세요.')}</p>
      </div>
      <div className="bundle-list">
        {bundles.map(b => (
          <a className="control" key={b.kind} href={b.url + '?download=1'} download>
            {t('편집용 자료')}
            <span>{Math.round(b.bytes / 1e6)} MB</span><Download />
          </a>
        ))}
      </div>
      <div className="learn-sources">
        <span>{t('자료 출처')}</span>
        {sources.map(([name, href], i) => (
          <a key={href} href={href} title={name} target="_blank" rel="noreferrer">
            {[t('수능 예시문항'), t('교육부 안내서'), t('KoPubWorld 글꼴')][i]}<ArrowUpRight />
          </a>
        ))}
      </div>
    </footer>
  )
}

export function Pending({ failed }: { failed?: boolean }) {
  return (
    <div role="status" className="pending">
      {failed ? <>{t('자료를 불러오지 못했습니다. ')}<button className="control" onClick={() => location.reload()}>{t('다시 시도')}</button></> : t('자료를 불러오는 중…')}
    </div>
  )
}

export function CopyButton({ text, label = t('복사') }: { text: string; label?: string }) {
  const [status, set] = useState('')
  const reset = useRef(0)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      set(t('복사 완료'))
    } catch {
      const code = Array.from(document.querySelectorAll('pre')).find(el => el.textContent === text)
      if (code) {
        const range = document.createRange()
        range.selectNodeContents(code)
        getSelection()?.removeAllRanges()
        getSelection()?.addRange(range)
      }
      set(t('직접 복사해 주세요'))
    }
    clearTimeout(reset.current)
    reset.current = window.setTimeout(() => set(''), 2000)
  }
  return (
    <button className="control copy" onClick={copy} aria-live="polite">
      {status === t('복사 완료') ? <Check /> : <Copy />}{status || label}
    </button>
  )
}

export function Sheet({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  function mount(el: HTMLDialogElement | null) {
    if (!el || el.open) return
    el.showModal()
    el.querySelector('[aria-current=step]')?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }
  return (
    <dialog ref={el => { dialog.current = el; mount(el) }} aria-label={title} onClose={close}
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <div className="learn-sheet">
        <div className="pair"><h2>{title}</h2>
          <button className="round" aria-label={t('닫기')} onClick={() => dialog.current?.close()}><X /></button>
        </div>
        <div className="sheet-scroll">{children}</div>
      </div>
    </dialog>
  )
}
