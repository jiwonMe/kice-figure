import { locale, t } from '../../src/i18n/index'

/** Asset search words. Other languages also keep the Korean words and title. */
export function searchTerms(words: string, title: string, ...args: unknown[]) {
  if (locale() === 'ko') return t(words, ...args)
  const korean = words.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)]))
  return [t(words, ...args), korean, title].join(' ')
}
