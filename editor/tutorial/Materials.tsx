import { t as tr, localeTag } from '../../src/i18n/index'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Minus, Plus } from 'lucide-react'
import { assets, original, result, type Board, type Lesson } from './course'
import { CopyButton, DownloadLink } from './shared'

type Props = { b: Board; lesson: Lesson }
const layers = [tr('원문'), tr('완성본'), tr('겹쳐 보기')]
export function Compare({ b, lesson }: Props) {
  const [image, show] = useState(1)
  const [zoom, scale] = useState(1)
  const area = useRef<HTMLDivElement>(null)
  const { score, paths, images, layers: count } = lesson
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        show(e.key === 'ArrowLeft' ? 0 : 1)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  function resize(value: number) {
    const el = area.current!
    const left = (el.scrollLeft + el.clientWidth / 2) * value / zoom - el.clientWidth / 2
    const top = (el.scrollTop + el.clientHeight / 2) * value / zoom - el.clientHeight / 2
    scale(value)
    requestAnimationFrame(() => el.scrollTo({ left, top, behavior: 'instant' }))
  }
  return (
    <section className="comparison">
      <div className="pair">
        <div className="segments" role="group" aria-label={tr('비교 화면 선택')}>
          {layers.map((name, i) => <button key={name} aria-pressed={i === image} onClick={() => show(i)}>{name}</button>)}
        </div>
        <div className="actions">
          <button className="control square" aria-label={tr('그림 축소')} disabled={zoom === 1}
            onClick={() => resize(zoom - .5)}><Minus /></button>
          <button className="zoom-label" aria-label={tr('화면에 맞추기')} onClick={() => resize(1)}>{zoom * 100}%</button>
          <button className="control square" aria-label={tr('그림 확대')} disabled={zoom === 4}
            onClick={() => resize(zoom + .5)}><Plus /></button>
        </div>
      </div>
      <div className="compare-area" ref={area} tabIndex={0} aria-label={tr('도판 비교')}>
        <div style={{ width: zoom * 100 + '%', height: zoom * 100 + '%' }}>
          {[original(b), result(b), assets + 'proof/' + b.id + '.png'].map((src, i) =>
            <img key={src} hidden={i !== image} src={src} alt={b.label + ' ' + layers[i]} />)}
        </div>
      </div>
      <div className="legend">
        {image === 2 ? <div>
          <span><i className="cyan" />{tr('원문에만 있는 부분')}</span>
          <span><i className="pink" />{tr('완성본에만 있는 부분')}</span>
          <span><i />{tr('겹치는 부분')}</span>
        </div> : <span>{tr('← 키로 원문을, → 키로 완성본을 보세요.')}</span>}
        <span>{tr('{0}개 레이어', count)}{paths > 0 && tr(' · 윤곽 경로 {0}개', paths.toLocaleString(localeTag()))}{images > 0 && tr(' · 사진 {0}장', images)}</span>
      </div>
      <div className="diff-summary">
        <div><h2>{tr('윤곽 비교')}</h2>
          <p>{tr('긴 변을 1,000픽셀로 맞췄을 때 상대 그림의 가장 가까운 윤곽이 2픽셀 이내에 있는 비율입니다. 글꼴, 음영과 선의 가장자리에 차이가 남을 수 있습니다.')}</p>
        </div>
        <div><b>{score.within2Reference.toFixed(2)}%</b>{tr('원문 → 완성본')}</div>
        <div><b>{score.within2Output.toFixed(2)}%</b>{tr('완성본 → 원문')}</div>
      </div>
    </section>
  )
}

const textFile = (value: string, type = 'plain') => 'data:text/' + type + ';charset=utf-8,' + encodeURIComponent(value)

