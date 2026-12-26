import { t } from '../../src/i18n/index'
import { divisionKeys, divisionZones, type Zone, type DivisionPack } from '../../src/maps/division-index'
const zones = new Map<Zone, DivisionPack>()
const pending = new Map<Zone, Promise<void>>()
const chunks = {
  'north-america': () => import('../../src/maps/data/divisions/north-america.json'),
  'south-america': () => import('../../src/maps/data/divisions/south-america.json'),
  europe: () => import('../../src/maps/data/divisions/europe.json'),
  africa: () => import('../../src/maps/data/divisions/africa.json'),
  asia: () => import('../../src/maps/data/divisions/asia.json'),
  oceania: () => import('../../src/maps/data/divisions/oceania.json'),
  themes: () => import('../../src/maps/data/divisions/themes.json'),
  islands: () => import('../../src/maps/data/divisions/islands.json'),
}
export const divisionData = (country: string) => zones.get(divisionZones(country))?.[country]

export function divisionReady(key: string) {
  return divisionKeys(key).every((country) => !!divisionData(country))
}

export async function loadDivisions(key: string) {
  const zones = new Set(divisionKeys(key).map(divisionZones))
  await Promise.all([...zones].map(loadZone))
}
async function loadZone(zone: Zone) {
  if (zones.has(zone)) return
  let promise = pending.get(zone)
  if (!promise) {
    promise = chunks[zone]()
      .then((data) => {
        zones.set(zone, data.default as unknown as DivisionPack)
      })
      .catch(() => {
        throw Error(t('주·도 경계를 불러오지 못했습니다. 연결을 확인하고 다시 시도하세요.'))
      })
      .finally(() => pending.delete(zone))
    pending.set(zone, promise)
  }
  return promise
}
