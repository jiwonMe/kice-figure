import { composeKorea } from '../../src/maps/map-compose'
import { createContext, lazy, Suspense, useContext, useState, type ReactNode } from 'react'
import type { MapMark } from './map-preview'
import type { Path, Update } from '../model'

const Studio = lazy(() => import('./MapStudio'))
type Session = { initial: MapMark; apply: (map: MapMark) => void; creating?: boolean }
type MapActions = {
  edit: (map: MapMark, path: Path, update: Update) => void
  legend: (map: MapMark) => void
  start: (kind: MapMark['type']) => void
}
const MapContext = createContext<MapActions | undefined>(undefined)
export const useMaps = () => useContext(MapContext)!
export function MapProvider({
  children,
  create,
  add,
  legend,
}: {
  children: ReactNode
  create: (kind: MapMark['type']) => MapMark | undefined
  add: (map: MapMark) => void
  legend: MapActions['legend']
}) {
  const [session, set] = useState<Session>()
  return (
    <MapContext.Provider
      value={{
        legend,
        edit: (initial, path, update) => set({ initial, apply: (map) => update([[path, map]]) }),
        start: (kind) => {
          const initial = create(kind)
          if (initial)
            set({
              initial: initial.type === 'koreaMap' ? composeKorea(initial) : initial,
              apply: add,
              creating: true,
            })
        },
      }}
    >
      {children}
      {session && (
        <Suspense
          fallback={
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-black/50 text-sm text-white"
              role="status"
            >
              지도를 준비하고 있어요…
            </div>
          }
        >
          <Studio {...session} close={() => set(undefined)} />
        </Suspense>
      )}
    </MapContext.Provider>
  )
}
