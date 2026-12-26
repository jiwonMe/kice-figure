import { t } from '../../src/i18n/index'
import { Slider } from '@/components/ui/slider'
import { useMemo, useState } from 'react'
import { Check, ChevronDown, PaintBucket, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { coordinates } from '../../src/math/coordinates'
import type { Edit } from '../../src/math/edit'
import { editFills, fillTone, type ShadeChange } from '../../src/math/fill-controls'
import { readSource, type Source } from '../../src/math/source'
import type { MathDiagramMark } from '../../src/math/types'
import { numericExpression } from '../../src/workspace/numeric-expression'
import type { Output } from './math-runtime'
import { useMotionPosition } from './motion-position'
import { PointPanelHeader } from './PointPanelHeader'
import { ControlField } from './ControlField'
import { useMathProposal } from './useMathProposal'
import './fill-controls.css'

type Props = {
  live?: Output
  source: Source
  output: Output
  mark: MathDiagramMark
  ids: string[]
  z: number
  open: boolean
  expand: (value: boolean) => void
  preview: (value?: Output) => void
  apply: (edit: Edit) => void
}

export function FillPicker(props: Props) {
  const { source, output, ids, z, open, expand } = props
  const first = ids[0]
  const here = output.inspection.seeds![first]
  const { bar, placement } = useMotionPosition(here, source, output, z, 122)
  const live = useMemo(() => props.live && readSource(props.live.dsl), [props.live])
  const tone = fillTone(live?.byId.get(first) ?? source.byId.get(first)!)
  if (!placement) return null
  const label =
    ids.length > 1
      ? t('음영 {0}개', ids.length)
      : tone.hatch
        ? t('빗금')
        : tone.percent == null
          ? t('음영')
          : t('음영 {0}%', tone.percent)
  return (
    <div
      ref={bar}
      className="mc-motion-bar mc-fill-bar"
      style={{ left: placement.left, top: placement.top, width: 122 }}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <Popover.Root open={open} onOpenChange={expand}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="mc-motion"
            aria-label={t('음영 설정')}
            data-slot="fill-motion"
            data-ui-hint="" aria-description={t('음영 위치와 불투명도')}
          >
            <PaintBucket />
            <span>{label}</span>
            <ChevronDown />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="mc-position-panel mc-fill-panel"
            aria-label={t('음영 조절')}
            side={placement.side}
            align={placement.align}
            sideOffset={placement.offset}
            collisionPadding={10}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerMove={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => {
              e.preventDefault()
              expand(false)
            }}
          >
            <FillForm key={ids.join('/')} {...props} />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}

function FillForm({ ids, source, output, mark, preview, apply, expand }: Props) {
  const [draft, update] = useState<ShadeChange>({})
  const ins = output.inspection
  const first = source.byId.get(ids[0])!
  const tone = fillTone(first)
  const multiple = ids.length > 1
  const original = useMemo(
    () => coordinates(ins.frame!, output.scene).world(ins.seeds![first.id]),
    [ins, output.scene, first],
  )
  const mixedTone = ids.some((id) => fillTone(source.byId.get(id)!).hatch !== tone.hatch)
  const mixedOpacity = ids.some((id) => fillTone(source.byId.get(id)!).percent !== tone.percent)
  const pattern = draft.hatch ?? (mixedTone ? undefined : tone.hatch)
  const opacity = numericExpression(draft.percent ?? '') ?? tone.percent ?? 16
  const linked = ids.some((id) => {
    const f = source.byId.get(id)!.fields
    return !Number.isFinite(+f.seedX + +f.seedY)
  })
  const { edit, problem } = useMemo(() => {
    try {
      return { edit: editFills(mark.dsl, ids, original, draft) }
    } catch (e) {
      return { problem: (e as Error).message }
    }
  }, [mark.dsl, ids, original, draft])
  const { same, next, pending, error } = useMathProposal(
    mark,
    edit,
    preview,
    t('닫힌 영역 안에 기준점을 놓아 주세요.'),
  )
  function close() {
    expand(false)
  }
  function change(field: keyof ShadeChange, value?: string) {
    update((d) => ({ ...d, [field]: value }))
  }
  return (
    <form
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault()
        if (!next || same || error) return
        close()
        apply(next)
      }}
    >
      <PointPanelHeader>
        <strong>{multiple ? t('음영 {0}개', ids.length) : t('음영')}</strong>
        <small>{linked ? t('수식 연동') : first.id}</small>
        <button type="button" data-ui-hint="" aria-description={t('닫기 (Esc)')} aria-label={t('음영 설정 닫기')} onClick={close}>
          <X />
        </button>
      </PointPanelHeader>
      <div className="mc-entry-mode" role="group" aria-label={t('채움 방식')}>
        {[false, true].map((hatch) => (
          <button
            key={String(hatch)}
            type="button"
            aria-pressed={pattern === hatch}
            onClick={() => {
              if (pattern === hatch) return
              update((d) => ({
                ...d,
                hatch,
                percent: hatch ? '100' : String(!tone.hatch ? (tone.percent ?? 16) : 16),
              }))
            }}
          >
            <i data-hatch={hatch} />
            {hatch ? t('빗금') : t('회색')}
          </button>
        ))}
      </div>
      <div className="mc-fill-percent">
        <Slider
          min={0}
          max={100}
          step={0.1}
          value={opacity}
          aria-label={t('음영 불투명도')}
          onValueChange={(v) => change('percent', String(v))}
        />
        <label>
          <input
            type="text"
            aria-label={t('불투명도 수치')}
            value={draft.percent ?? (mixedOpacity ? '' : String(tone.percent ?? ''))}
            placeholder={mixedOpacity ? t('혼합') : t('자동')}
            onFocus={(e) => e.currentTarget.select()}
            maxLength={128}
            onChange={(e) => change('percent', e.target.value)}
          />
          %
        </label>
      </div>
      <div className="mc-position-pair">
        {(['x', 'y'] as const).map((key) => (
          <ControlField
            key={key}
            field={{
              input: { owner: first.id, field: key, value: original[key] },
              name: key.toUpperCase(),
              value: original[key],
              step: 0.01,
            }}
            raw={draft[key]}
            change={(v) => change(key, v)}
          />
        ))}
      </div>
      <div className="mc-position-info" role="status" data-alert={!!(problem || error) || undefined}>
        {problem ??
          error ??
          (pending
            ? t('영역 확인 중…')
            : multiple
              ? t('첫 기준점에 맞춰 같은 거리만큼 옮깁니다.')
              : linked
                ? t('수식을 유지하고 이동량만 더합니다.')
                : t('채울 영역 안의 기준점입니다.'))}
      </div>
      <footer>
        <button type="button" onClick={close}>
          {t('취소')}
        </button>
        <button type="submit" className="mc-position-apply" disabled={same || !next || !!error}>
          <Check />
          {t('적용')}
        </button>
      </footer>
    </form>
  )
}
