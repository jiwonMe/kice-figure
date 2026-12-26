import { t } from '../../../src/i18n/index'
import { GitFork, ChevronRight } from 'lucide-react'
import { usePointView } from '../PointView'
import './branches.css'

export function BranchField({ ids }: { ids: string[] }) {
  const { branch } = usePointView()
  if (!branch || ids.length !== 1 || branch.id !== ids[0]) return null
  const { label, current, options } = branch.choices
  const order = options.findIndex((q) => q.index === current) + 1
  return (
    <button
      type="button"
      className="mc-branch-field"
      data-property-name={t('{0} 위치', label)}
      data-property-value={order + ' / ' + options.length}
      data-property-kind="choice"
      aria-label={t('{0} {1} 위치 · {2} / {3}', branch.id, label, order, options.length)}
      data-ui-hint="" aria-description={t('도판에서 위치 후보 선택')}
      onClick={branch.open}
    >
      <GitFork aria-hidden />
      <span>{t('{0} 위치', label)}</span>
      <b>
        {order} / {options.length}
      </b>
      <ChevronRight aria-hidden />
    </button>
  )
}
