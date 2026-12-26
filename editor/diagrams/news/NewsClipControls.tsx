import { t as tr } from '../../../src/i18n/index'
import { newsLayout } from '../../../src/diagrams/news/layout'
import { sampleHeadline, sampleMasthead } from '../../../src/diagrams/news/preset'
import type { NewsClipMark } from '../../../src/diagrams/news/types'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Section } from '../../properties/PropertyControls'
import { CardBody } from '../CardControls'
import './news.css'

const formats = [
  [tr('제호와 제목'), true, true],
  [tr('제목만'), false, true],
  [tr('제호만'), true, false],
  [tr('본문만'), false, false],
] as const

export function NewsClipControls(props: ScienceProps<NewsClipMark>) {
  const { mark: m, dataTab } = props
  const { change, text, num, toggle, set, choose, clear } = controls(props)
  const g = newsLayout(m)
  const title = m.showHeadline ?? m.headline !== undefined,
    source = m.showMasthead ?? m.masthead !== undefined
  const article = (
    <Section name={tr('신문 스크랩')}>
      <div className="news-formats" role="group" aria-label={tr('신문 머리 형식')}>
        {formats.map(([label, s, t]) => (
          <button
            key={label}
            type="button"
            aria-pressed={s === source && t === title}
            onClick={() =>
              change({
                ...m,
                showHeadline: t,
                showMasthead: s,
                ...(t && !m.headline?.trim() ? { headline: sampleHeadline } : {}),
                ...(s && !m.masthead?.trim() ? { masthead: sampleMasthead } : {}),
              })
            }
          >
            <svg viewBox="0 0 42 32" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden>
              <path opacity={0.55} d="M1 30V1H41V30q-4-2-8 0t-8 0t-8 0t-8 0t-8 0Z" />
              {s && <path d="M17 5H37" />}
              {t && <path strokeWidth={2.5} d={'M8 ' + (s ? 10 : 6) + 'H34'} />}
              <path opacity={0.7} d={'M5 ' + (s && t ? 14 : 11) + 'H37M5 18H37M5 22H37M5 26H28'} />
              {!s && !t && <path opacity={0.7} d="M5 6H37" />}
            </svg>
            {label}
          </button>
        ))}
      </div>
      {source && text(['masthead'], tr('제호·날짜'))}
      {title && text(['headline'], tr('기사 제목'))}
      <CardBody label={tr('기사 본문')} text={m.text} change={(v) => set(['text'], v, true)} />
    </Section>
  )
  if (dataTab) return article
  return (
    <>
      {article}
      <Section name={tr('지면과 글자')}>
        {num(['width'], tr('지면 너비'), g.frame, g.minimum, 4000)}
        {num(['fontSize'], tr('글자 크기'), g.fs, 1, 200)}
        {num(['leading'], tr('줄 간격'), g.leading, g.fs * 1.06, 500)}
        {title && num(['headlineSize'], tr('제목 크기'), g.titleSize, 1, 220)}
        {source && num(['mastheadSize'], tr('제호 크기'), g.labelSize, 1, 200)}
        {g.labels.length > 1 && num(['headlineLeading'], tr('제목 줄 간격'), g.titleLeading, g.titleSize, 500)}
        {num(['blankWidth'], tr('답란 너비'), g.fs * 3.25, 1, 2000)}
        {choose(['font'], tr('글꼴'), { 'kice:gothic': tr('고딕'), 'kice:serif': tr('명조') })}
        {choose(['align'], tr('본문 정렬'), { justify: tr('양쪽 맞춤'), left: tr('왼쪽 맞춤') })}
        {toggle(['wrap'], tr('자동 줄바꿈'), true)}
        {num(['paddingX'], tr('좌우 여백'), g.pad, 0, 500)}
        {num(['paddingY'], tr('상하 여백'), g.top, 0, 500)}
        {g.strip && num(['bodyGap'], tr('본문 위 간격'), g.gap, 0, 500)}
        {g.strip && num(['bandPadding'], tr('제목 띠 여백'), g.stripPad, 0, 500)}
        {m.height !== undefined && (
          <div className="science-row">
            <button onClick={() => clear(['height'])}>{tr('내용에 맞게 높이 줄이기')}</button>
          </div>
        )}
      </Section>
      <Section name={tr('절취선과 색')}>
        {choose(['edge'], tr('절취선'), { torn: tr('톱니와 물결'), wave: tr('아래 물결'), straight: tr('직선') })}
        {g.edge !== 'straight' && (
          <>
            {num(['waveDepth'], tr('물결 깊이'), g.depth, 0, 200)}
            {num(['waveLength'], tr('물결 간격'), g.waveLength, 1, 2000)}
          </>
        )}
        {num(['strokeWidth'], tr('외곽선 굵기'), 1, 0.1, 30)}
        {g.strip && num(['ruleWidth'], tr('제목 윗줄 굵기'), g.ruleWidth, 0, 40)}
        {g.strip && text(['bandFill'], tr('제목 배경'), '#e5e5e5')}
        {text(['fill'], tr('지면 색'), 'white')}
        {text(['stroke'], tr('글자와 선 색'), '#111111')}
      </Section>
    </>
  )
}
