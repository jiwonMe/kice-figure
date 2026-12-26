import { t } from '../../src/i18n/index'
import { mathSelection, type MathGrip } from '../../src/assistant/math-controls'
import { useState } from 'react'
import { Plus, Scan, LoaderCircle, ImagePlus, Paperclip, X, Maximize2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { supported } from './useImageInputs'
import type { Assistant } from './useAssistant'

const concise = (n: number) => String(+n.toPrecision(6))
function gripSummary(g: MathGrip) {
  if (g.held) return t('{0} 고정', g.held.join(' · '))
  if (g.fixed) return t('위치 고정')
  const place = g.location ? t('{0} {1}번', g.location.label, g.location.current) : ''
  const fields = Object.values(g.inputs ?? {})
  const [one] = fields
  if (fields.length === 1)
    return one.label + ' ' + concise(one.value) + (one.unit === '°' ? '°' : '') + (place ? ' · ' + place : '')
  return place || (g.via ?? g.relations?.[0]?.formula ?? '')
}
function GripDetails({ items }: { items: MathGrip[] }) {
  return (
    <div className="ai-grip-details" aria-label={t('선택한 작도점과 연결값')}>
      {items.map((g) => (
        <div key={g.id}>
          <strong>
            {g.id}
            {g.world ? ' (' + g.world.map(concise).join(', ') + ')' : ''}
          </strong>
          {g.endpoints && (
            <span>
              {t('끝점 ')}<b>{g.endpoints.join(' · ')}</b>
            </span>
          )}
          {g.relations?.map((r) => (
            <span key={r.id}>
              <b>{r.formula}</b>
              {r.target && <small>{t('{0} 조절', r.target)}</small>}
            </span>
          ))}
          {g.location?.options.map((site) => (
            <span key={'location' + site.number} data-current={site.number === g.location!.current}>
              {t('{0} {1}번', g.location!.label, site.number)}<b>({site.world.map(concise).join(', ')})</b>
              {site.number === g.location!.current ? (
                <small>{t('현재')}</small>
              ) : site.swap ? (
                <small>{t('{0}와 맞바꿈', site.swap)}</small>
              ) : null}
            </span>
          ))}
          {g.location?.unavailable?.map((n) => (
            <span key={'blocked' + n}>{t('{0}번 · 연결된 작도 불가', n)}</span>
          ))}
          {g.fixed && !g.location && <span>{t('위치 고정')}</span>}
          {g.held && (
            <span>
              <b>{gripSummary(g)}</b>
              <small>{g.degrees === 1 ? t('한 방향으로 이동') : g.degrees === 2 ? t('두 방향으로 이동') : t('이동 불가')}</small>
            </span>
          )}
          {g.saved && !g.held && <span>{t('저장한 드래그 설정')}</span>}
          {Object.entries(g.linkedAxes ?? {}).map(([key, l]) => (
            <span key={key}>
              {l.points.join(' · ')} <b>{t('{0} 연결', l.axis.toUpperCase())}</b>
            </span>
          ))}
          {Object.entries(g.inputs ?? {}).map(([key, h]) => (
            <span key={key}>
              {h.label}{' '}
              <b>
                {concise(h.value)}
                {h.unit === '°' ? '°' : ''}
              </b>
              {h.min != null && h.max != null && (
                <small>
                  {concise(h.min)} ~ {concise(h.max)}
                </small>
              )}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}
export function SelectionReference({ ai }: { ai: Assistant }) {
  const [show, view] = useState(false)
  const { context, contextual, sample, referSelection, job } = ai
  if (!context || ai.busy) return null
  if (!contextual)
    return (
      <button className="ai-return-context" onClick={() => referSelection(true)} data-ui-hint="" aria-description={context.names.join(', ')}>
        <Plus />
        {t('현재 선택 참조')}
      </button>
    )
  const snap = sample ?? (ai.current ? job?.context : undefined)
  const image = snap?.image
  const { grips } = mathSelection(snap?.info)
  const selected = grips.length === 1 ? grips[0] : undefined
  const caption = context.caption
  const fixed = !!(ai.current && job?.only.length)
  const readOnly = !context.editable.length
  return (
    <div className="ai-context" data-locked={readOnly}>
      <button
        aria-label={t('선택 영역 미리보기')}
        className="ai-context-chip"
        onClick={() => view(true)}
        data-ui-hint="" aria-description={context.names.join(', ')}
      >
        {image ? <img alt="" src={image} /> : <Scan />}
        <span>
          <small>
            {readOnly
              ? t('잠긴 레이어 참조')
              : ai.current
                ? context.math.length && sample
                  ? t('현재 시안 선택 참조')
                  : t('요청 당시 선택 참조')
                : t('현재 선택 참조')}
          </small>
          <strong>
            {selected && gripSummary(selected) ? selected.id + ' · ' + gripSummary(selected) : caption}
          </strong>
        </span>
      </button>
      {!fixed && (
        <button
          className="ai-context-clear"
          aria-label={t('선택 참조 지우기')}
          data-ui-hint="" aria-description={t('선택 정보와 확대 이미지 제외')}
          onClick={() => referSelection(false)}
        >
          <X />
        </button>
      )}
      {show && (
        <Dialog open onOpenChange={view}>
          <DialogContent className="ai-photo ai-selection-photo" onOpenAutoFocus={(e) => e.preventDefault()}>
            <DialogTitle>{caption}</DialogTitle>
            <DialogDescription>
              {t('전체 도판과 함께 이 위치와 선택 정보를 참조합니다. 보라색 테두리는 선택을 알리는 표시입니다.')}
            </DialogDescription>
            <div className="ai-focus-view">
              {image ? (
                <img src={image} alt={t('선택한 부분 확대')} />
              ) : (
                <p>{sample ? t('선택한 레이어의 정보만 참조합니다.') : t('이미지 준비 중…')}</p>
              )}
            </div>
            {!!grips.length && <GripDetails items={grips} />}
            <div className="ai-context-names">
              {context.names.map((item, i) => (
                <span key={context.ids[i]}>{item}</span>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

export function AttachmentButton({ ai }: { ai: Assistant }) {
  const { files } = ai
  const upload = () => files.picker.current?.click()
  return (
    <>
      <button
        className="ai-add-image"
        aria-label={t('이미지 첨부')}
        data-ui-hint="" aria-description={files.full ? t('첨부는 최대 4장입니다') : t('이미지 첨부 · 끌어놓기 또는 ⌘ / Ctrl V')}
        disabled={ai.busy || files.full}
        onClick={upload}
      >
        <Paperclip />
        {files.items.length ? files.items.length + '/4' : t('이미지')}
      </button>
      <input
        hidden
        type="file"
        name="attachment"
        aria-label={t('첨부할 이미지 파일')}
        multiple
        accept={supported}
        ref={files.picker}
        onChange={(e) => {
          files.add(Array.from(e.target.files ?? []))
          e.target.value = ''
          ai.textRef.current?.focus()
        }}
      />
    </>
  )
}
export function Attachments({ ai }: { ai: Assistant }) {
  const { files } = ai
  const [opened, preview] = useState<string>()
  const [large, zoom] = useState(false)
  const active = files.images.find((v) => v.id === opened)
  return (
    <>
      {files.issue && (
        <div className="ai-file-issue" role="alert">
          <span>{files.issue}</span>
          <button aria-label={t('첨부 안내 닫기')} onClick={files.dismiss}>
            <X />
          </button>
        </div>
      )}
      {!!files.items.length && (
        <>
          <div className="ai-attachments" aria-label={t('첨부 이미지')} role="group">
            {files.items.map((item, i) => (
              <div key={item.id}>
                {item.src ? (
                  <button
                    className="ai-attachment"
                    aria-label={t('첨부 이미지 {0} 확대', (i + 1))}
                    onClick={() => {
                      preview(item.id)
                      zoom(false)
                    }}
                    data-ui-hint="" aria-description={item.name}
                  >
                    <img draggable={false} alt={item.name} src={item.src} />
                    <span>{i + 1}</span>
                    <Maximize2 />
                  </button>
                ) : (
                  <LoaderCircle aria-label={t('이미지 준비 중')} className="ai-spin" />
                )}
                {!ai.busy && (
                  <button
                    className="ai-detach"
                    aria-label={t('첨부 이미지 {0} 삭제', (i + 1))}
                    data-ui-hint="" aria-description={t('첨부 삭제')}
                    onClick={() => files.remove(item.id)}
                  >
                    <X />
                  </button>
                )}
              </div>
            ))}
            {!files.full && !ai.busy && (
              <button
                className="ai-attach-more"
                data-ui-hint=""
                aria-label={t('이미지 더 첨부')}
                onClick={() => files.picker.current?.click()}
              >
                <ImagePlus />
              </button>
            )}
          </div>
          <p className="ai-file-note">
            {files.pending
              ? t('이미지 준비 중…')
              : ai.busy
                ? t('첨부 이미지를 참고하고 있습니다.')
                : ai.current
                  ? t('다음 요청에도 첨부됩니다. 제외하려면 ×를 누르세요.')
                  : t('첨부 이미지는 요청과 함께 모델로 전송됩니다.')}
          </p>
        </>
      )}
      {active && (
        <Dialog
          open
          onOpenChange={(v) => {
            if (!v) preview(undefined)
          }}
        >
          <DialogContent className="ai-photo" onOpenAutoFocus={(e) => e.preventDefault()}>
            <DialogTitle>{active.name}</DialogTitle>
            <DialogDescription>
              {t('첨부 이미지 {0} · {1} × {2} px', files.images.indexOf(active) + 1, active.width, active.height)}
            </DialogDescription>
            <div className="ai-photo-scroll">
              <button
                data-zoom={large}
                aria-label={large ? t('화면에 맞추기') : t('첨부 이미지 확대 보기')}
                onClick={() => zoom(!large)}
              >
                <img src={active.src} draggable={false} alt={active.name} />
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
