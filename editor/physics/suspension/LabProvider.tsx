import { t } from '../../../src/i18n/index'
import { createContext, lazy, Suspense, useContext, useMemo, useState, type ReactNode } from 'react'
import { initialRoad, type RoadDraft } from '../../../src/integrated/road'
import type { FigureMark } from '../../../src/types'
import type { LinkedGroup } from '../../../src/authoring/custom/object'
import { initialLab, type LabState, type ExperimentId } from '../../../src/integrated/catalog'
import { laboratoryObject, laboratoryState, roadObject, updateLaboratory, updateRoad } from '../../../src/integrated/linked'
import type { CommitChanges, CommitResult } from '../../canvas/useDropPreview'
import type { Path } from '../../model'
import { pendingLabs } from '../../lab/drafts'
import { restoreLabs, saveLabs, type LabStore, type SavedLabs } from '../../lab/autosave'

const Studio = lazy(() => import('./SuspensionStudio'))
const ScienceStudio = lazy(() => import('../../integrated/ScienceStudio'))
export type LabSession = { initial: RoadDraft; drafts?: LabStore; path?: Path; group?: LinkedGroup }
export type ScienceSession = { initial: LabState; drafts?: LabStore; existing?: {mark: LinkedGroup; path: Path} }
type Actions = {
  open: boolean
  start: () => void
  edit: (initial: RoadDraft, path: Path, group?: LinkedGroup) => void
  pending: ReturnType<typeof pendingLabs>['summaries']
  science: (id?: ExperimentId) => void
  editScience: (mark: LinkedGroup, path: Path, position?: number) => void
}
const Context = createContext<Actions | null>(null)

export function useLab() {
  const actions = useContext(Context)
  if (!actions) throw Error(t('실험실을 열 수 없습니다.'))
  return actions
}

export function useLabDialog(page: { width: number; height: number }, saved: SavedLabs | undefined, changed: () => void) {
  const [session, set] = useState<LabSession>()
  const [science, show] = useState<ScienceSession>()
  const [drafts] = useState<LabStore>(() => ({...restoreLabs(saved), changed}))
  const { experiments, road } = drafts
  const { summaries, last } = useMemo(() => pendingLabs({ experiments, road }), [experiments, road])
  const actions: Actions = {
    pending: summaries,
    open: !!session || !!science,
    start: () => set({ initial: initialRoad(), drafts }),
    edit: (initial, path, group) => set({ initial, path, group }),
    science: id => show({initial: initialLab(id ?? last ?? 'induction'), drafts}),
    editScience: (mark, path, position) => {
      const initial = laboratoryState(mark)
      show({initial: position === undefined ? initial : {...initial, position}, existing: {mark, path}})
    },
  }
  function close(inserted = false) {
    if (drafts.capture) {
      Object.assign(drafts, drafts.capture(inserted))
      drafts.capture = undefined
      changed()
    }
    set(undefined)
    show(undefined)
  }
  return { session, science, page, actions, close, snapshot: () => saveLabs(drafts) }
}

export function LabProvider({ dialog, add, commit, children }: {
  dialog: ReturnType<typeof useLabDialog>
  add: (m: FigureMark) => CommitResult
  commit: CommitChanges
  children: ReactNode
}) {
  const { actions, session, science, page, close } = dialog
  return (
    <Context.Provider value={actions}>
      {children}
      {(session || science) && (
        <Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/40">{t('실험실 준비 중…')}</div>}>
          {session && <Studio session={session} apply={m => {
            if (!session.path) return add(roadObject(m, undefined, page))
            return commit([[session.path, session.group ? updateRoad(session.group, m) : m]])
          }} close={close} />}
          {science && <ScienceStudio session={science} close={close} apply={state => {
            const old = science.existing
            return old ? commit([[old.path, updateLaboratory(old.mark, state)]]) : add(laboratoryObject(state, undefined, page))
          }} />}
        </Suspense>
      )}
    </Context.Provider>
  )
}
