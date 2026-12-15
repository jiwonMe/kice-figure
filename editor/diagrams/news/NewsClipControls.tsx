import { newsLayout } from '../../../src/diagrams/news/layout'
import { sampleHeadline, sampleMasthead } from '../../../src/diagrams/news/preset'
import type { NewsClipMark } from '../../../src/diagrams/news/types'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Section } from '../../properties/PropertyControls'
import { CardBody } from '../CardControls'
import './news.css'

const formats = [
  ['제호와 제목', true, true],
  ['제목만', false, true],
  ['제호만', true, false],
  ['본문만', false, false],
] as const

export function NewsClipControls(props: ScienceProps<NewsClipMark>) {
  const { mark: m, dataTab } = props
  const { change, text, num, toggle, set, choose, clear } = controls(props)
  const g = newsLayout(m)
  const title = m.showHeadline ?? m.headline !== undefined,
    source = m.showMasthead ?? m.masthead !== undefined
  const article = (
    <Section name="신문 스크랩">
      <div className="news-formats" role="group" aria-label="신문 머리 형식">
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
      {source && text(['masthead'], '제호·날짜')}
      {title && text(['headline'], '기사 제목')}
      <CardBody label="기사 본문" text={m.text} change={(v) => set(['text'], v, true)} />
    </Section>
  )
  if (dataTab) return article
  return (
    <>
      {article}
      <Section name="지면과 글자">
        {num(['width'], '지면 너비', g.frame, g.minimum, 4000)}
        {num(['fontSize'], '글자 크기', g.fs, 1, 200)}
        {num(['leading'], '줄 간격', g.leading, g.fs * 1.06, 500)}
        {title && num(['headlineSize'], '제목 크기', g.titleSize, 1, 220)}
        {source && num(['mastheadSize'], '제호 크기', g.labelSize, 1, 200)}
        {g.labels.length > 1 && num(['headlineLeading'], '제목 줄 간격', g.titleLeading, g.titleSize, 500)}
        {num(['blankWidth'], '답란 너비', g.fs * 3.25, 1, 2000)}
        {choose(['font'], '글꼴', { 'kice:gothic': '고딕', 'kice:serif': '명조' })}
        {choose(['align'], '본문 정렬', { justify: '양쪽 맞춤', left: '왼쪽 맞춤' })}
        {toggle(['wrap'], '자동 줄바꿈', true)}
        {num(['paddingX'], '좌우 여백', g.pad, 0, 500)}
        {num(['paddingY'], '상하 여백', g.top, 0, 500)}
        {g.strip && num(['bodyGap'], '본문 위 간격', g.gap, 0, 500)}
        {g.strip && num(['bandPadding'], '제목 띠 여백', g.stripPad, 0, 500)}
        {m.height !== undefined && (
          <div className="science-row">
            <button onClick={() => clear(['height'])}>내용에 맞게 높이 줄이기</button>
          </div>
        )}
      </Section>
      <Section name="절취선과 색">
        {choose(['edge'], '절취선', { torn: '톱니와 물결', wave: '아래 물결', straight: '직선' })}
        {g.edge !== 'straight' && (
          <>
            {num(['waveDepth'], '물결 깊이', g.depth, 0, 200)}
            {num(['waveLength'], '물결 간격', g.waveLength, 1, 2000)}
          </>
        )}
        {num(['strokeWidth'], '외곽선 굵기', 1, 0.1, 30)}
        {g.strip && num(['ruleWidth'], '제목 윗줄 굵기', g.ruleWidth, 0, 40)}
        {g.strip && text(['bandFill'], '제목 배경', '#e5e5e5')}
        {text(['fill'], '지면 색', 'white')}
        {text(['stroke'], '글자와 선 색', '#111111')}
      </Section>
    </>
  )
}
