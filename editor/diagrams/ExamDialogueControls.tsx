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
  const unit = passage ? '문단' : '발언'
  const kindName = passage ? '설명문' : '대화문'
  if (dataTab)
    return (
      <>
        <Spreadsheet
          title={passage ? '문단 목록' : '화자와 발언'}
          sheet={dialogueSheet(m, base)}
          update={update}
        />
        <p className="science-help">
          {passage
            ? '한 열에 한 문단씩 붙여넣으세요. 각 문단의 첫 줄만 들여씁니다.'
            : '첫 열에는 화자를, 둘째 열에는 발언을 붙여넣으세요. 화자 칸을 비우면 지문으로 표시됩니다.'}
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
    ['body', kindName + ' 전체'],
    ...m.turns.map((item, n): [string, string] => ['turn:' + n, n + 1 + ' · ' + (item.speaker || '지문')]),
  ]
  if (slot) rows.push(['slot', '그림 자리'])
  const add = (copy = false) => {
    const at = active ? i + 1 : m.turns.length
    selectPart('turn:' + at, addTurn(m, at, copy ? t : undefined))
  }
  const move = (j: number) => selectPart('turn:' + j, moveTurn(m, i, j))
  const remove = () => selectPart('body', removeExamDialoguePart(m, key))
  return (
    <>
      <Section name={kindName}>
        <Pick label="편집 대상" value={key} options={rows} change={selectPart} />
        <div className="science-row">
          <button onClick={() => add()}>
            <Plus />
            {unit} 추가
          </button>
          <button onClick={() => selectPart('slot', m.slot ? undefined : { ...m, slot: makeSlot(m) })}>
            {m.slot ? <PanelTopClose /> : <PanelTopOpen />}
            {m.slot ? '그림 자리 설정' : '그림 자리'}
          </button>
        </div>
        {props.fitDialogue && (
          <div className="science-row">
            <button
              onClick={props.fitDialogue}
              data-ui-hint="" aria-description="같은 그룹의 그림과 글자를 잰 뒤 대화문 위치와 빈자리를 조절합니다"
            >
              그림에 대화문 다시 맞춤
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
                  aria-label={n + 1 + '번 ' + unit + ' 편집'}
                  onClick={() => selectPart('turn:' + n)}
                >
                  <b>{item.speaker || '지문'}</b>
                  <span>{item.text || unit + ' 입력'}</span>
                </button>
              ))}
            </div>
            <p className="science-help">
              글자를 더블클릭해 고치고 점 여섯 개를 끌어 순서를 바꿉니다. 데이터 탭에서 여러 {unit}을 한 번에
              붙여넣을 수 있습니다.
            </p>
          </>
        )}
      </Section>
      {active && (
        <Section name={i + 1 + '번 ' + unit}>
          {text(['turns', i, 'speaker'], '화자')}
          <CardBody
            key={i}
            text={t.text}
            label={unit + ' 내용'}
            change={(v) => set(['turns', i, 'text'], v, true)}
          />
          <div className="science-row">
            <button disabled={!i} onClick={() => move(i - 1)} aria-label={unit + ' 위로'}>
              <ArrowUp />
              위로
            </button>
            <button disabled={i === m.turns.length - 1} onClick={() => move(i + 1)} aria-label={unit + ' 아래로'}>
              <ArrowDown />
              아래로
            </button>
            <button onClick={() => add(true)} aria-label={unit + ' 복제'}>
              <Copy />
              복제
            </button>
          </div>
          <div className="science-row">
            <button onClick={() => selectPart('body')}>전체 보기</button>
            <button className="remove" onClick={remove} disabled={m.turns.length === 1}>
              <Trash2 />
              {unit} 삭제
            </button>
          </div>
        </Section>
      )}
      {kind === 'slot' && slot && (
        <Section name="그림 자리">
          <p className="science-help">
            모서리를 끌어 글이 피해 갈 자리를 정합니다. 그림은 별도 레이어로 편집합니다. 이미 있는 그림은 우클릭한
            뒤 ‘대화문으로 감싸기’를 선택하세요.
          </p>
          {choose(['slot', 'side'], '위치', { right: '오른쪽 위', left: '왼쪽 위' })}
          {num(['slot', 'width'], '그림 너비', slot.width, 1, 5000)}
          {num(['slot', 'height'], '그림 높이', slot.height, 1, 5000)}
          {num(['slot', 'gap'], '본문과 간격', slot.gap, 0, 500)}
          <div className="science-row">
            <button onClick={() => selectPart('body')}>전체 보기</button>
            <button className="remove" onClick={remove}>
              <Trash2 />
              자리 해제
            </button>
          </div>
        </Section>
      )}
      <Section name="본문과 답란">
        {choose(['font'], '글꼴', { 'kice:serif': '명조', 'kice:gothic': '고딕' })}
        {choose(['align'], '정렬', { justify: '양쪽 맞춤', left: '왼쪽' })}
        {toggle(['wrap'], '자동 줄 바꿈', true)}
        {num(['fontSize'], '글자 크기', fs, 1, 180)}
        {num(['leading'], '줄 간격', leading, 1, 500)}
        {num(['turnGap'], unit + ' 사이 여백', gap, 0, 500)}
        {!passage && (
          <>
            {choose(['separator'], '화자 구분', { colon: '쌍점', none: '없음' })}
            {num(['indent'], '발언 시작 위치', indent, 0, 3000)}
          </>
        )}
        {m.turns.some((t) => !t.speaker?.trim()) && num(['firstIndent'], '첫 줄 들여쓰기', 0, 0, 3000)}
        {num(['blankWidth'], '답란 너비', fs * 3.25, 1, 3000)}
        {num(['blankGap'], '답란 위 여백', 0, 0, 500)}
        {text(['labelFill'], '글자 색', '#111111')}
      </Section>
      <Section name="크기와 테두리">
        {num(['width'], kindName + ' 너비', width, 1, 6000)}
        {num(['height'], '최소 높이', height, 1, 6000)}
        {m.height !== undefined && (
          <div className="science-row">
            <button onClick={() => clear(['height'])}>본문 높이로 맞춤</button>
          </div>
        )}
        {num(['paddingX'], '좌우 여백', px, 0, 1000)}
        {num(['paddingY'], '위아래 여백', py, 0, 1000)}
        {toggle(['frame'], '테두리', true)}
        {m.frame !== false && (
          <>
            {num(['strokeWidth'], '선 굵기', 1, 0.05, 25, 0.05)}
            {text(['stroke'], '선 색', '#111111')}
          </>
        )}
        {text(['fill'], '배경 색', m.frame === false ? 'transparent' : '#ffffff')}
      </Section>
    </>
  )
}
