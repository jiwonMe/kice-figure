import { locales, matchLocale, setLocale, t, type Locale } from '../../src/i18n/index'

const storageKey = 'figure-studio:locale'
const known = (value: string | null): value is Locale => locales.includes(value as Locale)

export function preferredLocale(): Locale {
  const query = new URLSearchParams(location.search).get('lang')
  if (known(query)) return query
  try {
    const saved = localStorage.getItem(storageKey)
    if (known(saved)) return saved
  } catch {
    // Storage may be blocked; the browser language still applies.
  }
  return matchLocale(navigator.language)
}

/** Must finish before any editor module is evaluated: many labels are module constants. */
export async function startLocale() {
  const next = preferredLocale()
  if (next !== 'ko') setLocale(next, (await import('./dictionary')).dictionary)
  document.documentElement.lang = next
  window.figureStudio?.locale?.(next)
  if (next !== 'ko') translateStaticPage()
}

// The HTML shell is Korean so that it reads correctly before any script runs.
function translateStaticPage() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const text = node.textContent!.trim()
    if (text) node.textContent = node.textContent!.replace(text, t(text))
  }
  for (const element of document.querySelectorAll('#startup [aria-label]'))
    element.setAttribute('aria-label', t(element.getAttribute('aria-label')!))
  document.title = t(document.title)
  const description = document.querySelector<HTMLMetaElement>('meta[name=description]')
  if (description) description.content = t(description.content)
}

export function changeLocale(next: Locale) {
  localStorage.setItem(storageKey, next)
  const url = new URL(location.href)
  url.searchParams.delete('lang')
  history.replaceState(history.state, '', url)
  location.reload()
}
