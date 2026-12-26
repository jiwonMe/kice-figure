import { t } from '../../src/i18n/index'
import { createContext, lazy, Suspense, useContext, useState, type ReactNode } from 'react'
import type { BitmapPlateMark as Plate, DiagramPoint } from '../../src/types'
import type { Size } from '../../src/illustration/bitmap-edit'
import type { Frame } from '../workspace/useDocuments'
import type { CommitChanges, CommitResult } from '../canvas/useDropPreview'
import type { Path, RecordNode } from '../model'

const Studio = lazy(() => import('./IllustrationStudio'))
export type Start = {
  at?: DiagramPoint
  prompt?: string
  reference?: string
  selection?: Frame | null
  useSelection?: boolean
}
export type Session = Start & { initial?: Plate; selected?: number; path?: Path }
type Actions = {
  start: (options?: Start) => void
  edit: (m: RecordNode, base: Path, selected?: number) => void
}
const Context = createContext<Actions | null>(null)
export function useIllustrations() {
  const value = useContext(Context)
  if (!value) throw Error(t('삽화 편집기를 열 수 없습니다.'))
  return value
}
// Only literal, embedded images from the image importer are eligible. Don't
// silently flatten an image driven by a dataset, a transform or a scale.
export function asPlate(m: RecordNode): Plate | undefined {
  if (m.type === 'bitmapPlate') return m as Plate
  if (
    m.type !== 'image' ||
    m.from ||
    m.transform ||
    m.locked ||
    !m.encode?.update ||
    Object.keys(m.encode).length !== 1
  )
    return
  const u = m.encode.update
  if (
    Object.keys(u).some(
      (k) => !['url', 'x', 'y', 'width', 'height', 'opacity'].includes(k) || Object.keys(u[k] ?? {}).length !== 1,
    )
  )
    return
  if (!/^data:image\/(?:png|jpeg|webp);base64,/.test(u.url?.value)) return
  if (
    !['x', 'y', 'width', 'height'].every((k) => Number.isFinite(u[k]?.value)) ||
    u.width.value <= 0 ||
    u.height.value <= 0
  )
    return
  return {
    type: 'bitmapPlate',
    x: u.x.value,
    y: u.y.value,
    width: u.width.value,
    height: u.height.value,
    url: u.url.value,
    opacity: u.opacity?.value ?? 1,
    ...(m.name ? { name: m.name } : {}),
    notes: [],
  }
}
export function useIllustrationDialog(frame: Frame) {
  const [session, set] = useState<Session>()
  const actions: Actions = {
    start: (options) => set({ selection: frame.id ? frame : undefined, ...options }),
    edit: (m, path, selected) => {
      const initial = asPlate(m)
      if (initial) set({ initial, selected, path })
    },
  }
  return { session, actions, close: () => set(undefined) }
}
export function IllustrationProvider({
  dialog,
  add,
  commit,
  page,
  children,
}: {
  dialog: ReturnType<typeof useIllustrationDialog>
  add: (m: Plate) => CommitResult
  commit: CommitChanges
  page: Size
  children: ReactNode
}) {
  const { actions, session, close } = dialog
  return (
    <Context.Provider value={actions}>
      {children}
      {session && (
        <Suspense
          fallback={
            <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/40 text-white">
              {t('삽화 편집기 준비 중…')}
            </div>
          }
        >
          <Studio
            session={session}
            page={page}
            apply={(m) => (session.path ? commit([[session.path, m]]) : add(m))}
            close={close}
          />
        </Suspense>
      )}
    </Context.Provider>
  )
}
