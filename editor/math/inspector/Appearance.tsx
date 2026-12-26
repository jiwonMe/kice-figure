import { t } from '../../../src/i18n/index'
import { ArrowUp, Baseline, CircleDot, Eye, EyeOff, PaintBucket, Spline, type LucideIcon } from 'lucide-react'
import { Section } from '../../properties/PropertyControls'
import { Pick } from '../../properties/DialFields'
import { StudioSwitch as Toggle } from './StudioSwitch'
import { automaticLength, displayLabel, rowLabel, updateLabel } from '../../../src/math/edit'
import { quote, setAnnotation, setFields, unquote, type Fields, type Declaration } from '../../../src/math/source'
import type { Dial, Switch } from '../../../src/math/dials'
import type { MathDraft } from '../useMathDraft'
import { StudioNumber } from './StudioNumber'
import { TextField } from './TextField'
import { canEditLabel } from '../labelEditing'

type Props = { draft: MathDraft; rows: Declaration[]; numbers: Dial[]; switches: Switch[] }
// Dial names are Korean identifiers; StudioNumber translates them for display.
const keys = ['점 크기', '라벨 간격', '글자 크기 pt', '선 굵기', '불투명도', '빗금 간격', '빗금 각도']
export const isAppearance = (q: Dial) => keys.includes(q.name) || q.name.startsWith('명암 ')
function options<T>(list: T[], get: (item: T) => string) {
  const [value, ...rest] = list.map(get)
  return rest.every((item) => item === value) ? value : undefined
}

const directions = [
  ['top-left', t('왼쪽 위'), -45],
  ['top', t('위'), 0],
  ['top-right', t('오른쪽 위'), 45],
  ['left', t('왼쪽'), -90],
  null,
  ['right', t('오른쪽'), 90],
  ['bottom-left', t('왼쪽 아래'), -135],
  ['bottom', t('아래'), 180],
  ['bottom-right', t('오른쪽 아래'), 135],
] as const
function LabelPosition({ value, change }: { value?: string; change: (v: string) => void }) {
  const name = directions.find((q) => q && q[0] === value)?.[1]
  return (
    <div
      className="ms-directions"
      data-inspector-field=""
      data-property-name={t('라벨 위치')}
      data-property-kind="choice"
      data-property-value={name ?? t('혼합')}
    >
      <div>
        {t('라벨 위치')}<small>{name ?? t('혼합')}</small>
      </div>
      <div role="group" aria-label={t('라벨 위치')}>
        {directions.map((option) =>
          option ? (
            <button
              key={option[0]}
              type="button"
              aria-label={t('라벨 {0}', option[1])}
              data-ui-hint={option[1]}
              aria-pressed={option[0] === value}
              onClick={() => change(option[0])}
            >
              <ArrowUp style={{ transform: 'rotate(' + option[2] + 'deg)' }} />
            </button>
          ) : (
            <i key="center" aria-hidden="true" />
          ),
        )}
      </div>
    </div>
  )
}

