import { t as tr } from '../../src/i18n/index'
import { ArrowDown, ArrowUp, Copy, Plus, Trash2, PanelTopClose, PanelTopOpen } from 'lucide-react'
import type { ExamDialogueMark } from '../../src/diagrams/exam-dialogue-types'
import {
  addTurn,
  isPassage,
  dialogueSheet,
  examDialoguePart,
  makeSlot,
  moveTurn,
  removeExamDialoguePart,
} from '../../src/diagrams/exam-dialogue-edit'
import { dialogueLayout } from '../../src/diagrams/exam-dialogue-layout'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { CardBody } from './CardControls'
import { Spreadsheet } from '../charts/Spreadsheet'
import './dialogue.css'

export function ExamDialogueControls(props: ScienceProps<ExamDialogueMark> & { fitDialogue?: () => void }) {
  const { mark: m, base, focusPart, selectPart, update, dataTab } = props
  const passage = isPassage(m)
  const unit = passage ? tr('문단') : tr('발언')
  const kindName = passage ? tr('설명문') : tr('대화문')
  if (dataTab)
    return (
      <>
        <Spreadsheet
          title={passage ? tr('문단 목록') : tr('화자와 발언')}
          sheet={dialogueSheet(m, base)}
          update={update}
        />
        <p className="science-help">
          {passage
            ? tr('한 열에 한 문단씩 붙여넣으세요. 각 문단의 첫 줄만 들여씁니다.')
            : tr('첫 열에는 화자를, 둘째 열에는 발언을 붙여넣으세요. 화자 칸을 비우면 지문으로 표시됩니다.')}
        </p>
      </>
    )
  const { num, toggle, clear, set, text, choose } = controls(props)
  const key = focusPart && examDialoguePart(m, focusPart) ? focusPart : 'body'
  const { i, kind } = examDialoguePart(m, key)!
  const { width, height, fs, slot, leading, gap, indent, px, py } = dialogueLayout(m)
  const t = m.turns[i],
    active = kind === 'turn'
  const rows: [string, string][] = [
    ['body', tr('{0} 전체', kindName)],
    ...m.turns.map((item, n): [string, string] => ['turn:' + n, n + 1 + ' · ' + (item.speaker || tr('지문'))]),
  ]
  if (slot) rows.push(['slot', tr('그림 자리')])
  const add = (copy = false) => {
    const at = active ? i + 1 : m.turns.length
    selectPart('turn:' + at, addTurn(m, at, copy ? t : undefined))
  }
  const move = (j: number) => selectPart('turn:' + j, moveTurn(m, i, j))
  const remove = () => selectPart('body', removeExamDialoguePart(m, key))
  return (
    <>
      <Section name={kindName}>
        <Pick label={tr('편집 대상')} value={key} options={rows} change={selectPart} />
        <div className="science-row">
          <button onClick={() => add()}>
            <Plus />
            {tr('{0} 추가', unit)}
          </button>
          <button onClick={() => selectPart('slot', m.slot ? undefined : { ...m, slot: makeSlot(m) })}>
            {m.slot ? <PanelTopClose /> : <PanelTopOpen />}
            {m.slot ? tr('그림 자리 설정') : tr('그림 자리')}
          </button>
        </div>
        {props.fitDialogue && (
          <div className="science-row">
            <button
              onClick={props.fitDialogue}
              data-ui-hint="" aria-description={tr('같은 그룹의 그림과 글자를 잰 뒤 대화문 위치와 빈자리를 조절합니다')}
            >
              {tr('그림에 대화문 다시 맞춤')}
            </button>
          </div>
        )}
        {kind === 'body' && (
          <>
            <div className="dialogue-turns">
              {m.turns.map((item, n) => (
                <button
                  type="button"
                  key={n}
                  aria-label={tr('{0}번 {1} 편집', n + 1, unit)}
                  onClick={() => selectPart('turn:' + n)}
                >
                  <b>{item.speaker || tr('지문')}</b>
                  <span>{item.text || tr('{0} 입력', unit)}</span>
                </button>
              ))}
            </div>
            <p className="science-help">
              {tr('글자를 더블클릭해 고치고 점 여섯 개를 끌어 순서를 바꿉니다. 데이터 탭에서 여러 {0}을 한 번에 붙여넣을 수 있습니다.', unit)}
            </p>
          </>
        )}
      </Section>
      {active && (
        <Section name={tr('{0}번 {1}', i + 1, unit)}>
          {text(['turns', i, 'speaker'], tr('화자'))}
          <CardBody
            key={i}
            text={t.text}
            label={tr('{0} 내용', unit)}
            change={(v) => set(['turns', i, 'text'], v, true)}
          />
          <div className="science-row">
            <button disabled={!i} onClick={() => move(i - 1)} aria-label={tr('{0} 위로', unit)}>
              <ArrowUp />
              {tr('위로')}
            </button>
            <button disabled={i === m.turns.length - 1} onClick={() => move(i + 1)} aria-label={tr('{0} 아래로', unit)}>
              <ArrowDown />
              {tr('아래로')}
            </button>
            <button onClick={() => add(true)} aria-label={tr('{0} 복제', unit)}>
              <Copy />
              {tr('복제')}
            </button>
          </div>
          <div className="science-row">
            <button onClick={() => selectPart('body')}>{tr('전체 보기')}</button>
            <button className="remove" onClick={remove} disabled={m.turns.length === 1}>
              <Trash2 />
              {tr('{0} 삭제', unit)}
            </button>
          </div>
        </Section>
      )}
      {kind === 'slot' && slot && (
        <Section name={tr('그림 자리')}>
          <p className="science-help">
            {tr('모서리를 끌어 글이 피해 갈 자리를 정합니다. 그림은 별도 레이어로 편집합니다. 이미 있는 그림은 우클릭한 뒤 ‘대화문으로 감싸기’를 선택하세요.')}
          </p>
          {choose(['slot', 'side'], tr('위치'), { right: tr('오른쪽 위'), left: tr('왼쪽 위') })}
          {num(['slot', 'width'], tr('그림 너비'), slot.width, 1, 5000)}
          {num(['slot', 'height'], tr('그림 높이'), slot.height, 1, 5000)}
          {num(['slot', 'gap'], tr('본문과 간격'), slot.gap, 0, 500)}
          <div className="science-row">
            <button onClick={() => selectPart('body')}>{tr('전체 보기')}</button>
            <button className="remove" onClick={remove}>
              <Trash2 />
              {tr('자리 해제')}
            </button>
          </div>
        </Section>
      )}
      <Section name={tr('본문과 답란')}>
        {choose(['font'], tr('글꼴'), { 'kice:serif': tr('명조'), 'kice:gothic': tr('고딕') })}
        {choose(['align'], tr('정렬'), { justify: tr('양쪽 맞춤'), left: tr('왼쪽') })}
        {toggle(['wrap'], tr('자동 줄 바꿈'), true)}
        {num(['fontSize'], tr('글자 크기'), fs, 1, 180)}
        {num(['leading'], tr('줄 간격'), leading, 1, 500)}
        {num(['turnGap'], tr('{0} 사이 여백', unit), gap, 0, 500)}
        {!passage && (
          <>
            {choose(['separator'], tr('화자 구분'), { colon: tr('쌍점'), none: tr('없음') })}
            {num(['indent'], tr('발언 시작 위치'), indent, 0, 3000)}
          </>
        )}
        {m.turns.some((t) => !t.speaker?.trim()) && num(['firstIndent'], tr('첫 줄 들여쓰기'), 0, 0, 3000)}
        {num(['blankWidth'], tr('답란 너비'), fs * 3.25, 1, 3000)}
        {num(['blankGap'], tr('답란 위 여백'), 0, 0, 500)}
        {text(['labelFill'], tr('글자 색'), '#111111')}
      </Section>
      <Section name={tr('크기와 테두리')}>
        {num(['width'], tr('{0} 너비', kindName), width, 1, 6000)}
        {num(['height'], tr('최소 높이'), height, 1, 6000)}
        {m.height !== undefined && (
          <div className="science-row">
            <button onClick={() => clear(['height'])}>{tr('본문 높이로 맞춤')}</button>
          </div>
        )}
        {num(['paddingX'], tr('좌우 여백'), px, 0, 1000)}
        {num(['paddingY'], tr('위아래 여백'), py, 0, 1000)}
        {toggle(['frame'], tr('테두리'), true)}
        {m.frame !== false && (
          <>
            {num(['strokeWidth'], tr('선 굵기'), 1, 0.05, 25, 0.05)}
            {text(['stroke'], tr('선 색'), '#111111')}
          </>
        )}
        {text(['fill'], tr('배경 색'), m.frame === false ? 'transparent' : '#ffffff')}
      </Section>
    </>
  )
}
