import { t } from '../../src/i18n/index'
import { tracingSheet } from '../../src/math/tracing'
import type { Reference } from '../assets/Reference'
import { PointViewProvider } from './PointView'
import { createContext, lazy, Suspense, useContext, useState, useLayoutEffect, type ReactNode } from 'react'
import type { MathDiagramMark as Sheet, Vec } from '../../src/math/types'
import type { Path } from '../model'
import type { CommitChanges, CommitResult } from '../canvas/useDropPreview'
import { mathMark, mathPresets } from '../../src/math/presets'

const Studio = lazy(() => import('./MathStudio'))
export type Session = {
  initial: Sheet
  reference?: string
  path?: Path
  target?: string
  panel?: 'source' | 'examples' | 'design'
  at?: Vec
}
// The canvas overlay is replaced on a committed render. Hold the chosen
// controls with the active sheet, alongside its point selection.
export function useDriveChoices(layer?: string) {
  const [drivers, remember] = useState(() => new Map<string, string>())
  useLayoutEffect(() => {
    remember((previous) => (previous.size ? new Map() : previous))
  }, [layer])
  function prefer(id: string, name: string) {
    remember((previous) => new Map(previous).set(id, name))
  }
  function reset(ids: string[]) {
    remember((previous) => {
      const next = new Map(previous)
      for (const id of ids) next.delete(id)
      return next
    })
  }
  return { drivers, prefer, reset }
}
export type DriveChoices = ReturnType<typeof useDriveChoices>
type MathActions = {
  choices: DriveChoices
  selected: string[]
  select: (ids: string[]) => void
  start: (where?: Vec, content?: string) => void
  edit: (mark: Sheet, path: Path, target?: string, panel?: Session['panel']) => void
}
const Context = createContext<MathActions | null>(null)
export function useMathActions() {
  const value = useContext(Context)
  if (!value) throw Error(t('수학 편집기 외부에서 호출할 수 없습니다.'))
  return value
}
type Page = { width: number; height: number }
export function useMathDialog(page: Page, layer: string, image?: Reference, empty = false) {
  const reference = image && !image.hidden && page.width === image.width && page.height === image.height
    ? image.src : undefined
  const [selected, select] = useState<string[]>([])
  const choices = useDriveChoices(layer)
  useLayoutEffect(() => {
    select((ids) => (ids.length ? [] : ids))
  }, [layer])
  const [session, open] = useState<Session>()
  const actions: MathActions = {
    choices,
    selected,
    select,
    start: (where, content = mathPresets.mathBlank.dsl) => {
      if (reference && empty && content === mathPresets.mathBlank.dsl && !where) {
        const initial: Sheet = { type: 'mathDiagram', x: 0, y: 0, width: page.width, dsl: tracingSheet(content, page) }
        open({ initial, reference })
        return
      }
      const at = where ?? { x: page.width / 2, y: page.height / 2 }
      const unit = Math.min(page.width / 660, page.height / 353)
      open({ at, initial: mathMark(content, at.x, at.y, unit) })
    },
    edit: (initial, path, target, panel) => open({
      initial, path, target, panel,
      reference: initial.x === 0 && initial.y === 0 && initial.width === page.width ? reference : undefined,
    }),
  }

  return { session, open, actions, layer }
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
  assistant: (hasSheet: boolean) => void
}) {
  const { session, open, actions } = dialog
  return (
    <Context.Provider value={actions}>
      <PointViewProvider layer={dialog.layer}>{children}</PointViewProvider>
      {session && (
        <Suspense
          fallback={
            <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/40 text-white">
              {t('수학 작도 준비 중…')}
            </div>
          }
        >
          <PointViewProvider>
            <Studio
              session={session}
              page={page}
              assistant={(ids) => {
                dialog.actions.select(ids ?? [])
                assistant(ids !== undefined)
              }}
              close={() => open(undefined)}
              apply={(mark) => (session.path ? commit([[session.path, mark]]) : add(mark))}
            />
          </PointViewProvider>
        </Suspense>
      )}
    </Context.Provider>
  )
}