function Choice({
  name,
  labels,
  mode,
  item,
  change,
}: {
  name: string
  labels: [string, string]
  mode: 'line' | 'fill'
  item: Switch
  change: (on: boolean) => void
}) {
  return (
    <div
      className="ms-choice"
      role="group"
      aria-label={name}
      data-property-name={name}
      data-property-kind="choice"
      data-property-value={item.mixed ? t('혼합') : labels[+item.active]}
    >
      <span>{name}</span>
      <div>
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={!item.mixed && item.active === !!i}
            onClick={() => {
              if (item.mixed || item.active !== !!i) change(!!i)
            }}
          >
            <i data-sample={mode + i} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Values({ values, icon, name }: { values: Dial[]; icon: LucideIcon; name: string }) {
  if (!values.length) return null
  return (
    <Section
      name={name}
      icon={icon}
      summary={values.map((q) => (q.mixed ? t('혼합') : String(+q.value.toFixed(3)))).join(' · ')}
    >
      {values.map(({ chip: _, ...v }) => (
        <StudioNumber key={v.name} {...v} dial={v.name.includes('각') && v.bounds[0] < 0 ? 'angle' : undefined} />
      ))}
    </Section>
  )
}
export function Appearance({ draft: d, rows, numbers, switches }: Props) {
  const {
    mark: { dsl },
    source: s,
    selected: ids,
  } = d
  const q = rows[0],
    only = rows.length === 1
  const byName = (name: string) => numbers.find((v) => v.name === name)
  const control = (name: string) => {
    const v = byName(name)
    if (!v) return null
    const { chip: _, ...rest } = v
    return <StudioNumber key={name} {...rest} />
  }
  const dash = switches.find((v) => v.name === '점선')
  const hatch = switches.find((v) => v.name === '빗금')
  const light = switches.find((v) => v.name === '구형 명암')
  const offset = byName('라벨 간격')
  const label = only ? displayLabel(rowLabel(s, q)) : ''
  const canLabel = only && canEditLabel(q)
  const labelSize = byName('글자 크기 pt')
  const note = (r: Declaration) => s.notes.get(r.id)?.fields ?? {}
  const show = options(rows, (r) => (note(r).visible === 'false' ? '숨김' : '표시'))
  const edit = (next: () => string) => void d.edit(() => ({ dsl: next(), ids }))
  const annotate = (patch: Fields) => rows.reduce((out, r) => setAnnotation(out, r.id, patch), dsl)
  const rawDash = only ? note(q).lineDash : ''
  const pattern = rawDash
    ?.match(/^\[\s*([\d.]+)\s*,\s*([\d.]+)\s*\]$/)
    ?.slice(1)
    .map(Number)
  const pointSize = byName('점 크기')
  const segment = only && ['Segment', 'Vector'].includes(q.kind)
  const measured = segment && automaticLength(s, q)
  const segmentGap = +(note(q).labelOffset ?? 10)
  const angleGap = +(q.fields.labelOffset ?? 10)
  const labelPosition = options(rows, (r) => unquote(note(r).labelPosition ?? '"top"'))
  return (
    <>
      {dash && (
        <Section
          name={t('선 스타일')}
          icon={Spline}
          summary={
            (dash.mixed ? t('혼합') : dash.active ? t('점선') : t('실선')) +
            ' · ' +
            (byName('선 굵기')?.mixed ? t('혼합') : (byName('선 굵기')?.value ?? t('수식')))
          }
        >
          <div className="ms-stroke">
            <Choice
              name={t('선 종류')}
              labels={[t('실선'), t('점선')]}
              mode="line"
              item={dash}
              change={(on) => edit(() => dash.set(on))}
            />
            <button
              className="ms-eye"
              data-ui-hint=""
              data-property-name={t('선 표시')}
              data-property-kind="action"
              data-property-value={t(show ?? '혼합')}
              aria-label={show === '표시' ? t('선 숨기기') : t('선 보이기')}
              onClick={() => edit(() => annotate({ visible: show !== '표시' }))}
            >
              {show === '표시' ? <Eye /> : <EyeOff />}
            </button>
          </div>
          {control('선 굵기')}
          {pattern?.every(Number.isFinite) && (
            <div className="ms-pair">
              {pattern.map((value, i) => (
                <StudioNumber
                  key={i}
                  name={i ? t('공백 길이') : t('점선 길이')}
                  value={value}
                  bounds={[0.1, 500, 0.25]}
                  set={(v) =>
                    annotate({ lineDash: '[' + pattern.map((n, j) => (i === j ? v : n)).join(',') + ']' })
                  }
                />
              ))}
            </div>
          )}
        </Section>
      )}
      {(hatch || light || byName('불투명도')) && (
        <Section
          name={t('채우기와 명암')}
          icon={PaintBucket}
          summary={hatch?.mixed ? t('혼합') : hatch?.active ? t('빗금') : light?.active ? t('구형 명암') : t('회색')}
        >
          {hatch && (
            <Choice
              name={t('채우기')}
              labels={[t('회색'), t('빗금')]}
              mode="fill"
              item={hatch}
              change={(on) => edit(() => hatch.set(on))}
            />
          )}
          {control('불투명도')}
          {hatch?.active && (
            <>
              {control('빗금 간격')}
              {control('빗금 각도')}
            </>
          )}
          {light && <Toggle label={t('구형 명암')} checked={light.active} onChange={(v) => edit(() => light.set(v))} />}
          {numbers.filter((v) => v.name.startsWith('명암 ')).map((v) => control(v.name))}
        </Section>
      )}
      {(canLabel || pointSize || labelSize || offset) && (
        <Section
          name={pointSize ? t('점과 라벨') : q.kind === 'Text' ? t('글자와 수식') : t('라벨')}
          icon={pointSize ? CircleDot : Baseline}
          summary={
            label ||
            (measured ? t('자동') : undefined) ||
            (pointSize
              ? pointSize.mixed
                ? t('혼합')
                : pointSize.value === 0
                  ? t('점 숨김')
                  : t('점 {0}', pointSize.value)
              : undefined)
          }
        >
          {canLabel && (
            <TextField
              name={q.kind === 'Text' ? t('내용') : t('라벨')}
              value={label}
              hint={measured ? t('길이 자동 표시 중') : t('A 또는 $x^2$')}
              save={(v) => edit(() => updateLabel(dsl, q.id, v))}
            />
          )}
          {segment && !label && (
            <Toggle
              label={q.kind === 'Vector' ? t('벡터 크기 자동 표시') : t('선분 길이 자동 표시')}
              hint={t('두 점 사이의 거리를 작도 좌표로 표시합니다. 직접 입력한 라벨이 우선합니다.')}
              checked={measured}
              onChange={(on) => edit(() => updateLabel(dsl, q.id, '', on))}
            />
          )}
          {control('글자 크기 pt')}
          {control('점 크기')}
          {control('라벨 간격')}
          {offset && rows.every((r) => rowLabel(s, r)) && (
            <LabelPosition
              value={labelPosition}
              change={(v) => edit(() => annotate({ labelPosition: quote(v) }))}
            />
          )}
          {(!!label || measured) && segment && (
            <>
              <Pick
                label={t('라벨 기준')}
                value={unquote(note(q).labelAnchor || '"middle"')}
                options={[
                  ['start', t('시작점')],
                  ['middle', t('가운데')],
                  ['end', t('끝점')],
                ]}
                change={(v) => edit(() => annotate({ labelAnchor: quote(v) }))}
              />
              <Pick
                label={t('라벨 방향')}
                value={unquote(note(q).labelSide || '"left"')}
                options={[
                  ['left', t('왼쪽')],
                  ['right', t('오른쪽')],
                ]}
                change={(v) => edit(() => annotate({ labelSide: quote(v) }))}
              />
              {Number.isFinite(segmentGap) && (
                <StudioNumber
                  name={t('라벨 간격')}
                  value={segmentGap}
                  bounds={[0, 500, 0.5]}
                  set={(v) => annotate({ labelOffset: v })}
                />
              )}
            </>
          )}
          {!!label && q.kind === 'AngleAnnotation' && Number.isFinite(angleGap) && (
            <StudioNumber
              name={t('라벨 간격')}
              value={angleGap}
              bounds={[-200, 500, 0.5]}
              set={(v) => setFields(dsl, q.id, { labelOffset: v })}
            />
          )}
        </Section>
      )}
    </>
  )
}
