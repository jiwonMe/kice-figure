import { t } from '../../src/i18n/index'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Size } from '../../src/illustration/bitmap-edit'
import {
  forgetIllustration,
  onPaper,
  readIllustration,
  recentIllustrations,
  saveIllustration,
  type Entry,
  type Saved,
} from './draft-store'
import type { Ink } from './useInk'
import type { Art } from './useArtSource'

type Storage = {
  pending: Promise<void>
  saved?: Saved
  generation: number
  failed: boolean
}
export function useArtDraft(s: Ink, a: Art, page: Size) {
  const [list, show] = useState<Entry[]>([])
  const [status, stamp] = useState<'empty' | 'saving' | 'saved' | 'error'>('empty')
  const store = useRef<Storage>({ pending: Promise.resolve(), generation: 0, failed: false })
  const plate = s.m,
    candidate = a.candidate
  const dirty = !!plate && (s.dirty || !!candidate)
  const { width, height } = page
  function refresh() {
    void recentIllustrations().then(show, () => show([]))
  }
  useEffect(() => {
    if (plate) return
    refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [!!plate])
  useLayoutEffect(() => {
    if (status !== 'saving' && status !== 'error') return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [status])
  // Writes are serialized. The canvas keeps drag previews local until release.
  function write() {
    const st = store.current
    const n = ++st.generation
    if (!dirty && !st.saved && n === 1) return
    stamp('saving')
    st.pending = st.pending.then(async () => {
      if (n !== st.generation) return
      try {
        if (dirty && plate) {
          if (st.saved?.snapshot.plate !== plate || st.saved.snapshot.candidate !== candidate)
            st.saved = await saveIllustration({ plate, candidate, page: { width, height } }, st.saved)
        } else if (st.saved) {
          await forgetIllustration(st.saved.meta)
          st.saved = undefined
        }
        st.failed = false
        if (n === st.generation) {
          stamp(st.saved ? 'saved' : 'empty')
          if (!plate) refresh()
        }
      } catch {
        st.failed = true
        if (n === st.generation) stamp('error')
      }
    })
  }
  // Invalidate the old “saved” badge before painting the next edit. A user
  // can close the window or refresh as soon as the new caption appears.
  useLayoutEffect(write, [plate, candidate, dirty, width, height])
  async function finish(keep = false) {
    const st = store.current
    if (!keep) ++st.generation
    await st.pending
    if (keep) {
      if (st.failed || !st.saved)
        throw Error(t('초안을 저장하지 못했습니다. 삽화를 도판에 넣거나 저장 공간을 확인하세요.'))
      return
    }
    if (st.saved) await forgetIllustration(st.saved.meta)
  }
  function resume(meta: Entry) {
    return a.run(t('삽화 초안을 여는 중'), async (signal) => {
      const st = store.current
      await st.pending
      try {
        const saved = await readIllustration(meta)
        signal.throwIfAborted()
        const m = onPaper(saved.snapshot, page)
        st.saved = saved
        s.load(m, true)
        a.show(saved.snapshot.candidate)
        a.notify(t('주석과 그림을 불러왔습니다. 적용하면 새 레이어로 들어갑니다.'))
      } finally {
        refresh()
      }
    })
  }
  async function remove(meta: Entry) {
    try {
      const removed = await forgetIllustration(meta)
      if (!removed) a.warn(t('다른 창에서 바뀐 초안입니다. 다시 확인하세요.'))
    } catch {
      a.warn(t('초안을 삭제하지 못했습니다. 저장 공간을 확인하세요.'))
    }
    refresh()
  }
  return { list, status, write, dirty, finish, resume, remove }
}
export type Backup = ReturnType<typeof useArtDraft>
