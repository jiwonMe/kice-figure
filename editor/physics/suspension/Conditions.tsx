import { t } from '../../../src/i18n/index'
import { memo, type ReactNode } from 'react'
import {
  ArrowLeftRight,
  CarFront,
  Check,
  ChevronDown,
  CornerDownLeft,
  GitCompare,
  Route,
  ScanLine,
} from 'lucide-react'
import { Section } from '../../properties/PropertyControls'
import type { PropertyPage } from '../../panel-memory'
import { ControlPanel, LabComparison } from '../../lab/ControlPanel'
import { LabDial } from '../../lab/LabDial'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { SearchSelect } from '../../components/ui/search-select'
import {
  limits,
  roads,
  vehicles,
  vehicleName,
  suspensionOf,
  type Road,
} from '../../../src/physics/suspension/types'
import type { RoadDraft as Lab } from '../../../src/integrated/road'
import { sameInput } from '../../lab/useLabDraft'
import { fieldLabel, fields, type Parameter } from './measurements'

type Change = (patch: Partial<Lab>, merge?: string) => void
const roadIcons: Record<Road, string> = {
  bump: 'M1 13H8C16 13 12 3 21 3S26 13 34 13H41',
  dip: 'M1 4H8C16 4 12 14 21 14S26 4 34 4H41',
  double: 'M1 13H4C8 13 7 4 12 4S16 13 20 13H22C26 13 25 4 30 4S34 13 38 13H41',
  wave: 'M1 13C5 13 4 4 8 4S11 13 15 13S18 4 22 4S25 13 29 13S32 4 36 4S38 13 41 13',
  flat: 'M1 11H41',
}
function RoadIcon({ road }: { road: Road }) {
  return (
    <svg
      aria-hidden="true"
      className="lab-profile"
      viewBox="0 0 42 18"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
    >
      <path d={roadIcons[road]} />
    </svg>
  )
}

