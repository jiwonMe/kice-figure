import { t as tr } from '../../src/i18n/index'
import {
  Paperclip,
  NotepadText,
  Square,
  PanelTop,
  NotebookPen,
  StickyNote,
  Grid2X2,
  Rows3,
  RotateCcw,
} from 'lucide-react'
import { classroomBoard, paperBinding, removeExamPaperPart } from '../../src/diagrams/exam-paper-edit'
import { paperLayout } from '../../src/diagrams/exam-paper-geometry'
import type { Binding, ExamPaperMark } from '../../src/diagrams/exam-paper-types'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'

const faces = [
  ['plain', tr('기본'), Square],
  ['clip', tr('클립'), Paperclip],
  ['fold', tr('접힌 종이'), StickyNote],
  ['wire', tr('철사 제본'), NotepadText],
  ['ring', tr('링 제본'), NotebookPen],
  ['board', tr('게시판'), PanelTop],
] as const
export function ExamPaperControls(props: ScienceProps<ExamPaperMark>) {
  const m = props.mark
  const { text, num, change, choose, clear } = controls(props)
  const q = paperLayout(m)
  const clip = q.binding === 'clip',
    fold = q.binding === 'fold',
    board = q.binding === 'board'
  function choosePaper(type: Binding) {
    change(paperBinding(m, type))
  }
  const title = (
    <Section name={tr('테두리 제목')}>
      <div className="science-row">
        <button
          onClick={() =>
            change({ ...paperBinding(m, 'plain'), title: '〈보 기〉', titleAt: 0.5, header: undefined })
          }
        >
          {tr('〈보 기〉')}
        </button>
        <button onClick={() => change({ ...m, title: '〈자료〉', titleAt: 0.5 })}>{tr('〈자료〉')}</button>
        {m.title && <button onClick={() => change(removeExamPaperPart(m, 'title'))}>{tr('제목 빼기')}</button>}
      </div>
      <div className="science-row">
        <button
          aria-pressed={!!m.title && !m.header}
          onClick={() => change({ ...m, title: m.title || '〈자료〉', header: undefined })}
        >
          {board && q.board?.style !== 'frame' ? tr('화면 안에 쓰기') : tr('테두리에 쓰기')}
        </button>
        <button
          aria-pressed={!!m.title && !!m.header}
          onClick={() => change({ ...m, title: m.title || '〈자료〉', header: m.header ?? {} })}
        >
          {tr('제목 줄 넣기')}
        </button>
      </div>
      {text(['title'], tr('제목'))}
      {m.title && (
        <>
          {num(['fontSize'], tr('제목 크기'), 20, 1, 240)}
          {num(['titleAt'], tr('제목 위치'), 0.5, 0, 1, 0.01)}
          {q.header && (
            <>
              {num(['header', 'height'], tr('제목 줄 높이'), q.header.height, 1, q.h)}
              {text(['header', 'fill'], tr('제목 줄 색'), '#e5e5e5')}
              <p className="science-help">
                {tr('제목 아래 경계선을 끌어 줄 높이를 바꿉니다. Alt를 누르고 끌면 자동으로 맞춥니다.')}
              </p>
            </>
          )}
          <p className="science-help">{tr('종이 위의 제목을 더블클릭해 고칩니다.')}</p>
        </>
      )}
    </Section>
  )
  if (props.dataTab) return title
  return (
    <>
      <Section name={tr('자료지')}>
        {[0, 3].map((start) => (
          <div key={start} className="science-row">
            {faces.slice(start, start + 3).map(([v, label, Icon]) => (
              <button
                key={v}
                data-ui-hint=""
                aria-description={label}
                aria-label={tr('{0} 자료지', label)}
                aria-pressed={q.binding === v}
                onClick={() => choosePaper(v)}
              >
                <Icon />
                {label}
              </button>
            ))}
          </div>
        ))}
        {num(['width'], tr('종이 너비'), q.w, 1, 8000, 1)}
        {num(['height'], tr('종이 높이'), q.h, 1, 8000, 1)}
        {!fold && !board && num(['corner'], tr('둥글기'), q.corner, 0, Math.min(q.w, q.h) * 0.5)}
        {num(['pages'], tr('겹친 장수'), q.pages, 1, 8, 1)}
        {q.pages > 1 && num(['offset'], tr('종이 간격'), q.offset, 0, 100)}
        <p className="science-help">{tr('테두리를 끌어 크기 조절 · Shift 비율 유지 · Alt 중심 고정')}</p>
      </Section>
      {q.binding !== 'plain' && (
        <Section name={board ? tr('게시판 테두리') : fold ? tr('모서리') : clip ? tr('종이 클립') : tr('제본')}>
          {board && (
            <>
              {(
                [
                  [
                    ['frame', tr('게시판')],
                    ['panel', tr('둥근 전자칠판')],
                    ['monitor', tr('전자칠판')],
                  ],
                  [
                    ['screen', tr('롤스크린')],
                    ['whiteboard', tr('화이트보드')],
                  ],
                ] as const
              ).map((row) => (
                <div className="science-row" key={row[0][0]}>
                  {row.map(([style, label]) => (
                    <button
                      key={style}
                      aria-pressed={q.board?.style === style}
                      onClick={() => change(classroomBoard(m, style))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ))}
              {q.board?.style === 'screen' && (
                <>
                  {choose(['screenPull'], tr('아래 손잡이'), { bar: tr('막대'), loop: tr('사각 고리'), ring: tr('원형 고리') })}
                  {num(['roller'], tr('봉 두께'), q.board.roller, 1, Math.min(q.w * 0.13, q.h * 0.15), 0.5)}
                  <p className="science-help">{tr('윗봉의 손잡이를 위아래로 끌면 봉과 고리 크기가 함께 바뀝니다.')}</p>
                </>
              )}
            </>
          )}
          {!board &&
            choose(
              ['edge'],
              fold ? tr('접는 곳') : tr('붙이는 변'),
              fold
                ? { top: tr('오른쪽 위'), right: tr('오른쪽 아래'), bottom: tr('왼쪽 아래'), left: tr('왼쪽 위') }
                : { top: tr('위쪽'), right: tr('오른쪽'), bottom: tr('아래쪽'), left: tr('왼쪽') },
            )}
          {clip && num(['at'], tr('클립 위치'), 0.07, 0, 1, 0.01)}
          {num(
            ['size'],
            board ? tr('테두리 두께') : clip ? tr('클립 길이') : fold ? tr('접은 크기') : tr('고리 크기'),
            q.size,
            1,
            480,
          )}
          {q.bindingRow && (
            <>
              {num(['rings'], tr('고리 수'), q.rings, 2, 96, 1)}
              {num(['ringInset'], tr('양끝 여백'), q.inset, q.corner, Math.max(q.corner, q.across * 0.46))}
              {m.ringInset != null && (
                <div className="science-row">
                  <button onClick={() => clear(['ringInset'])}>
                    <RotateCcw />
                    {tr('고리 여백 자동')}
                  </button>
                </div>
              )}
              {m.rings != null && (
                <div className="science-row">
                  <button onClick={() => clear(['rings'])}>
                    <RotateCcw />
                    {tr('종이 길이에 맞추기')}
                  </button>
                </div>
              )}
            </>
          )}
          {(clip || q.bindingRow) && (
            <p className="science-help">
              {tr('파란 {0}을 다른 변으로 끌어 옮깁니다. Shift를 누르면 현재 변을 유지합니다.', clip ? tr('클립') : tr('고리'))}
            </p>
          )}
        </Section>
      )}
      {title}
      <Section name={tr('종이 안쪽')}>
        <div className="science-row">
          {(
            [
              ['none', tr('없음'), Square],
              ['lines', tr('줄'), Rows3],
              ['grid', tr('격자'), Grid2X2],
            ] as const
          ).map(([v, t, Icon]) => (
            <button
              key={v}
              aria-label={tr('종이 안쪽 {0}', t)}
              aria-pressed={(m.ruling ?? 'none') === v}
              onClick={() => change({ ...m, ruling: v })}
            >
              <Icon />
              {t}
            </button>
          ))}
        </div>
        {q.ruled && (
          <>
            {num(['pitch'], tr('줄 간격'), q.pitch, 1, 480)}
            {num(['margin'], tr('안쪽 여백'), q.margin, 0, 1200)}
            {text(['ruleColor'], tr('줄 색'), '#c8c8c8')}
          </>
        )}
        {num(['strokeWidth'], tr('윤곽선 굵기'), 1, 0.01, 50)}
        {text(['stroke'], tr('윤곽선 색'), '#171717')}
        {text(['fill'], tr('종이 색'), '#ffffff')}
        {(q.pages > 1 || fold) && text(['pageFill'], tr('뒷장 색'), '#d6d6d6')}
      </Section>
    </>
  )
}
