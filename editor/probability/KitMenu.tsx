import { t } from '../../src/i18n/index'
import {
  ArrowLeftRight,
  ArrowDown01,
  Eraser,
  FlipHorizontal2,
  PaintBucket,
  RotateCcw,
  RotateCw,
  Scaling,
  AlignHorizontalSpaceAround,
} from 'lucide-react'
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '../components/ui/dropdown-menu'
import { applyKitAction, kitActions, kitEdits, colorItems } from '../../src/probability/operations'
import type { Kit } from '../../src/probability/types'
import { shades } from '../../src/probability/tokens'
import { shadeNames } from './options'
const icons = {
  turn: RotateCw,
  flip: FlipHorizontal2,
  swap: ArrowLeftRight,
  reset: RotateCcw,
  number: ArrowDown01,
  clear: Eraser,
  fit: Scaling,
  straighten: AlignHorizontalSpaceAround,
  reverse: ArrowLeftRight,
}
export function KitMenu({ m, ids, change }: { m: Kit; ids: number[]; change: (m: Kit) => void }) {
  return (
    <>
      {kitActions(m, ids).map((a) => {
        const Icon = icons[a]
        return (
          <DropdownMenuItem key={a} onSelect={() => change(applyKitAction(m, ids, a))}>
            <Icon />
            {t(kitEdits[a])}
          </DropdownMenuItem>
        )
      })}
      {ids.length > 0 && ['card', 'ball', 'tile', 'seat', 'chair'].includes(m.kind) && (
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <PaintBucket />
            {t('선택한 항목 채우기')}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="selection-menu">
            {Object.entries(shadeNames).map(([k, label]) => (
              <DropdownMenuItem key={k} onSelect={() => change(colorItems(m, ids, k as keyof typeof shades))}>
                <i className="kit-spot" style={{ background: shades[k as keyof typeof shades] }} />
                {label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem onSelect={() => change(colorItems(m, ids))}>
              <RotateCcw />
              {t('자동 채우기')}
            </DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      )}
    </>
  )
}
