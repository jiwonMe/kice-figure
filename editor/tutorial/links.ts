export function clock(t: number) {
  const two = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return two(t / 60) + ':' + two(t % 60)
}
export const filmLink = (part: number, seconds = 0) =>
  '/tutorial?part=' + part + (seconds ? '&t=' + seconds : '')
export const galleryLink = (part?: number) =>
  '/tutorial/practice' + (part ? '?part=' + part : '')
export const boardLink = (id: string, step = 1) =>
  '/tutorial/practice?board=' + encodeURIComponent(id) + '&step=' + step
