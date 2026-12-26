import { t } from '../../src/i18n/index'
import type { FigureGroupMark } from '../../src/types'
import { composeKorea } from '../../src/maps/map-compose'
import { createContext, lazy, Suspense, useContext, useState, type ReactNode } from 'react'
import type { MapMark } from './map-preview'
import type { Path, Update } from '../model'

const Studio = lazy(() => import('./MapStudio'))
export type MapFocus = { pins?: number[]; route?: number }
type Session = {
  initial: MapMark
  apply: (map: MapMark | FigureGroupMark) => void
  creating?: boolean
  initialTool?: 'track' | 'zone' | 'paint'
  initialFocus?: MapFocus
}
type MapActions = {
  edit: (
    map: MapMark,
    path: Path,
    update: Update,
    initialTool?: 'track' | 'zone' | 'paint',
    initialFocus?: MapFocus,
  ) => void
  legend: (map: MapMark) => void
  start: (kind: MapMark['type'], initialTool?: 'track' | 'zone' | 'paint') => void
}
const MapContext = createContext<MapActions | undefined>(undefined)
export const useMaps = () => useContext(MapContext)!
export function MapProvider({
  children,
  create,
  add,
  legend,
  page,
}: {
  children: ReactNode
  create: (kind: MapMark['type']) => MapMark | undefined
  page: { width: number; height: number }
  add: (map: MapMark | FigureGroupMark) => void
  legend: MapActions['legend']
}) {
  const [session, set] = useState<Session>()
  return (
    <MapContext.Provider
      value={{
        legend,
        edit: (initial, path, update, initialTool, initialFocus) =>
          set({ initial, initialTool, initialFocus, apply: (map) => update([[path, map]]) }),
        start: (kind, initialTool) => {
          const initial = create(kind)
          if (initial)
            set({
              initialTool,
              initial:
                initial.type === 'koreaMap'
                  ? composeKorea(
                      initialTool === 'track'
                        ? {
                            ...initial,
                            name: '교통 노선도',
                            level: 'city',
                            strokeWidth: 0.4,
                            stroke: '#606060',
                            detail: 0.21,
                            islandMinKm2: 3.5,
                            provinceLines: { stroke: '#222222', strokeWidth: 0.81, dash: [3, 1, 0.8, 1] },
                          }
                        : initial,
                    )
                  : initialTool === 'zone'
                    ? { ...initial, name: '자유 영역 지도', borders: false, waterFill: '#f1f1f1' }
                    : initial,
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
              {t('지도를 준비하고 있어요…')}
            </div>
          }
        >
          <Studio {...session} page={page} close={() => set(undefined)} />
        </Suspense>
      )}
    </MapContext.Provider>
  )
}
