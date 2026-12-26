import { t } from '../src/i18n/index'
// The loading screen lives outside the React root so it survives the first render.
const screen = document.getElementById('startup')!
const bar = screen.querySelector<HTMLElement>('[role="progressbar"]')!
const info = document.getElementById('startup-info')!

export function showStartup(message: string, completed: number, total: number) {
  const value = Math.floor((completed / total) * 100)
  info.textContent = message
  info.dataset.percent = value + '%'
  bar.setAttribute('aria-valuenow', String(value))
  bar.style.setProperty('--progress', value + '%')
}

export function finishStartup() {
  if (!screen.isConnected) return
  showStartup(t('준비 완료'), 1, 1)
  screen.style.pointerEvents = 'none'
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    screen.remove()
    return
  }
  screen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, delay: 100 }).finished.then(() => screen.remove())
}

export function failStartup(error: unknown) {
  console.error(error)
  screen.setAttribute('data-failed', '')
}
