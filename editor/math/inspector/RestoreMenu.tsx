import { t } from '../../../src/i18n/index'
import { useMemo } from 'react'
import { RotateCcw } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { restoreOptions, type RestoreOption } from '../../../src/math/restore'
import { readSource } from '../../../src/math/source'
import type { MathDraft } from '../useMathDraft'
import './restore.css'

type Props = {
  draft: MathDraft
  disabled: boolean
  open: boolean
  show: (open: boolean) => void
}

export function RestoreMenu({ draft: d, disabled, open, show }: Props) {
  const initial = useMemo(() => readSource(d.baseline), [d.baseline])
  const options = useMemo(
    () => (d.mark.dsl === d.baseline ? [] : restoreOptions(d.source, initial, d.selected)),
    [d.mark.dsl, d.baseline, d.source, initial, d.selected],
  )
  const selection = options.filter((o) => o.selection)
  const board = options.filter((o) => !o.selection)
  const item = ({ name, detail, apply }: RestoreOption) => (
    <DropdownMenuItem
      key={name}
      aria-label={t('{0} 복원', name)}
      aria-description={detail}
      onSelect={() => {
        show(false)
        void d.edit(() => ({ dsl: apply(), ids: d.selected }))
      }}
    >
      {name}
      <small>{detail}</small>
    </DropdownMenuItem>
  )
  return (
    <DropdownMenu open={open && !disabled} onOpenChange={show}>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-label={t('설정 복원')}
        data-changed={options.length > 0 || undefined}
        data-ui-hint={t('처음 값으로 복원할 설정 선택 · 제목 우클릭')}
      >
        <RotateCcw />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="ms-restore-menu"
        aria-label={t('설정 복원 범위')}
        aria-labelledby={undefined}
        onKeyDown={(event) => event.stopPropagation()}
        collisionPadding={10}
      >
        {selection.length > 0 && (
          <>
            <DropdownMenuLabel>{t('선택한 요소')}</DropdownMenuLabel>
            {selection.map(item)}
          </>
        )}
        {selection.length > 0 && board.length > 0 && <DropdownMenuSeparator />}
        {board.length > 0 && (
          <>
            <DropdownMenuLabel>{t('작도판')}</DropdownMenuLabel>
            {board.map(item)}
          </>
        )}
        {options.length ? (
          <p>
            {t('작도판이나 예제를 열었을 때의 값으로')}
            <br />
            {t('선택한 항목만 되돌립니다.')}
          </p>
        ) : (
          <p>
            {t('복원할 설정이 없습니다.')}
            <br />
            {d.selected.length
              ? t('처음부터 있던 요소의 위치와 서식을 바꿔 보세요.')
              : t('수정한 요소를 고르면 위치와 서식도 복원할 수 있습니다.')}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
