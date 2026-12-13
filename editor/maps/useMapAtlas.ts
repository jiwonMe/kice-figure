import { useEffect, useState } from 'react'
import type { MapMark } from './map-preview'
import { loadRivers, riversReady } from './river-store'

// The map dialog can open before the stage finishes rendering an imported
// file. Keep the land editable and block save until the preview is complete.
export function useMapAtlas(m: MapMark) {
  const needed = m.type === 'koreaMap' && !!m.rivers
  const [message, setMessage] = useState('')
  const [attempt, retry] = useState(0)
  const [, refresh] = useState(0)
  const ready = !needed || riversReady()
  useEffect(() => {
    if (!needed) return
    setMessage('')
    let active = true
    loadRivers().then(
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
  }, [needed, attempt])
  return {
    ready,
    error: !ready && !!message,
    notice: ready ? '' : message || '하천 경계를 불러오는 중…',
    retry: () => retry((x) => x + 1),
  }
}
