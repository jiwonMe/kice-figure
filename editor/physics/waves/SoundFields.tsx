import { ArrowLeftRight } from 'lucide-react'
import { Toggle } from '../../properties/DialFields'
import type { MotionBody } from '../../../src/physics/mechanics/motion-types'
import type { MotionBox } from '../../../src/physics/mechanics/motion-geometry'
import { cycleMouth, soundLayout } from '../../../src/physics/waves/sound'
import type { Path } from '../../model'
import { OffsetFields, type CommonFields } from '../../properties/OffsetFields'

export function SoundFields({
  b,
  box,
  p,
  fs,
  fields,
}: {
  b: MotionBody
  box: MotionBox
  p: Path
  fs: number
  fields: CommonFields
}) {
  const { set, num, choose, clear, toggle } = fields
  const path = [...p, 'sound'],
    q = [...path, 'waves'],
    s = b.sound
  const { mount, facing, base, aperture, depth, neck, post, wheel, gap, spread, bulb, initial } = soundLayout(
    b,
    box,
  )
  return (
    <>
      {choose(
        [...path, 'mount'],
        '지지 방식',
        { stand: '고정대', wheels: '수레', suspended: '위에서 매달기' },
        mount,
      )}
      {choose([...path, 'facing'], '방향', { right: '오른쪽', left: '왼쪽', both: '양쪽' }, facing)}
      <div className="science-row">
        <button onClick={() => set([...path, 'facing'], cycleMouth(facing))}>
          <ArrowLeftRight />
          방향 전환
        </button>
      </div>
      <Toggle
        label="음파 표시"
        checked={!!s?.waves}
        onChange={(v) => (v ? set(q, { count: 3, pitch: aperture * 0.36 }) : clear(q))}
      />
      {s?.waves && (
        <>
          {num([...q, 'count'], '음파 개수', 3, 1, 40, 1)}
          {num([...q, 'pitch'], '음파 간격', 12, 0.2, 120)}
          {num([...q, 'spread'], '중심에서 펼침각 °', spread, 1, 90)}
          <details className="science-detail">
            <summary>첫 파면과 선 모양</summary>
            {num([...q, 'gap'], '나팔과 거리', gap, 0, 120)}
            {num([...q, 'radius'], '첫 호 반지름', initial, 0.1, 300)}
            {num([...q, 'strokeWidth'], '선 굵기', b.strokeWidth ?? 1, 0.1, 12)}
            {choose([...q, 'stroke'], '색', { black: '검정', '#666': '회색', '#aaa': '옅은 회색' })}
          </details>
        </>
      )}
      <OffsetFields
        fields={fields}
        p={[...path, 'frequency']}
        value={s?.frequency}
        label="진동수"
        fs={fs}
        dy={-box.height / 2 - fs * 2.2}
        leader
      />
      <details className="science-detail">
        <summary>장치 크기와 형태</summary>
        {choose([...path, 'head'], '모양', { horn: '나팔형', bulb: '원형' })}
        {num([...path, 'aperture'], bulb ? '지름' : '나팔 높이', aperture, 0.1, box.height - base)}
        {!bulb && (
          <>
            {num([...path, 'depth'], '나팔 길이', depth, 0.1, 160)}
            {num([...path, 'neck'], '중앙 너비', neck, 0.1, 120)}
          </>
        )}
        {num([...path, 'post'], '기둥 두께', post, 0.1, 80)}
        {num([...path, 'offset'], '기둥 가로 위치', 0, -box.width / 2, box.width / 2)}
        {mount !== 'suspended' && num([...path, 'baseHeight'], '받침 높이', base, 0.1, box.height * 0.78)}
        {mount === 'wheels' && (
          <>
            {num([...path, 'wheel'], '바퀴 반지름', wheel, 0.1, Math.min(base * 0.44, box.width * 0.23))}
            {toggle([...path, 'hub'], '바퀴 중심 표시')}
          </>
        )}
      </details>
      <p className="science-help">
        나팔 끝을 눌러 방향을 바꾸거나 가로로 끌어 길이를 맞추세요. 음파의 호를 끌어 간격을 바꾸고, 바깥 호의 끝을
        끌어 펼침각을 조절하세요.
      </p>
    </>
  )
}
