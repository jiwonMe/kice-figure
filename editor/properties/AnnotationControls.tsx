import { Plus, ChevronLeft, Copy, Trash2, ArrowLeftRight } from 'lucide-react'
import { Toggle } from './DialFields'
import type { DiagramAnnotation, DiagramPoint } from '../../src/graphics/diagram-types'
import { labelBox } from '../../src/graphics/diagram-label'
import { annotationIndex, annotationKey, annotationName, type ScienceMark } from './annotation-handles'
import { Section } from './PropertyControls'
import { Pick, controls, type ScienceProps } from './ScienceFields'

export function AnnotationControls(props: ScienceProps<ScienceMark> & { center: DiagramPoint }) {
  const { mark: m, selectPart, focusPart, center } = props
  const { num, text, choose, toggle, set, clear } = controls(props)
  const notes = m.annotations ?? [],
    i = annotationIndex(m, focusPart)
  const p = ['annotations', i],
    item = notes[i],
    fs = ('fontSize' in m && m.fontSize) || 22
  function add(value: DiagramAnnotation) {
    selectPart(annotationKey(m, notes.length), { ...m, annotations: [...notes, value] })
  }
  const x = center.x - (m.x ?? 0),
    y = center.y - (m.y ?? 0)
  const targets = notes.map((n, j): [string, string] => [annotationKey(m, j), j + 1 + ' · ' + annotationName(n)])
  return (
    <Section
      name={'주석' + (notes.length ? ' · ' + notes.length : '')}
      open={!!item}
      summary={!notes.length ? '텍스트 · 화살표 추가' : undefined}
    >
      {item && (
        <div className="science-row">
          <button onClick={() => selectPart('')}>
            <ChevronLeft />
            도판 편집
          </button>
        </div>
      )}
      {!!targets.length && (
        <Pick
          label="주석 선택"
          options={[['', '전체 도판'], ...targets]}
          value={item ? focusPart! : ''}
          change={selectPart}
        />
      )}
      <div className="science-row">
        <button onClick={() => add({ x, y, text: '설명', fontSize: fs })}>
          <Plus />
          글자
        </button>
        <button
          onClick={() =>
            add({
              x,
              y,
              text: '설명',
              fontSize: fs,
              box: {
                width: fs * 6,
                height: fs * 2.4,
                corner: fs * 0.4,
                tail: { x: fs * 1.35, y: fs * 2.28, width: fs * 0.59 },
              },
            })
          }
        >
          <Plus />
          말풍선
        </button>
        <button onClick={() => add({ kind: 'line', x: x - fs * 2, y, x2: x + fs * 2, y2: y })}>
          <Plus />
          선분
        </button>
        <button onClick={() => add({ kind: 'arrow', x: x - fs * 2, y: y + fs, x2: x + fs * 2, y2: y - fs })}>
          <Plus />
          화살표
        </button>
        <button onClick={() => add({ kind: 'north', x, y: y + fs, x2: x, y2: y - fs })}>
          <Plus />
          방위표
        </button>
      </div>
      {item && (
        <>
          {'kind' in item ? (
            <>
              {item.kind === 'arrow' ? (
                <>
                  {toggle([...p, 'double'], '양방향')}
                  <div className="science-row">
                    <button onClick={() => set(p, { ...item, x: item.x2, y: item.y2, x2: item.x, y2: item.y })}>
                      <ArrowLeftRight />
                      방향 반전
                    </button>
                  </div>
                  {num([...p, 'headLength'], '화살촉 길이', 11, 1, 100)}
                  {num([...p, 'headWidth'], '화살촉 너비', 7, 1, 100)}
                </>
              ) : (
                item.kind === 'line' && (
                  <Toggle
                    label="점선"
                    checked={!!item.dash}
                    onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
                  />
                )
              )}
              {num([...p, 'strokeWidth'], '선 굵기', 1, 0.1, 20)}
              {num([...p, 'x'], '시작 X')}
              {num([...p, 'y'], '시작 Y')}
              {num([...p, 'x2'], '끝 X')}
              {num([...p, 'y2'], '끝 Y')}
              <p className="science-help">
                선을 끌어서 옮기고 양 끝에서 길이를 바꾸세요. Shift를 누르면 15° 단위로 회전합니다.
              </p>
            </>
          ) : (
            <>
              {text([...p, 'text'], '주석 내용')}
              {num([...p, 'fontSize'], '글자 크기', 26, 1, 150)}
              {item.text.includes('\n') &&
                num([...p, 'leading'], '줄 간격', (item.fontSize ?? 26) * 1.24, 0.1, 200)}
              {choose([...p, 'align'], '정렬', { center: '가운데', left: '왼쪽', right: '오른쪽' })}
              {toggle([...p, 'italic'], '기울임')}
              {num([...p, 'angle'], '글자 회전 °', 0, -360, 360)}
              <Toggle
                label="흰색 테두리"
                checked={!!item.haloWidth}
                onChange={(v) => (v ? set([...p, 'haloWidth'], 3) : clear([...p, 'haloWidth']))}
              />
              {item.haloWidth && num([...p, 'haloWidth'], '테두리 두께', 3, 0.1, 20)}
              <Toggle
                label="글상자"
                checked={!!item.box}
                onChange={(v) => {
                  const b = labelBox(item, item, item.fontSize ?? 26)
                  if (v)
                    set([...p, 'box'], {
                      width: Math.ceil(b.width + b.size * 0.6),
                      height: Math.ceil(b.height + b.size * 0.2),
                    })
                  else clear([...p, 'box'])
                }}
              />
              {item.box && (
                <>
                  {num([...p, 'box', 'width'], '상자 너비', 80, 1, 1e4)}
                  {num([...p, 'box', 'height'], '상자 높이', 40, 1, 1e4)}
                  {num(
                    [...p, 'box', 'corner'],
                    '둥근 모서리',
                    0,
                    0,
                    Math.min(item.box.width, item.box.height) / 2,
                  )}
                  <Toggle
                    label="말풍선 꼬리"
                    checked={!!item.box.tail}
                    onChange={(v) =>
                      v
                        ? set([...p, 'box', 'tail'], { x: fs, y: item.box!.height / 2 + fs })
                        : clear([...p, 'box', 'tail'])
                    }
                  />
                  {item.box.tail && (
                    <>
                      {num([...p, 'box', 'tail', 'at'], '꼬리 시작 위치', 0.5, 0, 1, 0.01)}
                      {num([...p, 'box', 'tail', 'width'], '꼬리 너비', item.box.height * 0.2, 0.1, 100)}
                      {num([...p, 'box', 'tail', 'x'], '꼬리 끝 X', 0)}
                      {num([...p, 'box', 'tail', 'y'], '꼬리 끝 Y', 0)}
                      <Toggle
                        label="자동 곡률"
                        checked={item.box.tail.bend === undefined}
                        onChange={(v) =>
                          v ? clear([...p, 'box', 'tail', 'bend']) : set([...p, 'box', 'tail', 'bend'], 0)
                        }
                      />
                      {item.box.tail.bend !== undefined &&
                        num([...p, 'box', 'tail', 'bend'], '꼬리 굽힘', 0, -150, 150)}
                    </>
                  )}
                </>
              )}
              {num([...p, 'x'], '위치 X')}
              {num([...p, 'y'], '위치 Y')}
            </>
          )}
          <div className="science-row">
            <button
              onClick={() =>
                add({
                  ...item,
                  x: item.x + fs,
                  y: item.y + fs,
                  ...('kind' in item ? { x2: item.x2 + fs, y2: item.y2 + fs } : {}),
                })
              }
            >
              <Copy />
              주석 복제
            </button>
            <button
              className="remove"
              onClick={() => selectPart('', { ...m, annotations: notes.filter((_, j) => j !== i) })}
            >
              <Trash2 />
              주석 삭제
            </button>
          </div>
        </>
      )}
    </Section>
  )
}
