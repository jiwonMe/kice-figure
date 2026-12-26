import { t } from '../../src/i18n/index'
import { LabelAlignment } from '../print/LabelAlignment'
import { Pick, Toggle } from './DialFields'
import { labelBox, type OffsetLabel } from '../../src/graphics/diagram-label'
import type { Path } from '../model'
import { CoordinatePad } from './CoordinatePad'
import { InspectorText } from './PropertyControls'
import type { controls } from './ScienceFields'

export type CommonFields = Omit<ReturnType<typeof controls>, 'change'>

export function OffsetFields({
  fields,
  p,
  value,
  label,
  fs,
  dx = 0,
  dy = 0,
  leader = false,
  circle = false,
}: {
  fields: CommonFields
  p: Path
  value?: OffsetLabel
  label: string
  fs: number
  dx?: number
  dy?: number
  leader?: boolean
  circle?: boolean
}) {
  const { set, clear, num, toggle } = fields
  return (
    <>
      <InspectorText
        key={p.join('/')}
        name={label}
        value={value?.text ?? ''}
        change={(text) => (text || typeof p.at(-1) === 'number' ? set([...p, 'text'], text, true) : clear(p))}
      />
      {value && (
        <details className="science-detail">
          <summary>{t('{0} 배치', label)}</summary>
          <CoordinatePad
            name={t('{0} 위치 조절', label)}
            point={{ x: value.dx ?? dx, y: value.dy ?? dy }}
            x={[dx, -200, 200, 0.1]}
            y={[dy, -200, 200, 0.1]}
            change={({ x, y }, key) => set(p, { ...value, dx: x, dy: y }, key)}
          >
            {num([...p, 'dx'], t('가로 이동'), dx, -200, 200)}
            {num([...p, 'dy'], t('세로 이동'), dy, -200, 200)}
          </CoordinatePad>
          {fields.optional(
            [...p, 'font'],
            t('서체'),
            { 'kice:gothic': t('고딕'), 'kice:serif': t('명조'), 'kice:math': t('수식') },
            t('자동'),
          )}
          <InspectorText
            name={t('글자 색상')}
            value={value.fill ?? ''}
            change={(v) => (v.trim() ? set([...p, 'fill'], v, true) : clear([...p, 'fill']))}
          />
          {num([...p, 'fontSize'], t('글자 크기'), fs, 1, 100)}
          {(value.text.includes('\n') || value.box) && (
            <LabelAlignment value={value.align ?? 'center'} change={(a) => set([...p, 'align'], a)} />
          )}
          {value.text.includes('\n') && num([...p, 'leading'], t('줄 간격'), (value.fontSize ?? fs) * 1.24, 1, 150)}
          {value.text.includes('\n\n') &&
            num([...p, 'emptyLineHeight'], t('빈 줄 높이'), value.leading ?? (value.fontSize ?? fs) * 1.24, 0, 150)}
          {(/^[A-Z](?:_\d+)?기|\p{Script=Hangul}\s*\(|\(.*?,\s*\p{Script=Hangul}|^\d[\d.,]*\p{Script=Hangul}|\p{Script=Hangul}.*\s+[A-Za-z*]|\n[A-Za-z*]/u.test(
            value.text,
          ) ||
            value.mathSize) &&
            num([...p, 'mathSize'], t('영문·기호 크기'), value.fontSize ?? fs, 1, 120)}
          {!value.box && !value.circle && toggle([...p, 'knockout'], t('글자 뒤 선 가리기'))}
          {num([...p, 'haloWidth'], t('흰 테두리'), 0, 0, 16)}
          <Toggle
            label={t('라벨 테두리')}
            checked={!!value.box}
            onChange={(on) => {
              if (!on) return clear([...p, 'box'])
              const { width, height, size } = labelBox(value, { x: 0, y: 0 }, fs)
              set([...p, 'box'], { width: Math.ceil(width + size * 0.8), height: Math.ceil(height + size * 0.32) })
            }}
          />
          {value.box && (
            <>
              {num([...p, 'box', 'width'], t('테두리 너비'), value.box.width, 1, 1600)}
              {num([...p, 'box', 'height'], t('테두리 높이'), value.box.height, 1, 1600)}
              {num([...p, 'box', 'corner'], t('모서리 반경'), 0, 0, Math.min(value.box.width, value.box.height) / 2)}
            </>
          )}
          {circle && (
            <>
              <Toggle
                label={t('동그라미')}
                checked={!!value.circle}
                onChange={(v) => (v ? set([...p, 'circle'], fs * 0.48) : clear([...p, 'circle']))}
              />
              {value.circle && num([...p, 'circle'], t('기호 반지름'), value.circle, 0.1, 120)}
            </>
          )}
          {leader && toggle([...p, 'leader'], t('지시선'))}
          {leader &&
            value.leader &&
            fields.optional(
              [...p, 'leaderPath'],
              t('지시선 모양'),
              { xFirst: t('가로 → 세로'), yFirst: t('세로 → 가로') },
              t('직선'),
            )}
          {leader && value.leader && value.leaderPath && (
            <>
              {num([...p, 'leaderGap'], t('지시선 시작 간격'), 0, 0, 200, 0.5)}
              {value.leaderPath === 'yFirst' &&
                value.text.includes('\n') &&
                !value.box &&
                !value.circle &&
                !value.knockout && (
                  <Pick
                    label={t('지시선 연결 줄')}
                    value={String(value.leaderLine ?? 0)}
                    options={[
                      ['0', t('자동')],
                      ...value.text
                        .split('\n')
                        .slice(0, 256)
                        .flatMap((s, i): [string, string][] =>
                          s.trim() ? [[String(i + 1), t('{0}행 · {1}', i + 1, s.trim())]] : [],
                        ),
                    ]}
                    change={(n) =>
                      n === '0' ? clear([...p, 'leaderLine']) : set([...p, 'leaderLine'], Number(n))
                    }
                  />
                )}
            </>
          )}
        </details>
      )}
    </>
  )
}
