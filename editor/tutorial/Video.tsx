import { t } from '../../src/i18n/index'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Grid2x2, Play } from 'lucide-react'
import { assets, boards, bound, type Cue, type Film, useResource } from './course'
import { boardLink, clock, filmLink, galleryLink } from './links'
import { Parts, Pending } from './shared'
import { Player, type Playback } from './Player'
import './video.css'

export default function Video({ film, initialTime }: { film: Film; initialTime: number }) {
  const { data, failed } = useResource<Cue[]>('films/' + film.number)
  return (
    <>
      <div className="watch-heading learn-heading">
        <h1>{t('2028 수능 통합과학')}</h1>
        <Parts selected={film} />
      </div>
      {data ? <Lesson film={film} cues={data} start={bound(initialTime, film.seconds - 0.1)} /> : <Pending failed={failed} />}
    </>
  )
}

function Lesson({ film, cues, start }: { film: Film; cues: Cue[]; start: number }) {
  const video = useRef<Playback>(null)
  const [current, select] = useState(Math.max(0, cues.findLastIndex(c => c.start <= start)))
  const cue = cues[current]
  const board = boards.find(b => b.id === cue.board)
  const playlist = useRef<HTMLDivElement>(null)
  const chapterList = [
    { id: '', label: '', title: t('시작하기'), at: 0 },
    ...boards.filter(b => b.part === film.number),
    { id: 'end', label: '', title: t('마무리'), at: cues.at(-1)!.start },
  ]
  const active = board?.id ?? (current === 0 ? '' : 'end')
  useEffect(() => {
    const list = playlist.current!
    const row = list.querySelector<HTMLElement>('[aria-current=step]')
    if (!row || list.clientHeight >= list.scrollHeight) return
    const offset = row.offsetTop - list.scrollTop
    if (offset < 0 || offset + row.offsetHeight > list.clientHeight) {
      list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2
    }
  }, [active])

  return (
    <div className="watch-desk">
      <div className="watch-main">
        <Player ref={video} film={film} cues={cues} start={start} onCue={select}
          marks={chapterList.map(c => c.at)} />
        <div className="watch-note">
          <div className="current-topic">
            <div className="eyebrow">{board ? board.label + ' · ' + board.title : t('{0}편 · {1}', film.number, film.title)}</div>
            <h2>{cue.action}</h2>
          </div>
          <p>{cue.words}</p>
          <div className="explain-links" onClickCapture={e => {
            if (e.detail > 0) (e.target as Element).closest('button')?.blur()
          }}>
            <button className="control square" aria-label={t('이전 설명')} title={t('이전 설명')} disabled={!current}
              onClick={() => video.current?.seek(cues[current - 1].start)}><ChevronLeft /></button>
            <button className="control square" aria-label={t('다음 설명')} title={t('다음 설명')} disabled={current === cues.length - 1}
              onClick={() => video.current?.seek(cues[current + 1].start)}><ChevronRight /></button>
            <a className="control primary" target="_blank" rel="noopener" onClick={() => video.current?.pause()}
              href={board ? boardLink(board.id, cue.step) : galleryLink(film.number)}>
              <Grid2x2 />{board ? t('한 단계씩 보기') : t('실습 자료 보기')}<ArrowUpRight />
            </a>
          </div>
        </div>
        <div className="watch-hints">
          <p className="watch-tip">{t('‘설명마다 멈춤’을 켜면 한 설명이 끝난 뒤 기다립니다. 스페이스바로 이어 보고 ← → 키로 설명을 옮기세요.')}</p>
          <a href={assets + film.number + '.vtt'} download={'FigureStudio-Science28-0' + film.number + '.vtt'}>{t('한글 자막 받기')}</a>
        </div>
      </div>
      <aside className="playlist" aria-label={t('강의 목차')}>
        <div className="pair"><h2>{t('목차')}</h2><span>{t('도판 {0}개', film.count)}</span></div>
        <div className="playlist-scroll" ref={playlist}>
          {chapterList.map(item => (
            <a key={item.id} aria-current={active === item.id ? 'step' : undefined} href={filmLink(film.number, item.at)}
              onClick={event => {
                if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
                event.preventDefault()
                if (event.detail > 0) event.currentTarget.blur()
                video.current?.seek(item.at, true)
                history.replaceState(null, '', event.currentTarget.href)
                const box = document.querySelector('.movie')!
                if (box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start', behavior: 'instant' })
              }}>
              <time>{clock(item.at)}</time>
              <span>{item.label && <small>{item.label}</small>}<b>{item.title}</b></span>
              {active === item.id && <Play size={12} fill="currentColor" />}
            </a>
          ))}
        </div>
      </aside>
    </div>
  )
}
