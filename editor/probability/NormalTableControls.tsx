import { t } from '../../src/i18n/index'
import { useState } from 'react'
import { Calculator, Rows3 } from 'lucide-react'
import { Numeric, Section } from '../properties/PropertyControls'
import { normalSettings, normalRows, zSteps } from '../../src/probability/distribution'
import type { TableMark } from '../../src/charts/table-types'
import type { Path, Update } from '../model'

export function NormalTableControls({ mark: m, base, update }: { mark: TableMark; base: Path; update: Update }) {
  const data = normalSettings(m)
  const [draft, write] = useState<string>(),
    [error, warn] = useState('')
  if (!data) return null
  const { labels, start, step, digits, matches, regular, valid } = data
  const n = labels.length
  const path = [...base, 'rows']
  function save(list: string[], places = digits, key?: string) {
    try {
      const next = normalRows(list, places, m.rows)
      update([[path, next]], key)
      warn('')
      write(undefined)
    } catch (e) {
      warn((e as Error).message)
    }
  }
  const values = draft ?? labels.join(', ')
  const sequence = (v = start, d = step, k = n, key?: string) => save(zSteps(v, d, k), digits, key)
  return (
    <Section name={t('표준정규분포표')}>
      {regular && n > 0 && (
        <>
          <Numeric
            name={t('처음 z')}
            value={start}
            bounds={[0, 9, 0.1]}
            change={(v, key) => sequence(v, step, n, key)}
          />
          <Numeric
            name={t('z 간격')}
            value={step}
            bounds={[0.001, 3, 0.1]}
            change={(v, key) => sequence(start, Math.max(0.001, v), n, key)}
          />
          <Numeric
            name={t('값 개수')}
            value={n}
            bounds={[1, 40, 1]}
            change={(v, key) => sequence(start, step, v, key)}
          />
        </>
      )}
      {valid && n > 0 && (
        <Numeric name={t('소수 자릿수')} value={digits} bounds={[1, 6, 1]} change={(v, key) => save(labels, v, key)} />
      )}
      <label className="text-xs text-muted-foreground">
        {t('행별 z값')}
        <textarea
          className="kit-data mt-1"
          aria-label={t('행별 z값')}
          rows={2}
          value={values}
          onChange={(e) => {
            write(e.target.value)
            warn('')
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') {
              e.stopPropagation()
              write(undefined)
              warn('')
            }
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              save(values.trim().split(/[,\s]+/))
            }
          }}
        />
      </label>
      <div className="science-row">
        <button onClick={() => save(values.trim().split(/[,\s]+/))}>
          <Calculator />
          {t('확률 다시 계산')}
        </button>
        {!regular && (
          <button onClick={() => save(zSteps(0.5, 0.5, 6))}>
            <Rows3 />
            {t('등간격')}
          </button>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      ) : (
        <p className="science-help">
          {draft == null && matches
            ? t('0에서 z까지의 확률입니다. z값을 쉼표나 줄바꿈으로 구분하세요.')
            : t('위 값을 확인하고 다시 계산하면 오른쪽 확률 열이 바뀝니다.')}
        </p>
      )}
    </Section>
  )
}
