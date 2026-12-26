import { t } from '../../../src/i18n/index'
import { useState, type RefObject } from 'react'
import { ChevronDown, Variable } from 'lucide-react'
import { insertVariable } from '../../../src/math/formula-input'
import type { Constant } from '../../../src/math/motion/constants'
import { SearchSelect } from '../../components/ui/search-select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { ConstantExpression } from '../ConstantExpression'
import { focusVariable } from './focusField'
import type { FunctionDraft } from './useFunctionDraft'

type Props = { input: RefObject<HTMLTextAreaElement | null>; model: FunctionDraft; busy: boolean }
export function VariableTools({ input, model: m, busy }: Props) {
  const [open, show] = useState(false)
  if (!m.variables.length && !m.constants.length) return null
  async function connect(item: Constant) {
    show(false)
    const ready = await m.connect(item)
    if (ready)
      requestAnimationFrame(() => {
        if (input.current) focusVariable(input.current, item.variable)
      })
  }
  function insert(name: string) {
    const el = input.current
    if (!el || !name) return
    const { expr, cursor } = insertVariable(el.value, name, el.selectionStart, el.selectionEnd)
    m.update({ expr })
    requestAnimationFrame(() => {
      if (!el.isConnected) return
      el.focus({ preventScroll: true })
      el.setSelectionRange(cursor, cursor)
    })
  }
  return (
    <div className="ms-variable-tools">
      {m.constants.length > 0 && (
        <DropdownMenu open={open} onOpenChange={show}>
          <DropdownMenuTrigger
            type="button"
            disabled={busy}
            aria-label={t('상수를 변수로 만들기')}
            data-ui-hint={t('함수 모양을 유지하면서 선택한 숫자를 변수로 연결')}
          >
            <Variable />
            {t('상수 연결')}
            <ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="selection-menu mc-motion-menu ms-constant-menu"
            align="start"
            collisionPadding={10}
            onKeyDown={(e) => e.stopPropagation()}
            aria-label={t('변수로 바꿀 숫자')}
            aria-labelledby={undefined}
          >
            <DropdownMenuLabel>{t('변수로 바꿀 숫자')}</DropdownMenuLabel>
            <div className="mc-constant-hint">{t('선택한 숫자를 ‘문제의 변수’에서 조절할 수 있습니다.')}</div>
            {m.constants.map((item, i) => (
              <DropdownMenuItem
                key={item.variable}
                className="mc-constant"
                aria-label={t('{0}번째 상수 {1} 연결', i + 1, item.text)}
                aria-description={item.expr}
                onSelect={() => void connect(item)}
              >
                <Variable aria-hidden />
                <span>{[item.curve, ...(item.sections ?? [])].join(' · ')}</span>
                <ConstantExpression item={item} />
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {m.variables.length > 0 && (
        <SearchSelect
          value=""
          aria-label={t('기존 변수 넣기')}
          onValueChange={insert}
          disabled={busy}
          title={t('함수식의 커서 위치나 선택한 부분에 기존 변수 넣기')}
        >
          <option value="" disabled>
            {t('변수 넣기')}
          </option>
          {m.variables.map(([name, item]) => (
            <option key={name} value={name} title={name + ' = ' + item.value}>
              {item.title + ' · ' + item.value}
            </option>
          ))}
        </SearchSelect>
      )}
    </div>
  )
}
