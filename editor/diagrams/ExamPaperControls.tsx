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
  ['plain', '기본', Square],
  ['clip', '클립', Paperclip],
  ['fold', '접힌 종이', StickyNote],
  ['wire', '철사 제본', NotepadText],
  ['ring', '링 제본', NotebookPen],
  ['board', '게시판', PanelTop],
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
    <Section name="테두리 제목">
      <div className="science-row">
        <button
          onClick={() =>
            change({ ...paperBinding(m, 'plain'), title: '〈보 기〉', titleAt: 0.5, header: undefined })
          }
        >
          〈보 기〉
        </button>
        <button onClick={() => change({ ...m, title: '〈자료〉', titleAt: 0.5 })}>〈자료〉</button>
        {m.title && <button onClick={() => change(removeExamPaperPart(m, 'title'))}>제목 빼기</button>}
      </div>
      <div className="science-row">
        <button
          aria-pressed={!!m.title && !m.header}
          onClick={() => change({ ...m, title: m.title || '〈자료〉', header: undefined })}
        >
          {board && q.board?.style !== 'frame' ? '화면 안에 쓰기' : '테두리에 쓰기'}
        </button>
        <button
          aria-pressed={!!m.title && !!m.header}
          onClick={() => change({ ...m, title: m.title || '〈자료〉', header: m.header ?? {} })}
        >
          제목 줄 넣기
        </button>
      </div>
      {text(['title'], '제목')}
      {m.title && (
        <>
          {num(['fontSize'], '제목 크기', 20, 1, 240)}
          {num(['titleAt'], '제목 위치', 0.5, 0, 1, 0.01)}
          {q.header && (
            <>
              {num(['header', 'height'], '제목 줄 높이', q.header.height, 1, q.h)}
              {text(['header', 'fill'], '제목 줄 색', '#e5e5e5')}
              <p className="science-help">
                제목 아래 경계선을 끌어 줄 높이를 바꿉니다. Alt를 누르고 끌면 자동으로 맞춥니다.
              </p>
            </>
          )}
          <p className="science-help">종이 위의 제목을 더블클릭해 고칩니다.</p>
        </>
      )}
    </Section>
  )
  if (props.dataTab) return title
  return (
    <>
      <Section name="자료지">
        {[0, 3].map((start) => (
          <div key={start} className="science-row">
            {faces.slice(start, start + 3).map(([v, label, Icon]) => (
              <button
                key={v}
                data-ui-hint=""
                aria-description={label}
                aria-label={label + ' 자료지'}
                aria-pressed={q.binding === v}
                onClick={() => choosePaper(v)}
              >
                <Icon />
                {label}
              </button>
            ))}
          </div>
        ))}
        {num(['width'], '종이 너비', q.w, 1, 8000, 1)}
        {num(['height'], '종이 높이', q.h, 1, 8000, 1)}
        {!fold && !board && num(['corner'], '둥글기', q.corner, 0, Math.min(q.w, q.h) * 0.5)}
        {num(['pages'], '겹친 장수', q.pages, 1, 8, 1)}
        {q.pages > 1 && num(['offset'], '종이 간격', q.offset, 0, 100)}
        <p className="science-help">테두리를 끌어 크기 조절 · Shift 비율 유지 · Alt 중심 고정</p>
      </Section>
      {q.binding !== 'plain' && (
        <Section name={board ? '게시판 테두리' : fold ? '모서리' : clip ? '종이 클립' : '제본'}>
          {board && (
            <>
              {(
                [
                  ['frame', '게시판', 'monitor', '전자칠판'],
                  ['screen', '롤스크린', 'whiteboard', '화이트보드'],
                ] as const
              ).map(([first, a, second, b]) => (
                <div className="science-row" key={first}>
                  <button aria-pressed={q.board?.style === first} onClick={() => change(classroomBoard(m, first))}>
                    {a}
                  </button>
                  <button
                    aria-pressed={q.board?.style === second}
                    onClick={() => change(classroomBoard(m, second))}
                  >
                    {b}
                  </button>
                </div>
              ))}
              {q.board?.style === 'screen' && (
                <>
                  {choose(['screenPull'], '아래 손잡이', { bar: '막대', loop: '사각 고리', ring: '원형 고리' })}
                  {num(['roller'], '봉 두께', q.board.roller, 1, Math.min(q.w * 0.13, q.h * 0.15), 0.5)}
                  <p className="science-help">윗봉의 손잡이를 위아래로 끌면 봉과 고리 크기가 함께 바뀝니다.</p>
                </>
              )}
            </>
          )}
          {!board &&
            choose(
              ['edge'],
              fold ? '접는 곳' : '붙이는 변',
              fold
                ? { top: '오른쪽 위', right: '오른쪽 아래', bottom: '왼쪽 아래', left: '왼쪽 위' }
                : { top: '위쪽', right: '오른쪽', bottom: '아래쪽', left: '왼쪽' },
            )}
          {clip && num(['at'], '클립 위치', 0.07, 0, 1, 0.01)}
          {num(
            ['size'],
            board ? '테두리 두께' : clip ? '클립 길이' : fold ? '접은 크기' : '고리 크기',
            q.size,
            1,
            480,
          )}
          {q.bindingRow && (
            <>
              {num(['rings'], '고리 수', q.rings, 2, 96, 1)}
              {num(['ringInset'], '양끝 여백', q.inset, q.corner, Math.max(q.corner, q.across * 0.46))}
              {m.ringInset != null && (
                <div className="science-row">
                  <button onClick={() => clear(['ringInset'])}>
                    <RotateCcw />
                    고리 여백 자동
                  </button>
                </div>
              )}
              {m.rings != null && (
                <div className="science-row">
                  <button onClick={() => clear(['rings'])}>
                    <RotateCcw />
                    종이 길이에 맞추기
                  </button>
                </div>
              )}
            </>
          )}
          {(clip || q.bindingRow) && (
            <p className="science-help">
              파란 {clip ? '클립' : '고리'}을 다른 변으로 끌어 옮깁니다. Shift를 누르면 현재 변을 유지합니다.
            </p>
          )}
        </Section>
      )}
      {title}
      <Section name="종이 안쪽">
        <div className="science-row">
          {(
            [
              ['none', '없음', Square],
              ['lines', '줄', Rows3],
              ['grid', '격자', Grid2X2],
            ] as const
          ).map(([v, t, Icon]) => (
            <button
              key={v}
              aria-label={'종이 안쪽 ' + t}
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
            {num(['pitch'], '줄 간격', q.pitch, 1, 480)}
            {num(['margin'], '안쪽 여백', q.margin, 0, 1200)}
            {text(['ruleColor'], '줄 색', '#c8c8c8')}
          </>
        )}
        {num(['strokeWidth'], '윤곽선 굵기', 1, 0.01, 50)}
        {text(['stroke'], '윤곽선 색', '#171717')}
        {text(['fill'], '종이 색', '#ffffff')}
        {(q.pages > 1 || fold) && text(['pageFill'], '뒷장 색', '#d6d6d6')}
      </Section>
    </>
  )
}
