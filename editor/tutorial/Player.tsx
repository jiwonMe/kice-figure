import { t as tr } from '../../src/i18n/index'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Maximize2, Minimize2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { bound, cover, type Cue, type Film } from './course'
import { clock } from './links'
import { Track } from './Track'

export type Playback = { seek: (time: number, play?: boolean) => void; pause: () => void }
type Props = {
  ref: Ref<Playback>
  film: Film
  cues: Cue[]
  start: number
  marks: number[]
  onCue: (index: number) => void
}

export function Player({ ref, film, cues, start, marks, onCue }: Props) {
  const movie = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const at = (t: number) => Math.max(0, cues.findLastIndex(c => c.start <= t + 0.0001))
  const active = useRef(at(start))
  const pending = useRef<number | null>(start || null)
  const held = useRef(false)
  const paced = useRef(false)
  const [waiting, setWaiting] = useState(false)
  const [pace, setPace] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [sound, setSound] = useState(100)
  const [time, setTime] = useState(start)
  const [failed, setFailed] = useState(false)
  const [expanded, expand] = useState(false)
  const [loading, setLoading] = useState(false)

  function reflect(t: number) {
    setTime(current => Math.abs(t - current) > 0.1 || t === 0 || t >= film.seconds ? t : current)
    const index = at(t)
    if (index !== active.current) {
      active.current = index
      onCue(index)
    }
  }
  function hold(value: boolean) {
    held.current = value
    setWaiting(value)
  }
  // Inspect the actual media clock. A timeupdate event alone can arrive
  // after the next voice-over has already started.
  function sync() {
    const v = video.current
    if (!v || pending.current != null || v.seeking || held.current) return
    const cue = cues[active.current]
    if (paced.current && !v.paused && !v.ended && active.current < cues.length - 1 && v.currentTime >= cue.stop - 0.016) {
      hold(true)
      v.pause()
      if (Math.abs(v.currentTime - cue.stop) > 0.025) v.currentTime = cue.stop
      setTime(cue.stop)
    } else reflect(v.currentTime)
  }
  useEffect(() => {
    if (!playing || !pace) return
    let frame = 0
    function tick() {
      sync()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, pace])

  function play() {
    const v = video.current!
    v.playbackRate = speed
    v.play().catch(e => {
      if (e.name !== 'AbortError' && e.name !== 'NotAllowedError') setFailed(true)
    })
  }
  function seek(target: number, resume = !video.current!.paused) {
    const v = video.current!
    const t = bound(target, film.seconds)
    hold(false)
    if (!resume) v.pause()
    reflect(t)
    if (v.readyState === 0) {
      pending.current = t
      v.preload = 'metadata'
      if (v.networkState === v.NETWORK_EMPTY) v.load()
    } else {
      pending.current = null
      v.currentTime = t
    }
    if (resume) play()
  }
  function toggle() {
    const v = video.current!
    if (!v.paused) return v.pause()
    const i = active.current
    if (v.ended || time >= film.seconds - 0.02) seek(0, true)
    else if (held.current || (pace && cues[i + 1] && time >= cues[i].stop - 0.016)) seek(cues[i + 1].start, true)
    else play()
  }
  function changePace() {
    paced.current = !pace
    setPace(!pace)
    if (pace) hold(false)
  }
  async function full() {
    if (document.fullscreenElement) return document.exitFullscreen()
    if (expanded) return expand(false)
    try {
      await movie.current!.requestFullscreen()
    } catch {
      // The iPhone does not offer element fullscreen in all contexts.
      expand(true)
    }
  }
  useImperativeHandle(ref, () => ({ seek, pause: () => video.current?.pause() }))
  useEffect(() => {
    const change = () => expand(document.fullscreenElement === movie.current)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return
      if (expanded && e.key === 'Escape') { expand(false); return }
      if (e.key === ' ') {
        if ((e.target as Element).closest('button,a')) return
        e.preventDefault()
        if (!e.repeat) toggle()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        const cue = cues[active.current + (e.key === 'ArrowLeft' ? -1 : 1)]
        if (cue) seek(cue.start)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const label = playing ? tr('일시 정지') : tr('재생')
  const PlayIcon = playing ? Pause : Play
  const mute = sound > 0 ? tr('음소거') : tr('음소거 해제')
  const zoom = expanded ? tr('전체 화면 종료') : tr('전체 화면')
  return (
    <div className={'movie' + (expanded ? ' maxed' : '')} ref={movie}
      onClickCapture={event => { if (event.detail > 0) (event.target as Element).closest('button')?.blur() }}>
      <div className="picture">
        <video ref={video} playsInline preload={start > 0 ? 'metadata' : 'none'} src={film.url}
          poster={cover(film.number)} aria-label={tr('{0} 튜토리얼', film.title)} onClick={toggle}
          onLoadedMetadata={e => {
            const v = e.currentTarget
            if (pending.current != null) {
              v.currentTime = pending.current
              pending.current = null
            }
            v.playbackRate = speed
          }}
          onWaiting={() => setLoading(true)} onCanPlay={() => setLoading(false)}
          onPlay={() => setPlaying(true)} onPlaying={() => setLoading(false)}
          onPause={() => { setPlaying(false); setLoading(false) }}
          onEnded={() => setPlaying(false)} onError={() => setFailed(true)}
          onSeeked={() => { setLoading(false); sync() }} onTimeUpdate={sync}
          onVolumeChange={e => setSound(e.currentTarget.muted ? 0 : e.currentTarget.volume * 100)} />
        {!failed && !playing && (!time || time >= film.seconds) &&
          <button className="start" onClick={toggle} aria-label={time ? tr('처음부터 다시 보기') : tr('영상 재생')}>
            {time ? <RotateCcw /> : <Play fill="currentColor" />}</button>}
        {failed && <div className="movie-error" role="alert">
          <span>{tr('영상을 불러오지 못했습니다.')}</span>
          <button className="control" onClick={() => {
            pending.current = time
            setFailed(false)
            video.current!.load()
            play()
          }}>{tr('다시 시도')}</button>
          <a className="control" href={film.url} target="_blank" rel="noreferrer">{tr('영상 파일 열기')}</a>
        </div>}
      </div>
      <div className="movie-controls">
        <Track label={tr('영상 재생 위치')} max={film.seconds} value={time} marks={marks} change={seek} />
        <div className="movie-row">
          <button className="round play" onClick={toggle} title={label} aria-label={label}><PlayIcon fill="currentColor" /></button>
          <time>{clock(time)} <span>/ {clock(film.seconds)}</span></time>
          <button className="round speaker" aria-label={mute} title={mute} onClick={() => {
            const v = video.current!
            if (v.volume === 0) v.volume = 1
            v.muted = sound > 0
          }}>{sound ? <Volume2 /> : <VolumeX />}</button>
          <Track label={tr('음량')} max={100} value={sound} change={n => {
            const v = video.current!
            v.volume = n / 100
            v.muted = n === 0
          }} />
          <div className="segments rates" role="group" aria-label={tr('재생 속도')}>
            {[0.5, 0.75, 1].map(n =>
              <button key={n} aria-pressed={n === speed} onClick={() => {
                setSpeed(n)
                video.current!.playbackRate = n
              }}>{n}×</button>)}
          </div>
          <button className="round repeat" title={tr('이 설명 다시 듣기')} aria-label={tr('이 설명 다시 듣기')}
            onClick={() => seek(cues[active.current].start, true)}><RotateCcw /></button>
          <button className="pace" aria-pressed={pace} data-waiting={waiting} onClick={changePace}>
            <i />{tr('설명마다 멈춤')}
          </button>
          <button className="round fullscreen" aria-label={zoom} title={zoom} onClick={full}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
        <span role="status" className="buffer">{waiting ? tr('설명이 끝났습니다. 재생을 눌러 이어 보세요.') : loading && playing ? tr('영상을 불러오는 중…') : ''}</span>
      </div>
    </div>
  )
}
