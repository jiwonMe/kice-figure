import { t } from '../../src/i18n/index'
import type { Sheet } from '../../src/workspace/sheet'

// Sheets are built in src, which stays Korean, so headers are translated for display.
function header(name: string) {
  const numbered = /^(\d+)(열 \(°\)|칸)$/.exec(name)
  if (!numbered) return t(name)
  return numbered[2] === '칸' ? t('{0}칸', numbered[1]) : t('{0}열 (°)', numbered[1])
}

export const localizedSheet = (sheet: Sheet): Sheet => ({ ...sheet, headers: sheet.headers.map(header) })