function RoadChoice({ m, change }: { m: Lab; change: Change }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="lab-select"
        aria-label={t('노면 선택')}
        data-property-name={t('노면 선택')}
        data-property-kind="choice"
        data-property-value={t(roads[m.road])}
      >
        <RoadIcon road={m.road} />
        <span>{t(roads[m.road])}</span>
        <ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="lab-menu" aria-label={t('노면 종류')}>
        {(Object.keys(roads) as Road[]).map((key) => (
          <DropdownMenuItem key={key} onSelect={() => change({ road: key })}>
            <RoadIcon road={key} />
            {t(roads[key])}
            {m.road === key && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const carFields = ['mass', 'stiffness', 'dampingRatio'] as const

type Props = { m: Lab; page: PropertyPage; initial: Lab; change: Change; tabs: ReactNode }
export const Conditions = memo(function Conditions({ m, initial, page, change, tabs }: Props) {
  const vehicle = vehicleName(m)
  const reference = vehicleName(m.reference)
  const same = carFields.every((field) => m[field] === m.reference[field])
  const { road, speed, heightMm, lengthM, gapM, compare, view, layout, output } = initial
  const route = { road, speed, heightMm, lengthM, gapM }
  const car = suspensionOf(initial)
  const comparison = { compare, reference: initial.reference }
  const inputs = { ...car, ...route, ...comparison }
  const option = (name: string, detail: string, patch: Partial<Lab>) => ({
    name,
    detail,
    disabled: (Object.keys(patch) as (keyof Lab)[]).every((key) => sameInput(m[key], patch[key])),
    apply: () => change(patch),
  })
  const driving: Parameter[] = ['speed']
  if (m.road !== 'flat') driving.push('heightMm', 'lengthM')
  if (m.road === 'double') driving.push('gapM')
  function dial(field: Parameter) {
    const [, unit, step] = fields[field]
    const [min, max] = limits[field]
    const value = m[field]
    const digits =
      field === 'dampingRatio' || +value.toFixed(2) !== value ? 3 : step < 1 || !Number.isInteger(value) ? 2 : 0
    const note =
      field === 'mass'
        ? t('한 바퀴')
        : field !== 'dampingRatio'
          ? undefined
          : value === 0
            ? t('무감쇠')
            : value === 1
              ? t('임계 감쇠')
              : value > 1
                ? t('과감쇠')
                : t('부족 감쇠')
    return (
      <LabDial
        key={field}
        {...{ field, unit, min, max, step, value, digits, note }}
        name={t(fieldLabel(field, m))}
        initial={initial[field]}
        description={field === 'mass' ? t('한 바퀴가 받치는 차체 질량') : undefined}
        reference={
          m.compare && (field === 'mass' || field === 'stiffness' || field === 'dampingRatio')
            ? m.reference[field]
            : undefined
        }
        bound={(n) => Math.min(max, Math.max(min, +n.toFixed(3)))}
        change={(n, key) => change({ [field]: n }, key)}
      />
    )
  }
  return (
    <ControlPanel
      className="lab-conditions"
      page={page}
      tabs={tabs}
      reset={() => change(inputs)}
      description={t('차량과 주행 조건, 비교 기준을 원래대로 복원')}
      options={[
        option(t('차량 설정만'), t(vehicleName(initial)), car),
        option(t('주행 조건만'), t(roads[road]) + ' · ' + speed + ' km/h', route),
        option(t('비교 기준만'), compare ? t(vehicleName(initial.reference)) : t('비교 해제'), comparison),
        option(t('전체 설정 초기화'), t('그래프와 도판 구성 포함'), { ...inputs, view, layout, output }),
      ]}
    >
      <Section name={t('차량 설정')} icon={CarFront} summary={t(vehicle)} keepMounted>
        <div
          className="lab-preset"
          data-property-name={t('차량 유형')}
          data-property-kind="choice"
          data-property-value={t(vehicle)}
        >
          <SearchSelect
            aria-label={t('차량 설정')}
            className="lab-select"
            value={vehicle}
            onValueChange={(name) => change(vehicles[name as keyof typeof vehicles])}
          >
            {vehicle === '사용자 설정' && <option disabled value="사용자 설정">{t('사용자 설정')}</option>}
            {Object.keys(vehicles).map((name) => (
              <option key={name} value={name}>{t(name)}</option>
            ))}
          </SearchSelect>
        </div>
        <div className="lab-stack">{carFields.map(dial)}</div>
      </Section>
      <Section name={t('주행 조건')} icon={Route} summary={t(roads[m.road]) + ' · ' + m.speed + ' km/h'} keepMounted>
        <RoadChoice m={m} change={change} />
        <div className="lab-stack">{driving.map(dial)}</div>
      </Section>
      <Section name={t('기준과 비교')} icon={GitCompare} summary={m.compare ? t(reference) : t('꺼짐')} keepMounted>
        <div className="lab-comparison-row">
          <span>{m.compare ? t(reference) : t('기준 차량 표시')}</span>
          <button
            role="switch"
            className="lab-switch"
            aria-checked={m.compare}
            aria-label={t('기준과 비교')}
            data-property-name={t('기준 차량 표시')}
            data-property-kind="flag"
            data-property-value={m.compare ? t('켜짐') : t('꺼짐')}
            onClick={() => change({ compare: !m.compare })}
          >
            <i />
          </button>
        </div>
        {m.compare && (
          <>
            <LabComparison
              rows={carFields.map((field) => ({
                name: field === 'mass' ? t('질량 (kg)') : field === 'stiffness' ? t('강성 (kN/m)') : t('감쇠비'),
                reference: String(m.reference[field]),
                current: String(m[field]),
                restore: () => change({ [field]: m.reference[field] }),
              }))}
            />
            <div className="lab-buttons" data-property-actions="">
              <button disabled={same} onClick={() => change({ reference: suspensionOf(m) })}>
                {same ? <Check /> : <ScanLine />}
                {same ? t('현재 차량이 기준입니다') : t('현재 차량을 기준으로')}
              </button>
              {!same && (
                <button
                  aria-label={t('차량 조건 맞바꾸기')}
                  data-ui-hint={t('현재 차량과 기준 차량 맞바꾸기')}
                  onClick={() => change({ ...m.reference, reference: suspensionOf(m) })}
                >
                  <ArrowLeftRight />
                </button>
              )}
              {reference !== '기본형' && (
                <button
                  onClick={() => change({ reference: { ...vehicles['기본형'] } })}
                  data-ui-hint={t('기본형을 비교 기준으로')}
                  aria-label={t('기본형을 비교 기준으로')}
                >
                  <CornerDownLeft />
                </button>
              )}
            </div>
          </>
        )}
      </Section>
    </ControlPanel>
  )
})
