import { t } from '../../../src/i18n/index'
import { useRef, type KeyboardEvent } from 'react'
import { Popover } from 'radix-ui'
import { ChevronDown, EyeOff, X } from 'lucide-react'
import { address, columnName } from '../../../src/workspace/sheet'
import './mask-cells.css'

type Props = {
  matrix: number[][]
  headers: string[]
  codes: Map<string, string>
  label: string
  set: (v: string, key?: string) => void
}

export function MaskCells({ matrix, codes, label, set, headers }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const history = useRef('')
  const cols = matrix[0].length
  function toggle(name: string) {
    const keys = new Set(codes.keys())
    if (keys.has(name)) keys.delete(name)
    else keys.add(name)
    set([...keys].join(', '), history.current)
  }
  function move(e: KeyboardEvent, r: number, c: number) {
    e.stopPropagation()
    switch (e.key) {
      case 'ArrowLeft':
        c--
        break
      case 'ArrowRight':
        c++
        break
      case 'ArrowUp':
        r--
        break
      case 'ArrowDown':
        r++
        break
      case 'Home':
        c = 0
        break
      case 'End':
        c = cols - 1
        break
      default:
        return
    }
    e.preventDefault()
    if (r < 0 || c < 0 || c >= cols || r >= matrix.length) return
    root.current
      ?.querySelector<HTMLButtonElement>('[data-cell="' + address(r, c) + '"]')
      ?.focus({ preventScroll: true })
    root.current?.querySelector<HTMLButtonElement>(':focus')?.scrollIntoView({ block: 'nearest' })
  }
  const full = codes.size >= 14
  return (
    <Popover.Root
      onOpenChange={(open) => {
        if (open) history.current = 'cells:' + performance.now()
      }}
    >
      <Popover.Trigger aria-label={label} className="cell-mask-picker">
        <EyeOff aria-hidden />
        <span>{label}</span>
        <strong>{codes.size ? t('{0}개', codes.size) : t('없음')}</strong>
        <ChevronDown aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={t('표의 빈칸 고르기')}
          className="cell-mask-popover"
          side="left"
          align="center"
          sideOffset={10}
          collisionPadding={10}
          ref={root}
        >
          <header>
            <b>{label}</b>
            <Popover.Close aria-label={t('빈칸 선택 닫기')}>
              <X />
            </Popover.Close>
          </header>
          <p>{t('숫자를 누른 순서대로 표에 ㉠, ㉡을 표시합니다. 한 번 더 누르면 원래 값이 보입니다.')}</p>
          <div
            className="cell-mask-grid"
            role="group"
            aria-label={t('원자료')}
            style={{ gridTemplateColumns: '22px repeat(' + cols + ', minmax(44px, 1fr))' }}
          >
            <i />
            {matrix[0].map((_, c) => (
              <i key={c} data-ui-hint={columnName(c) + ' · ' + headers[c]}>
                <span>{headers[c]}</span>
                <small>{t('{0}열', columnName(c))}</small>
              </i>
            ))}
            {matrix.map((row, r) => (
              <div key={r}>
                <i>{r + 1}</i>
                {row.map((value, c) => {
                  const name = address(r, c),
                    mask = codes.get(name)
                  return (
                    <button
                      type="button"
                      key={name}
                      data-cell={name}
                      aria-pressed={!!mask}
                      aria-label={name + ' · ' + value + (mask ? ' · ' + mask : '')}
                      disabled={!mask && full}
                      data-ui-hint={name + ' · ' + value + (mask ? t(' · 값 표시') : t(' · 표에서 가리기'))}
                      onKeyDown={(e) => move(e, r, c)}
                      onClick={() => toggle(name)}
                    >
                      <span>{value}</span>
                      {mask && <b>{mask}</b>}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          <footer>
            <button type="button" disabled={!codes.size} onClick={() => set('', history.current)}>
              {t('모두 표시')}
            </button>
            <span role="status">{full ? t('최대 14칸') : t('{0}칸 가림', codes.size)}</span>
            <Popover.Close>{t('완료')}</Popover.Close>
          </footer>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
