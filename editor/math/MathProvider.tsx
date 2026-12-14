import { createContext, lazy, Suspense, useContext, useState, type ReactNode } from 'react'
import type { MathDiagramMark as Sheet, Vec } from '../../src/math/types'
import type { Path } from '../model'
import type { CommitChanges, CommitResult } from '../canvas/useDropPreview'
import { mathMark, mathPresets } from '../../src/math/presets'

const Studio = lazy(() => import('./MathStudio'))
export type Session = {
  initial: Sheet
  path?: Path
  target?: string
  panel?: 'source' | 'examples' | 'design'
  at?: Vec
}
type MathActions = {
  start: (where?: Vec, content?: string) => void
  edit: (mark: Sheet, path: Path, target?: string, panel?: Session['panel']) => void
}
const Context = createContext<MathActions | null>(null)
export function useMathActions() {
  const value = useContext(Context)
  if (!value) throw Error('수학 편집기 외부에서 호출할 수 없습니다.')
  return value
}
type Page = { width: number; height: number }
export function useMathDialog(page: Page) {
  const [session, open] = useState<Session>()
  const actions: MathActions = {
    start: (where, content = mathPresets.mathBlank.dsl) => {
      const at = where ?? { x: page.width / 2, y: page.height / 2 }
      const unit = Math.min(page.width / 660, page.height / 353)
      open({ at, initial: mathMark(content, at.x, at.y, unit) })
    },
    edit: (initial, path, target, panel) => open({ initial, path, target, panel }),
  }

  return { session, open, actions }
}
export function MathProvider({
  children,
  page,
  commit,
  add,
  assistant,
  dialog,
}: {
  dialog: ReturnType<typeof useMathDialog>
  children: ReactNode
  page: Page
  commit: CommitChanges
  add: (mark: Sheet) => CommitResult
  assistant: () => void
}) {
  const { session, open, actions } = dialog
  return (
    <Context.Provider value={actions}>
      {children}
      {session && (
        <Suspense
          fallback={
            <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/40 text-white">
              수학 작도 준비 중…
            </div>
          }
        >
          <Studio
            session={session}
            page={page}
            assistant={assistant}
            close={() => open(undefined)}
            apply={(mark) => (session.path ? commit([[session.path, mark]]) : add(mark))}
          />
        </Suspense>
      )}
    </Context.Provider>
  )
}
