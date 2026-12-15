import { createContext, lazy, Suspense, useContext, useState, type ReactNode } from 'react'
import type { SuspensionLabMark } from '../../../src/physics/suspension/types'
import type { CommitChanges, CommitResult } from '../../canvas/useDropPreview'
import { createObject } from '../../objects'
import type { Path } from '../../model'

const Studio = lazy(() => import('./SuspensionStudio'))
export type LabSession = { initial: SuspensionLabMark; path?: Path }
type Actions = {
  open: boolean
  start: () => void
  edit: (initial: SuspensionLabMark, path: Path) => void
}
const Context = createContext<Actions | null>(null)

export function useLab() {
  const actions = useContext(Context)
  if (!actions) throw Error('노면 응답 실험실을 열 수 없습니다.')
  return actions
}

export function useLabDialog(page: { width: number; height: number }, count: number) {
  const [session, set] = useState<LabSession>()
  const actions: Actions = {
    open: !!session,
    start: () => set({ initial: createObject('suspensionLab', page, count) as SuspensionLabMark }),
    edit: (initial, path) => set({ initial, path }),
  }
  return { session, actions, close: () => set(undefined) }
}

export function LabProvider({ dialog, add, commit, children }: {
  dialog: ReturnType<typeof useLabDialog>
  add: (m: SuspensionLabMark) => CommitResult
  commit: CommitChanges
  children: ReactNode
}) {
  const { actions, session, close } = dialog
  return (
    <Context.Provider value={actions}>
      {children}
      {session && (
        <Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/40">실험실 준비 중…</div>}>
          <Studio session={session} apply={m => session.path ? commit([[session.path, m]]) : add(m)} close={close} />
        </Suspense>
      )}
    </Context.Provider>
  )
}
