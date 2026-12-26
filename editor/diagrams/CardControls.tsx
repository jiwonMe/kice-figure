import { t as tr } from '../../src/i18n/index'
import { useRef } from 'react'
import { Toggle } from '../properties/DialFields'
import { formatCardText } from '../../src/diagrams/card-text'
import { RectangleHorizontal, RotateCcw, Underline } from 'lucide-react'
import { cardLayout, placeCardBadge } from '../../src/diagrams/card-layout'
import type { ExamCardMark } from '../../src/diagrams/card-types'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'

export function CardBody({
  text,
  change,
  label = tr('설명 카드 본문'),
}: {
  text: string
  change: (v: string) => void
  label?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  function format(kind: 'blank' | 'underline') {
    const t = ref.current
    if (!t) return
    const next = formatCardText(text, t.selectionStart, t.selectionEnd, kind)
    change(next.text)
    requestAnimationFrame(() => {
      t.focus()
      t.setSelectionRange(next.start, next.end)
    })
  }
  return (
    <>
      <textarea
        ref={ref}
        rows={Math.min(9, Math.max(3, text.split('\n').length + 1))}
        value={text}
        aria-label={label}
        placeholder={tr('설명을 입력하세요.')}
        className="w-full resize-y rounded-md bg-secondary px-2 py-2 text-xs leading-relaxed outline-none focus:ring-1 focus:ring-sky-500"
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.code === 'KeyU' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            e.stopPropagation()
            format('underline')
          }
        }}
      />
      <div className="science-row">
        <button onClick={() => format('blank')} data-ui-hint="" aria-description={tr('선택한 글자를 답란으로 만들거나 현재 위치에 추가')}>
          <RectangleHorizontal />
          {tr('답란 넣기')}
        </button>
        <button onClick={() => format('underline')} data-ui-hint="" aria-description={tr('선택한 글자에 밑줄 · Ctrl/⌘ U')}>
          <Underline />
          {tr('밑줄')}
        </button>
      </div>
      <p className="science-help">{tr('글자를 선택해 답란이나 밑줄을 넣습니다. 한 번 더 누르면 해제됩니다.')}</p>
    </>
  )
}
export function CardControls(props: ScienceProps<ExamCardMark>) {
  const m = props.mark
  const { text, set, clear, choose, num, toggle, change } = controls(props)
  const { fs, leading, px, py, width, height, badge } = cardLayout(m, m.text, m.fontSize)
  const content = (
    <Section name={tr('설명 카드')}>
      <CardBody text={m.text} change={(v) => set(['text'], v, true)} />
      <Toggle
        label={tr('첫 줄을 제목으로')}
        checked={m.titleSize != null}
        onChange={(v) => (v ? set(['titleSize'], fs * 1.15) : clear(['titleSize']))}
      />
      {m.titleSize != null && (
        <>
          {num(['titleSize'], tr('제목 크기'), m.titleSize, 1, 400)}
          {num(['titleGap'], tr('제목 아래 간격'), fs * 0.45, 0, 1200)}
          {choose(['titleAlign'], tr('제목 정렬'), { left: tr('왼쪽'), center: tr('가운데'), right: tr('오른쪽') })}
          {toggle(['titleRule'], tr('제목 구분선'), false)}
          {!m.text.includes('\n') && <p className="science-help">{tr('첫 줄 끝에서 Shift+Enter로 본문을 추가하세요.')}</p>}
        </>
      )}
      {num(['fontSize'], tr('글자 크기'), fs, 1, 240)}
      {choose(['font'], tr('글꼴'), { 'kice:gothic': tr('고딕'), 'kice:serif': tr('명조') })}
      {choose(['align'], tr('정렬'), { left: tr('왼쪽'), center: tr('가운데'), right: tr('오른쪽'), justify: tr('양쪽 맞춤') })}
      {toggle(['wrap'], tr('자동 줄 바꿈'), true)}
      {m.wrap === false && toggle(['fitLines'], tr('긴 줄을 너비에 맞춤'), false)}
      {num(['leading'], tr('줄 간격'), leading, 1, 300)}
      {m.text.includes('[[') && num(['blankWidth'], tr('답란 너비'), fs * 3.25, 1, 600)}
      {text(['labelFill'], tr('글자색'), '#111111')}
    </Section>
  )
  if (props.dataTab) return content
  return (
    <>
      {content}
      <Section name={tr('테두리와 여백')}>
        {num(['width'], tr('카드 너비'), width, 1, 4000)}
        {num(['height'], tr('최소 높이'), height, 1, 4000)}
        {m.height && (
          <div className="science-row">
            <button onClick={() => clear(['height'])}>
              <RotateCcw />
              {tr('내용 높이에 맞춤')}
            </button>
          </div>
        )}
        <Toggle
          label={tr('좌우 여백 따로')}
          checked={m.paddingRight != null}
          onChange={(v) => (v ? set(['paddingRight'], px) : clear(['paddingRight']))}
        />
        {num(['paddingX'], m.paddingRight == null ? tr('좌우 여백') : tr('왼쪽 여백'), px, 0, 300)}
        {m.paddingRight != null && num(['paddingRight'], tr('오른쪽 여백'), px, 0, 300)}
        {num(['paddingY'], tr('상하 여백'), py, 0, 300)}
        {num(['corner'], tr('모서리 반경'), 0, 0, 500)}
        {num(['strokeWidth'], tr('선 굵기'), 1, 0, 24)}
        {text(['fill'], tr('배경색'), '#ffffff')}
        {text(['stroke'], tr('선 색'), '#111111')}
      </Section>
      <Section name={tr('순서와 지시선')}>
        <Toggle
          label={tr('순서 번호')}
          checked={m.badge != null}
          onChange={(v) => (v ? set(['badge'], '1') : clear(['badge']))}
        />
        {m.badge != null && (
          <>
            <div className="science-row">
              <button onClick={() => change({ ...m, ...placeCardBadge(m, fs, false) })}>{tr('번호 모서리에')}</button>
              <button onClick={() => change({ ...m, ...placeCardBadge(m, fs, true) })}>{tr('번호 안쪽에')}</button>
            </div>
            {text(['badge'], tr('번호'))}
            {num(['badgeRadius'], tr('번호 반경'), badge?.r ?? fs * 0.63, 0.1, 140)}
            {text(['badgeFill'], tr('번호 배경색'), '#111111')}
            {text(['badgeColor'], tr('번호 글자색'), '#ffffff')}
          </>
        )}
        <Toggle
          label={tr('지시선')}
          checked={!!m.pointer}
          onChange={(v) => (v ? set(['pointer'], { x: -width * 0.75, y: height }) : clear(['pointer']))}
        />
        {m.pointer && (
          <>
            {num(['pointer', 'radius'], tr('지점 크기'), 3.25, 0, 80)}
            {choose(['connector'], tr('지시선 모양'), {
              line: tr('실선'),
              dashed: tr('점선'),
              elbow: tr('직각'),
              wedge: tr('말풍선'),
            })}
            {m.connector === 'wedge'
              ? num(['tailWidth'], tr('꼬리 너비'), fs * 0.72, 0.1, 400)
              : num(['pointer', 'strokeWidth'], tr('지시선 굵기'), 1.1, 0.1, 30)}
            {m.connector === 'wedge' && num(['tailBend'], tr('꼬리 휘기'), 0, -400, 400, 0.5)}
            {m.connector !== 'wedge' && num(['leaderHalo'], tr('지시선 흰 여백'), 0, 0, 60)}
            {m.attachment && (
              <div className="science-row">
                <button onClick={() => clear(['attachment'])}>
                  <RotateCcw />
                  {tr('연결 위치 자동')}
                </button>
              </div>
            )}
            {num(['pointer', 'x'], tr('지시점 X'), 0, -4000, 4000)}
            {num(['pointer', 'y'], tr('지시점 Y'), 0, -4000, 4000)}
            <p className="science-help">
              {tr('카드만 끌면 지시점이 고정됩니다. 번호는 Shift로 모서리에 맞추고 지시점은 Shift로 15°씩 움직일 수 있습니다.')}
            </p>
          </>
        )}
      </Section>
    </>
  )
}
