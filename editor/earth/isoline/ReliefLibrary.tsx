import { t } from '../../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, MountainSnow } from 'lucide-react'
import type { IsolineMapMark as Field } from '../../../src/earth/isoline/types'
import { assertFigureSchema } from '../../../src/validate'
import { fitTerrain } from '../../../src/earth/isoline/fit'

import { terrainSources as places } from '../../../src/earth/isoline/terrain'

type Props = {
  m: Field
  choose: (next: Field, selection: string) => void
  selected?: string
  loading: (b: boolean) => void
}
export function ReliefLibrary({ m, choose, selected, loading }: Props) {
  const [busy, wait] = useState('')
  const [error, fail] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function read(id: string) {
    request.current?.abort()
    const task = new AbortController()
    request.current = task
    const { file, index: i } = places[Number(id)]
    wait(id)
    loading(true)
    fail('')
    try {
      const res = await fetch('/library/' + file + '.json', { signal: task.signal, credentials: 'omit' })
      if (!res.ok) throw Error()
      const m0 = assertFigureSchema(await res.json()).marks?.[i]
      if (m0?.type !== 'isolineMap' || !m0.grid?.geo) throw Error()
      if (!task.signal.aborted) {
        const fitted = fitTerrain(m, m0)
        if (!m.name || m.name === '빈 지도') fitted.name = m0.name
        choose(fitted, id)
      }
    } catch {
      if (!task.signal.aborted) fail(t('지형을 불러오지 못했습니다. 다시 선택하세요.'))
    } finally {
      if (!task.signal.aborted) {
        wait('')
        loading(false)
      }
    }
  }
  return (
    <div className="ob-terrain">
      <label>
        {busy ? <LoaderCircle className="animate-spin" /> : <MountainSnow />}
        {t('실제 지형')}
        <SearchSelect
          aria-label={t('실제 지형 불러오기')}
          aria-busy={!!busy}
          value={busy || selected || ''}
          onValueChange={(next) => void read(next)}
        >
          <option disabled value="">
            {t('지역 선택…')}
          </option>
          {places.map(({ label: name }, i) => (
            <option value={String(i)} key={name}>
              {t(name)}
            </option>
          ))}
        </SearchSelect>
      </label>
      {error ? (
        <small role="alert">{error}</small>
      ) : (
        <small>{busy ? t('표고를 불러오는 중…') : t('표고와 축척만 불러옵니다')}</small>
      )}
    </div>
  )
}
