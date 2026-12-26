import { changeLocale } from '../i18n/boot'
import { locale } from '../../src/i18n/index'
import { t } from '../../src/i18n/index'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ArrowUpRight, BookOpen, ChevronDown, Menu, Pause, Play, Plus, X } from 'lucide-react'
import { Brand } from './Brand'
import { Explore } from './Explore'
import { Downloads } from './Downloads'
import { Canvas } from './Canvas'
import { examples } from './examples'
import megastudy from './art/logos/megastudy.svg'
import sdij from './art/logos/sdij.svg'
import mimac from './art/logos/mimac.svg'
import etoos from './art/logos/etoos.svg'
import seoul from './art/logos/seoul.webp'
import gyeonggi from './art/logos/gyeonggi.webp'
import './home.css'

type Playback = { playing: boolean; togglePlayback: () => void }

function PlaybackButton({ playing, togglePlayback }: Playback) {
  const label = playing ? t('애니메이션 일시 정지') : t('애니메이션 재생')
  const Icon = playing ? Pause : Play
  return (
    <button className="home-motion" title={label} aria-label={label} onClick={togglePlayback}>
      <span>{label}</span><Icon size={16} fill="currentColor" strokeWidth={1.5} />
    </button>
  )
}

function Navigation({ guide, playback }: { guide: () => void; playback: Playback }) {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState(false)
  const menu = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const samples = useRef<HTMLButtonElement>(null)
  function close() {
    setList(false)
    setOpen(false)
  }
  useEffect(() => {
    if (!open && !list) return
    const outside = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) close()
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (list) {
        setList(false)
        samples.current?.focus()
      } else {
        setOpen(false)
        toggle.current?.focus()
      }
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open, list])
  return (
    <header id="top" className="home-header">
      <Brand />
      <nav aria-label={t('주 메뉴')} ref={menu}>
        <button ref={toggle} className="nav-toggle" aria-label={t('메뉴')} aria-expanded={open}
          aria-controls="home-nav" onClick={() => open ? close() : setOpen(true)}>
          {open ? <X /> : <Menu />}
        </button>
        <div id="home-nav" className={open ? 'nav-links expanded' : 'nav-links'}>
          <a href="#explore" onClick={close}>{t('기능 소개')}</a>
          <div className="nav-examples">
            <button ref={samples} aria-expanded={list} aria-controls="samples" onClick={() => setList(!list)}>
              {t('도판 예제 ')}<ChevronDown size={15} />
            </button>
            <div id="samples" hidden={!list}>
              {examples.map(example => (
                <a href={example.href} key={example.id}>
                  <example.Art />
                  <span><small>{example.subject}</small>{example.title}</span>
                  <ArrowUpRight size={16} />
                </a>
              ))}
            </div>
          </div>
          {!window.figureStudio && <a href="#tutorials" onClick={close}>{t('튜토리얼')}</a>}
          <a href="#library" onClick={close}>{t('기출 라이브러리')}</a>
          <button onClick={() => { close(); guide() }}>{t('사용 가이드')}</button>
          {!window.figureStudio && <a href="#download" onClick={close}>{t('앱 다운로드')}</a>}
          <button lang={locale() === 'ko' ? 'en' : 'ko'} onClick={() => changeLocale(locale() === 'ko' ? 'en' : 'ko')}>
            {locale() === 'ko' ? 'English' : '한국어'}
          </button>
          <PlaybackButton {...playback} />
        </div>
      </nav>
      <a className="open-editor" href="/editor">{t('편집기 열기 ')}<ArrowUpRight size={17} strokeWidth={2.2} /></a>
    </header>
  )
}

function Introduction() {
  return (
    <section className="introduction" aria-labelledby="home-title">
      <h1 id="home-title">{t('문항에 꼭 맞는')}<br />{t('도판을 그리세요.')}</h1>
      <p>{t('수능·모의평가 기출 도판을 골라 브라우저에서 바로 편집하세요.')}</p>
      <a className="home-primary" href="/editor?new"><Plus size={18} />{t('새 도판 만들기')}</a>
    </section>
  )
}

