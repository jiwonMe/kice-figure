import { t } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { groupCategories, type CategoryAxis } from '../../src/charts/category-axis'
import type { ComboChartMark as Chart } from '../../src/charts/combo-types'
import type { comboLayout } from '../../src/charts/combo-geometry'
import { Numeric } from '../properties/PropertyControls'
import { Pick, controls, type ScienceProps } from '../properties/ScienceFields'

export function CategoryFields(props: ScienceProps<Chart> & { layout: ReturnType<typeof comboLayout> }) {
  const { layout: l, mark: m } = props
  const { change, num, text, toggle, set } = controls(props)
  const axis = m.categoryAxis ?? {},
    groups = axis.groups
  const patch = (p: Partial<CategoryAxis>) => set(['categoryAxis'], { ...axis, ...p })
  const n = m.categories.length
  return (
    <>
      {l.zeroY !== undefined && (
        <>
          <Pick
            label={t('범주 위치')}
            value={axis.onZero ? 'zero' : 'bottom'}
            options={[
              ['bottom', t('그래프 아래')],
              ['zero', t('0 기준선')],
            ]}
            change={(value) => patch({ onZero: value === 'zero' })}
          />
          {num(['categoryGap'], t('이름 간격'), l.fs * 0.35, -50, 200)}
          <p className="science-help">{t('범주 아래의 파란 손잡이를 0선이나 아래쪽으로 끌어 옮길 수 있습니다.')}</p>
        </>
      )}
      <div className="science-row">
        <button aria-pressed={axis.spacing !== 'numeric'} onClick={() => patch({ spacing: 'even' })}>
          {t('같은 간격')}
        </button>
        <button aria-pressed={axis.spacing === 'numeric'} onClick={() => patch({ spacing: 'numeric' })}>
          {t('연도·수치 간격')}
        </button>
      </div>
      {axis.spacing === 'numeric' && !l.numeric ? (
        <p className="science-help" role="status">
          {t('지금은 같은 간격입니다. 첫 열에 1990, 2000, 2023처럼 숫자를 오름차순 또는 내림차순으로 두 개 이상 넣으세요. 단위는 통일하세요.')}
        </p>
      ) : (
        <p className="science-help">
          {t('첫 열의 숫자를 써서 연도 간격을 맞춥니다. 표시 간격을 늘려도 중간 자료와 마지막 범주는 남습니다.')}
        </p>
      )}
      <Numeric
        name={t('몇 칸마다 표시')}
        bounds={[1, Math.max(n, 2), 1]}
        value={axis.every ?? 1}
        change={(v) => patch({ every: Math.max(1, Math.round(v)) })}
      />
      <Pick
        label={t('세로 격자')}
        value={axis.grid ?? ''}
        options={[
          ['', t('없음')],
          ['center', t('범주 중앙')],
          ['between', t('범주 사이')],
        ]}
        change={(grid) => patch({ grid: (grid || undefined) as CategoryAxis['grid'] })}
      />
      {axis.grid && (
        <>
          {num(['categoryAxis', 'gridWidth'], t('세로선 두께'), m.gridWidth ?? l.sw * 0.7, 0, 12, 0.05)}
          <Toggle
            label={t('세로 점선')}
            checked={(axis.gridDash ?? m.gridDash)?.length !== 0}
            onChange={(v) => patch({ gridDash: v ? [4, 3] : [] })}
          />
        </>
      )}
      <div className="science-row">
        <button
          aria-pressed={!!groups}
          onClick={() => (groups ? patch({ groups: undefined }) : change(groupCategories(m, 2)))}
        >
          {groups ? t('묶음 해제') : t('범주 묶기')}
        </button>
      </div>
      {groups && (
        <>
          <p className="science-help">
            {t('남·여처럼 반복되는 항목을 묶습니다. 제목은 더블클릭으로 수정하고 위의 괄호를 끌어 간격을 맞춥니다.')}
          </p>
          <Numeric
            name={t('한 묶음의 칸 수')}
            bounds={[1, Math.max(2, n), 1]}
            value={groups.span}
            change={(v) => change(groupCategories(m, Math.max(1, Math.round(v))))}
          />
          {!l.numeric &&
            groups.span > 1 &&
            num(['categoryAxis', 'groups', 'spread'], t('묶음 안 간격 비율'), 1, 0.1, 1, 0.01)}
          {num(['categoryAxis', 'groups', 'fontSize'], t('묶음 제목 크기'), l.groupSize, 1, 180)}
          {num(['categoryAxis', 'groups', 'gap'], t('묶음 제목 간격'), l.groupGap, 0, 500)}
          {toggle(['categoryAxis', 'groups', 'divider'], t('묶음 구분선'), true)}
          {l.headers.map(({ i }) => text(['categoryAxis', 'groups', 'labels', i], t('{0}번 묶음', i + 1)))}
        </>
      )}
      <div className="science-row">
        <button onClick={() => props.selectPart('chart')}>{t('전체 보기')}</button>
      </div>
    </>
  )
}