export function Inputs({ b, lesson, at, ai }: Props & { at: (i: number) => void; ai: () => void }) {
  const { tables, steps, chapters } = lesson
  const words = steps.flatMap((s, i) => s.kind === 'write' && s.value ? [{
    title: chapters.find(c => c.start <= i && i < c.end)!.label,
    step: i, text: s.value, label: s.value.includes('\n') ? tr('문단') : s.label,
  }] : [])
  const all: { label: string; step: number; title: string; text: string; file?: string }[] = [
    ...tables.map((t, i) => ({ ...t, title: t.title === tr('표 붙여넣기') ? tr('표 {0}', (i + 1)) : t.title, label: tr('표 · 그래프') })),
    ...words,
  ]
  return (
    <section className="input-data">
      <div className="input-guide">
        <h2>{tr('화면에서 사용한 입력값')}</h2>
        <p>{tr('표는 첫 셀을 선택해 통째로 붙여 넣으세요. 셀 안의 줄바꿈은 큰따옴표로 묶여 있습니다. 문단은 텍스트 상자 하나에 붙여 넣습니다. 좁은 공백은 원문에 맞춘 간격입니다.')}</p>
        {!!tables.length && <p>{tr('인쇄된 수치가 없는 곳은 그림을 보고 추정했습니다. 좌표의 소수 자릿수가 실제 관측 정밀도를 의미하지는 않습니다.')}</p>}
        <div className="actions">
          {!!words.length && <DownloadLink href={textFile(words.map(w => w.text).join('\n\n'))} name={b.id + '.txt'}>{tr('본문 모음')}</DownloadLink>}
          <button className="control" onClick={ai}>{tr('AI로 읽기')}<ArrowRight /></button>
        </div>
      </div>
      <div className="copy-grid">
        {all.map(v =>
          <article key={v.step}>
            <div className="pair">
              <div><small>{tr('{0} · {1}단계', v.label, v.step + 1)}</small><h3>{v.title}</h3></div>
              <div className="actions">
                {v.file && <DownloadLink href={textFile(v.text, 'tab-separated-values')} name={v.file.split('/').pop()}>TSV</DownloadLink>}
                <CopyButton text={v.text} label={tr('전체 복사')} />
              </div>
            </div>
            <pre tabIndex={0} className={v.file ? 'table' : ''}>{v.text}</pre>
            <button className="quiet-button" onClick={() => at(v.step)}>{tr('이 조작 보기')}<ArrowRight /></button>
          </article>)}
        {!all.length && <div className="pending">
          {tr('각 단계에서 도구에 입력한 수치를 확인하세요.')}
          <button className="control" onClick={() => at(0)}>{tr('첫 단계 보기')}<ArrowRight /></button>
        </div>}
      </div>
    </section>
  )
}

export function Prompt({ b, lesson, data }: Props & { data: () => void }) {
  return (
    <div className="prompt-grid">
      <section>
        <div className="pair">
          <h2>{tr('원문')}</h2>
          <DownloadLink href={original(b)} name={b.id + '.png'}>{tr('원문 PNG')}</DownloadLink>
        </div>
        <img src={original(b)} alt={tr('{0} {1} 원문', b.label, b.title)} />
      </section>
      <section>
        <div className="pair"><h2>{tr('AI에 요청할 문장')}</h2><CopyButton text={lesson.ai} label={tr('요청문 복사')} /></div>
        <p>{tr('이미지를 읽을 수 있는 AI에 원문 PNG를 첨부하고 아래 문장을 붙여 넣으세요. 이 페이지에서는 파일을 외부에 전송하지 않습니다.')}</p>
        <pre tabIndex={0}>{lesson.ai}</pre>
        <h3>{tr('붙여 넣기 전 확인')}</h3>
        <p>{tr('숫자와 단위, 기호, 축의 방향을 원문과 대조하세요. 눈금 사이의 값은 추정치입니다. 빠진 값은 짐작해서 채우지 마세요.')}</p>
        <button className="control primary" onClick={data}>{tr('입력 자료와 비교')}<ArrowRight /></button>
      </section>
    </div>
  )
}