function Organizations() {
  return (
    <section className="home-organizations" aria-labelledby="organizations-title">
      <h2 id="organizations-title">{t('Figure Studio를 사용하는 곳들')}</h2>
      <div>
        <img src={megastudy} alt={t('메가스터디')} width={148} height={32} />
        <img src={sdij} alt={t('시대인재')} width={97} height={25} />
        <img src={mimac} alt={t('대성마이맥')} width={156} height={19} />
        <img src={etoos} alt={t('이투스')} width={96} height={24} />
        <img src={seoul} alt={t('서울특별시교육청')} width={156} height={35} />
        <img src={gyeonggi} alt={t('경기도교육청')} width={150} height={43} />
      </div>
    </section>
  )
}

function Home() {
  const guide = useRef<HTMLDialogElement>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [playing, play] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => play(!motion.matches)
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [])
  const playback = { playing, togglePlayback: () => play(value => !value) }
  function help() {
    setHelpOpen(true)
    guide.current?.showModal()
  }
  return (
    <>
      <Navigation guide={help} playback={playback} />
      <main>
        <Introduction />
        <Canvas help={help} running={playing && !helpOpen} playback={<PlaybackButton {...playback} />} />
        {!window.figureStudio && <Organizations />}
        <Explore />
        {!window.figureStudio && <Downloads />}
      </main>
      <footer className="home-footer">
        <Brand />
        <div>
          <a href={(window.figureStudio ? 'https://www.kiceditor.com' : '') + `/${locale()}/terms`}
            target={window.figureStudio ? '_blank' : undefined} rel="noopener noreferrer">{t('이용 약관')}</a>
          <a href={(window.figureStudio ? 'https://www.kiceditor.com' : '') + `/${locale()}/privacy`}
            target={window.figureStudio ? '_blank' : undefined} rel="noopener noreferrer">{t('개인정보 처리방침')}</a>
          <a href="#top">{t('맨 위로 ↑')}</a>
        </div>
      </footer>
      <dialog ref={guide} className="home-guide" aria-labelledby="guide-title" onClose={() => setHelpOpen(false)}
        onClick={event => { if (event.target === guide.current) guide.current?.close() }}>
        <div>
          <button className="guide-close" aria-label={t('사용 가이드 닫기')} onClick={() => guide.current?.close()}><X /></button>
          <BookOpen size={26} />
          <h2 id="guide-title">{t('Figure Studio 사용 가이드')}</h2>
          <h3>{t('캔버스에서 도판을 움직여 보세요')}</h3>
          <p>{t('도판을 끌어 옮기거나 아래 도구로 그려 보세요. 선택 도구로 도판을 누르면 예제가 편집기에서 열립니다. 캔버스에 그린 선은 저장되지 않습니다.')}</p>
          <h3>{t('빈 도판이나 기출로 시작하세요')}</h3>
          <p><a href="/editor?new">{t('새 도판 만들기')}</a>{t('로 시작해 ')}<kbd>I</kbd>{t('를 누르면 그래프, 지도, 실험 장치 등을 넣을 수 있습니다. ')}<a href="/editor?library">{t('기출 라이브러리')}</a>{t('에서는 과목과 문항 번호로 찾을 수 있습니다.')}</p>
          <h3>{t('편집하고 내보내세요')}</h3>
          <p>{t('도판을 선택해 손잡이를 끌거나 속성에서 값을 바꾸세요. 내보내기에서 인쇄용 SVG를 받을 수 있습니다. 이 브라우저에 저장한 작업은 편집기 메뉴의 최근 문서에서 다시 열 수 있습니다.')}</p>
          {!window.figureStudio && <p className="guide-tutorial"><a href="/tutorial">{t('통합과학 튜토리얼 영상')}</a>{t('과 ')}<a href="/tutorial/practice">{t('실습 자료')}</a>{t('로 한 단계씩 따라 그려 보세요.')}</p>}
          <a href="/editor" className="home-primary">{t('편집기 열기 ')}<ArrowRight size={18} /></a>
        </div>
      </dialog>
    </>
  )
}

document.getElementById('startup')?.remove()
createRoot(document.getElementById('root')!).render(<Home />)
