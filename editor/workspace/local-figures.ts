import { t } from '../../src/i18n/index'
export const unique = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (a) => a.toString(36)).join('-')
const connect = (name: string) =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      db.createObjectStore('recents', { keyPath: 'id' })
      db.createObjectStore('figures')
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error(t('다른 탭에서 저장소를 사용 중입니다.')))
    request.onsuccess = () => resolve(request.result)
  })

// A light metadata index and the figure contents change in one transaction.
export function localFigures(name: string) {
  return async function transaction<T>(
    write: boolean,
    run: (index: IDBObjectStore, figures: IDBObjectStore, done: (value: T) => void) => void,
  ) {
    const db = await connect(name)
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(['recents', 'figures'], write ? 'readwrite' : 'readonly')
        let result: T
        tx.onabort = () => reject(tx.error ?? new Error(t('저장소에 접근할 수 없습니다.')))
        tx.oncomplete = () => resolve(result)
        try {
          run(tx.objectStore('recents'), tx.objectStore('figures'), (value) => (result = value))
        } catch (error) {
          tx.abort()
          reject(error)
        }
      })
    } finally {
      db.close()
    }
  }
}
