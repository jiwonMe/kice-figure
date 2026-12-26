import { t } from '../../src/i18n/index'
import { divisionKey } from '../../src/maps/division-index'
import { useEffect, useState } from 'react'
import type { MapMark } from './map-preview'
import { atlasReady } from './atlas'
import { loadRivers } from './river-store'
import { loadDivisions } from './division-store'

// The map dialog can open before the stage finishes rendering an imported
// file. Keep the land editable and block save until the preview is complete.
export function useMapAtlas(m: MapMark) {
  const country = m.type === 'worldMap' && m.divisions ? divisionKey(m.divisions) : undefined
  const [message, setMessage] = useState('')
  const [attempt, retry] = useState(0)
  const [, refresh] = useState(0)
  const ready = atlasReady(m)
  useEffect(() => {
    if (ready) return
    setMessage('')
    let active = true
    const request = country ? loadDivisions(country) : loadRivers()
    request.then(
      () => {
        if (active) refresh((x) => x + 1)
      },
      (e: Error) => {
        if (active) setMessage(e.message)
      },
    )
    return () => {
      active = false
    }
  }, [country, ready, attempt])
  return {
    ready,
    error: !ready && !!message,
    notice: ready ? '' : message || (country ? t('지역 경계를 불러오는 중…') : t('하천 경계를 불러오는 중…')),
    retry: () => retry((x) => x + 1),
  }
}
