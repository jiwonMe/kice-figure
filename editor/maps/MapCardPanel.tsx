import { t } from '../../src/i18n/index'
import { CardLayoutTools } from './CardLayoutTools'
import { SearchSelect } from '@/components/ui/search-select'
import { AlignHorizontalSpaceAround, MessageSquareText, Unlink } from 'lucide-react'
import { placeCardBadge } from '../../src/diagrams/card-layout'
import type { CardStyle } from '../../src/diagrams/card-types'
import { linkCards, patchCards } from '../../src/maps/card-edit'
import { changeLabels } from '../../src/maps/map-labels'
import { CardBody } from '../diagrams/CardControls'
import { LabelField, Measure, Swatch, Toggle } from './MapInputs'
import type { Studio } from './useMapStudio'

export function MapCardPanel({ s }: { s: Studio }) {
  const { ids, items, m } = s
  const selected = ids.map((id) => s.byId.get(id)).filter((q) => q !== undefined)
  const linked = selected.filter((q) => q.row.card)
  if (!selected.length) return null
  if (linked.length < selected.length)
    return (
      <button className="ms-field" onClick={() => s.change(linkCards(m, items, ids))}>
        <MessageSquareText />
        {t('설명 카드 연결')}
      </button>
    )
  const q = linked[0],
    card = q.row.card!,
    size = q.size
  const patch = (fields: Partial<CardStyle>, key?: string) =>
    s.change(
      patchCards(m, items, ids, () => fields),
      ids,
      key,
    )
  const moveBadges = (inside: boolean) =>
    s.change(patchCards(m, items, ids, (card, i) => placeCardBadge(card, linked[i].size, inside)))
  const numbered = linked.every((q) => q.row.card!.badge != null)
  return (
    <details className="ms-detail" open>
      <summary>
        <MessageSquareText />
        {t('설명 카드 {0}개', linked.length)}
      </summary>
      <CardLayoutTools s={s} />
      {ids.length === 1 && (
        <CardBody
          text={q.row.label ?? ''}
          change={(label) =>
            s.change(
              changeLabels(m, ids, () => ({ label })),
              ids,
              'card-text-' + q.id,
            )
          }
        />
      )}
      <div className="ms-duo">
        <Toggle
          checked={!!card.titleSize}
          tip={t('직접 줄을 바꾼 첫 줄을 제목으로 씁니다')}
          change={(on) => patch({ titleSize: on ? size * 1.15 : undefined })}
        >
          {t('첫 줄을 제목으로')}
        </Toggle>
        {card.titleSize != null && (
          <Toggle checked={!!card.titleRule} change={(titleRule) => patch({ titleRule })}>
            {t('제목 구분선')}
          </Toggle>
        )}
      </div>
      {card.titleSize != null && (
        <>
          <div className="ms-duo">
            <Measure
              name={t('제목 크기')}
              value={card.titleSize}
              min={1}
              max={400}
              step={0.5}
              onChange={(titleSize, k) => patch({ titleSize }, k)}
            />
            <Measure
              name={t('제목 아래 간격')}
              value={card.titleGap ?? size * 0.45}
              min={0}
              max={1200}
              step={0.5}
              onChange={(titleGap, k) => patch({ titleGap }, k)}
            />
          </div>
          <SearchSelect
            aria-label={t('제목 정렬')}
            value={card.titleAlign ?? (card.align === 'center' ? 'center' : 'left')}
            onValueChange={(v) => patch({ titleAlign: v as CardStyle['titleAlign'] })}
          >
            <option value="left">{t('제목 왼쪽 정렬')}</option>
            <option value="center">{t('제목 가운데 정렬')}</option>
            <option value="right">{t('제목 오른쪽 정렬')}</option>
          </SearchSelect>
          {linked.length === 1 && !q.row.label?.includes('\n') && (
            <small>{t('첫 줄 끝에서 Shift+Enter로 본문을 추가하세요.')}</small>
          )}
        </>
      )}
      <div className="ms-row">
        <Measure
          name={t('카드 너비')}
          value={card.width}
          min={1}
          max={2200}
          onChange={(width, k) => patch({ width }, k)}
        />
        <Measure
          name={t('모서리')}
          value={card.corner ?? 0}
          min={0}
          max={300}
          onChange={(corner, k) => patch({ corner }, k)}
        />
      </div>
      <div className="ms-row">
        <Measure
          name={t('줄 간격')}
          value={card.leading ?? size * 1.3}
          min={1}
          max={250}
          onChange={(leading, k) => patch({ leading }, k)}
        />
        <Measure
          name={t('테두리')}
          value={card.strokeWidth ?? 1}
          min={0}
          max={20}
          onChange={(strokeWidth, k) => patch({ strokeWidth }, k)}
        />
        <Swatch label={t('카드 배경')} color={card.fill ?? '#ffffff'} change={(fill) => patch({ fill }, 'card-bg')} />
      </div>
      <div className="ms-row">
        <Toggle
          checked={numbered}
          change={(v) => s.change(patchCards(m, items, ids, (_, i) => ({ badge: v ? String(i + 1) : undefined })))}
        >
          {t('순서 번호')}
        </Toggle>
        <Toggle checked={card.wrap !== false} change={(wrap) => patch({ wrap })}>
          {t('자동 줄 바꿈')}
        </Toggle>
      </div>
      {card.wrap === false && (
        <Toggle
          checked={!!card.fitLines}
          change={(fitLines) => patch({ fitLines })}
          tip={t('띄어쓰기부터 좁히고 긴 줄만 글자를 최대 20% 줄입니다. 답란 너비는 유지됩니다.')}
        >
          {t('긴 줄을 너비에 맞춤')}
        </Toggle>
      )}
      <div className="ms-row">
        <SearchSelect
          aria-label={t('카드 글꼴')}
          value={card.font ?? 'kice:gothic'}
          onValueChange={(next) => patch({ font: next as CardStyle['font'] })}
        >
          <option value="kice:gothic">{t('고딕')}</option>
          <option value="kice:serif">{t('명조')}</option>
        </SearchSelect>
        <SearchSelect
          aria-label={t('카드 정렬')}
          value={card.align ?? 'left'}
          onValueChange={(next) => patch({ align: next as CardStyle['align'] })}
        >
          <option value="left">{t('왼쪽 정렬')}</option>
          <option value="center">{t('가운데 정렬')}</option>
          <option value="right">{t('오른쪽 정렬')}</option>
          <option value="justify">{t('양쪽 맞춤')}</option>
        </SearchSelect>
        {q.row.label?.includes('[[') && (
          <Measure
            name={t('답란 너비')}
            min={1}
            max={600}
            value={card.blankWidth ?? size * 3.25}
            onChange={(blankWidth, k) => patch({ blankWidth }, k)}
          />
        )}
      </div>
      <details className="ms-detail">
        <summary>{t('카드 안쪽 여백')}</summary>
        <div className="ms-row">
          <Measure
            name={card.paddingRight == null ? t('좌우 여백') : t('왼쪽 여백')}
            value={card.paddingX ?? size * 0.58}
            min={0}
            max={300}
            onChange={(paddingX, k) => patch({ paddingX }, k)}
          />
          <Measure
            name={t('상하 여백')}
            value={card.paddingY ?? size * 0.42}
            min={0}
            max={300}
            onChange={(paddingY, k) => patch({ paddingY }, k)}
          />
        </div>
        <div className="ms-row">
          <Toggle
            checked={card.paddingRight != null}
            change={(v) =>
              s.change(
                patchCards(m, items, ids, (c, i) => ({
                  paddingRight: v ? (c.paddingX ?? linked[i].size * 0.58) : undefined,
                })),
              )
            }
          >
            {t('좌우 여백 따로')}
          </Toggle>
          {card.paddingRight != null && (
            <Measure
              name={t('오른쪽 여백')}
              value={card.paddingRight}
              min={0}
              max={300}
              onChange={(paddingRight, k) => patch({ paddingRight }, k)}
            />
          )}
        </div>
      </details>
      {linked.some((q) => q.row.leader !== false) && (
        <div className="ms-row">
          <SearchSelect
            aria-label={t('카드 지시선 모양')}
            value={card.connector ?? 'line'}
            onValueChange={(next) => patch({ connector: next as CardStyle['connector'] })}
          >
            <option value="line">{t('실선 지시선')}</option>
            <option value="dashed">{t('점선 지시선')}</option>
            <option value="elbow">{t('직각 지시선')}</option>
            <option value="wedge">{t('말풍선')}</option>
          </SearchSelect>
          {card.connector === 'wedge' ? (
            <Measure
              name={t('꼬리 너비')}
              min={0.1}
              max={400}
              value={card.tailWidth ?? size * 0.72}
              onChange={(tailWidth, k) => patch({ tailWidth }, k)}
            />
          ) : (
            <Measure
              name={t('선 굵기')}
              min={0.1}
              max={18}
              value={q.row.leaderWidth ?? 0.85}
              onChange={(leaderWidth, k) =>
                s.change(
                  changeLabels(m, ids, () => ({ leaderWidth })),
                  ids,
                  k,
                )
              }
            />
          )}
        </div>
      )}
      {card.connector !== 'wedge' && linked.some((q) => q.row.leader !== false) && (
        <div className="ms-row">
          <Toggle
            checked={!!card.leaderHalo}
            tip={t('강·국경과 지시선이 교차할 때 주변을 흰색으로 처리')}
            change={(on) => patch({ leaderHalo: on ? card.leaderHalo || size * 0.08 : undefined })}
          >
            {t('지시선 흰 여백')}
          </Toggle>
          {!!card.leaderHalo && (
            <Measure
              name={t('지시선 여백')}
              value={card.leaderHalo}
              min={0}
              max={60}
              step={0.2}
              onChange={(leaderHalo, k) => patch({ leaderHalo }, k)}
            />
          )}
        </div>
      )}
      {linked.some((q) => q.row.card?.attachment) && (
        <div className="ms-row">
          <button className="ms-field" onClick={() => patch({ attachment: undefined })}>
            {t('연결 위치 자동')}
          </button>
        </div>
      )}
      {numbered && (
        <div className="ms-row">
          <button className="ms-field" onClick={() => moveBadges(false)}>
            {t('번호 모서리에')}
          </button>
          <button className="ms-field" onClick={() => moveBadges(true)}>
            {t('번호 안쪽에')}
          </button>
        </div>
      )}
      {numbered && (
        <div className="ms-row">
          {linked.length === 1 ? (
            <LabelField label={t('카드 번호')} value={card.badge ?? ''} change={(badge) => patch({ badge })} />
          ) : (
            <button
              className="ms-field"
              onClick={() => s.change(patchCards(m, items, ids, (_, i) => ({ badge: String(i + 1) })))}
            >
              {t('다시 번호 매기기')}
            </button>
          )}
          <Measure
            name={t('번호 반경')}
            min={0.5}
            value={card.badgeRadius ?? size * 0.63}
            onChange={(badgeRadius, k) => patch({ badgeRadius }, k)}
          />
        </div>
      )}
      <div className="ms-row">
        <button className="ms-field" onClick={() => s.change(linkCards(m, items, ids, true))}>
          <AlignHorizontalSpaceAround />
          {t('자동 배치')}
        </button>
        <button
          className="ms-field"
          data-ui-hint="" aria-description={t('기호와 지시선은 유지하고 설명 상자만 해제합니다')}
          onClick={() => s.change(changeLabels(m, ids, () => ({ card: undefined })))}
        >
          <Unlink />
          {t('상자 해제')}
        </button>
      </div>
    </details>
  )
}
