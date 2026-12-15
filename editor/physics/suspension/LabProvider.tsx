import { createContext, lazy, Suspense, useContext, useState, type ReactNode } from 'react'
import { initialRoad, type RoadDraft } from '../../../src/integrated/road'
import type { FigureMark } from '../../../src/types'
import type { LinkedGroup } from '../../../src/authoring/custom/object'
import { assetFor, initialLab, type LabAsset, type LabState, type ExperimentId } from '../../../src/integrated/catalog'
import { laboratoryObject, laboratoryState, roadObject, updateLaboratory, updateRoad } from '../../../src/integrated/linked'
import type { CommitChanges, CommitResult } from '../../canvas/useDropPreview'
import type { Path } from '../../model'
import type { LabDrafts } from '../../lab/drafts'

const Studio = lazy(() => import('./SuspensionStudio'))
const ScienceStudio = lazy(() => import('../../integrated/ScienceStudio'))
export type LabSession = { initial: RoadDraft; drafts?: LabDrafts; path?: Path; group?: LinkedGroup }
export type ScienceSession = { initial: LabState; drafts?: LabDrafts; existing?: {mark: LinkedGroup; path: Path} }
type Actions = {
  open: boolean
  start: () => void
  edit: (initial: RoadDraft, path: Path, group?: LinkedGroup) => void
  pending: (LabAsset | 'suspensionLab')[]
  science: (id?: ExperimentId) => void
  editScience: (mark: LinkedGroup, path: Path, position?: number) => void
}
const Context = createContext<Actions | null>(null)

export function useLab() {
  const actions = useContext(Context)
  if (!actions) throw Error('실험실을 열 수 없습니다.')
  return actions
}

export function useLabDialog(page: { width: number; height: number }) {
  const [session, set] = useState<LabSession>()
  const [science, show] = useState<ScienceSession>()
  const [drafts] = useState<LabDrafts>(() => ({ experiments: new Map() }))
  const unfinished = Array.from(drafts.experiments.keys()).reverse()
  const pending: Actions['pending'] = unfinished.map(assetFor)
  if (drafts.road) pending.push('suspensionLab')
  const actions: Actions = {
    pending,
    open: !!session || !!science,
    start: () => set({ initial: initialRoad(), drafts }),
    edit: (initial, path, group) => set({ initial, path, group }),
    science: id => show({initial: initialLab(id ?? unfinished[0] ?? 'induction'), drafts}),
    editScience: (mark, path, position) => {
      const initial = laboratoryState(mark)
      show({initial: position === undefined ? initial : {...initial, position}, existing: {mark, path}})
    },
  }
  return { session, science, page, actions, close: () => { set(undefined); show(undefined) } }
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
        <Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/40">실험실 준비 중…</div>}>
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
