import { worldPaths, type CountryPath, type WorldMapMark } from '../../src/maps/world-map'
import { vectorSheet, type Sheet } from './vector-camera'

export type Request = { map: WorldMapMark; redraw: boolean }
export type Projection = { paths: CountryPath[]; sheet?: Sheet }

self.onmessage = ({ data: { map, redraw } }: MessageEvent<Request>) => {
  const result: Projection = { paths: worldPaths(map), sheet: redraw ? vectorSheet(map) : undefined }
  self.postMessage(result)
}
