import { t as tr } from '../../../src/i18n/index'
import { useState } from 'react'
import { ScissorsLineDashed, X, Plus, ChevronRight, RotateCcw, Eraser, Shuffle } from 'lucide-react'
import { tearAddresses, setTearAddresses } from '../../../src/charts/table/tear'
import { cellValue, clearCells } from '../../../src/charts/table-compose'
import { NumberInput } from '../../components/ui/number-input'
import type { TableSession } from './useTableSession'
import './tear.css'

export function TearControls({ s }: { s: TableSession }) {
  const { m, mask } = s,
    t = m.tear
  const [open, toggle] = useState<boolean>()
  const visible = open ?? !!t
  const keys = t ? tearAddresses(t) : []
  const covered = mask
    ? s.grid.cells.filter(
        (q) =>
          mask.covered(q.row, q.col, q.colSpan) &&
          (typeof q.cell === 'object' && 'diagonal' in q.cell
            ? String(q.cell.diagonal.top) !== '' || String(q.cell.diagonal.bottom) !== ''
            : cellValue(q.cell) !== ''),
      )
    : []
  const side = t?.side ?? 'right'
  const move = (direction: 'left' | 'right') => {
    if (t) s.setTear({ ...t, side: direction })
    else s.cut(direction)
  }
  return (
    <div className="tear-controls" data-open={visible}>
      <div className="tear-title">
        <button type="button" aria-expanded={visible} onClick={() => toggle(!visible)}>
          <ChevronRight />
          <ScissorsLineDashed />
          {tr('모서리 가리기')}{t && <span>{t.start}</span>}
        </button>
        {t && (
          <button
            data-ui-hint=""
            aria-label={tr('가림 해제')}
            aria-description={tr('표의 전체 모양으로 돌아갑니다')}
            onClick={() => s.setTear()}
          >
            <RotateCcw />
          </button>
        )}
      </div>
      {visible && (
        <>
          <div className="tear-sides">
            {(['left', 'right'] as const).map((v) => {
              const label = v === 'left' ? tr('왼쪽 아래') : tr('오른쪽 아래')
              return (
                <button
                  key={v}
                  aria-label={tr('{0} 가리기', label)}
                  data-ui-hint={tr('{0} 가리기', label)}
                  aria-pressed={!!t && v === side}
                  onClick={() => move(v)}
                >
                  <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
                    <g transform={v === 'left' ? 'translate(32 0) scale(-1 1)' : undefined}>
                      <path d="M3 3H29V14Q24 12 18 15Q14 15 14 21H3Z" />
                      <path d="M3 9H29M3 15H14M10 3V21M19 3V14M25 3V13" opacity=".56" />
                    </g>
                  </svg>
                  {label}
                </button>
              )
            })}
          </div>
          {!t ? (
            <p>{tr('가릴 첫 셀을 선택한 뒤 방향을 고르세요.')}</p>
          ) : (
            <>
              <div className="tear-steps">
                {keys.map((key) => (
                  <div key={key}>
                    <button data-ui-hint="" aria-label={tr('{0} 시작점 선택', key)} onClick={() => s.jump(key)}>
                      {key}
                    </button>
                    <button
                      data-ui-hint=""
                      aria-label={tr('{0} 가림 제거', key)}
                      onClick={() =>
                        s.setTear(
                          keys.length === 1
                            ? undefined
                            : setTearAddresses(
                                t,
                                keys.filter((q) => q !== key),
                              ),
                        )
                      }
                    >
                      <X />
                    </button>
                  </div>
                ))}
                <button
                  aria-label={tr('찢김 계단 추가')}
                  data-ui-hint=""
                  aria-description={tr('선택한 셀에서 계단 모양으로 더 가립니다')}
                  disabled={!s.active || keys.includes(s.tearAddress()) || keys.length >= 16}
                  onClick={() => s.cut(side, true)}
                >
                  <Plus />
                  {tr('계단')}
                </button>
              </div>
              <div className="tear-settings">
                <label>
                  {tr('굴곡')}
                  <NumberInput
                    name={tr('찢김 굴곡')}
                    min={0}
                    max={100}
                    value={Math.round((t.roughness ?? 0.53) * 100)}
                    commit={(n) => s.setTear({ ...t, roughness: n / 100 }, 'roughness')}
                  />
                </label>
                <label>
                  {tr('기울기')}
                  <NumberInput
                    name={tr('찢김 기울기')}
                    min={-100}
                    max={100}
                    value={Math.round((t.slope ?? 0) * 100)}
                    commit={(n) => s.setTear({ ...t, slope: n / 100 }, 'slope')}
                  />
                </label>
                <label>
                  {tr('그림자')}
                  <NumberInput
                    name={tr('찢김 그림자')}
                    min={0}
                    max={20}
                    step={0.5}
                    value={t.shadow ?? 0}
                    commit={(shadow) => s.setTear({ ...t, shadow }, 'shadow')}
                  />
                </label>
                <button
                  data-ui-hint=""
                  aria-label={tr('찢김 모양 바꾸기')}
                  onClick={() => s.setTear({ ...t, seed: ((t.seed ?? 47) + 301) % 1000000 })}
                >
                  <Shuffle />
                  {tr('다른 모양')}
                </button>
              </div>
              {covered.length ? (
                <div className="tear-reminder">
                  <p>{tr('가린 값 {0}개는 편집 파일에 남습니다.', covered.length)}</p>
                  <button
                    aria-label={tr('가린 값 비우기')}
                    data-ui-hint=""
                    aria-description={tr('원본에서 가린 셀의 내용만 지웁니다. 실행 취소할 수 있습니다.')}
                    onClick={() => s.change(() => clearCells(m, covered))}
                  >
                    <Eraser />
                    {tr('가린 값 비우기')}
                  </button>
                </div>
              ) : (
                <p>{tr('가위 손잡이를 끌면 시작 셀이 바뀝니다.')}</p>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
