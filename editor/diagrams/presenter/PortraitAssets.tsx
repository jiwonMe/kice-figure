import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Insert } from '../../objects'
import { findPortraits, isPresenterPose, portraitEntry } from '../../../src/diagrams/presenter/catalog'
import type { PresenterPose } from '../../../src/diagrams/presenter/types'
import { PortraitPreview } from './PortraitActions'

export const portraitGroup = t('기출 인물')
const mime = 'application/x-figure-portrait'

export function portraitMatches(query: string, group: string) {
  if (group === portraitGroup) return findPortraits(query)
  if (group || query.trim().length < 2) return []
  return findPortraits(query)
}

export function draggedPortrait(transfer: DataTransfer) {
  const value = transfer.getData(mime)
  return isPresenterPose(value) ? value : undefined
}

export function PortraitAssets({
  poses,
  active,
  insert,
  assetMime,
}: {
  poses: readonly PresenterPose[]
  active?: PresenterPose
  insert: Insert
  assetMime?: string
}) {
  const [open, toggle] = useState(true)
  if (!poses.length) return null
  return (
    <section className="portrait-assets">
      {assetMime ? (
        <button className="asset-title" aria-expanded={open} onClick={() => toggle(!open)}>
          <ChevronRight />
          {portraitGroup}
          <small>{poses.length}</small>
        </button>
      ) : (
        <h3>
          {portraitGroup} · {poses.length}
        </h3>
      )}
      {open && (
        <div>
          {poses.map((pose) => {
            const p = portraitEntry(pose)
            return (
              <button
                type="button"
                key={pose}
                data-asset={'portrait-' + pose}
                aria-label={t(p.title)}
                title={t(p.title) + ' · ' + p.sourceCaption}
                aria-current={!assetMime ? pose === active : undefined}
                draggable={!!assetMime}
                onDragStart={(e) => {
                  if (!assetMime) return
                  e.dataTransfer.effectAllowed = 'copy'
                  e.dataTransfer.setData(assetMime, 'examPresenter')
                  e.dataTransfer.setData(mime, pose)
                }}
                onClick={() => insert('examPresenter', undefined, false, pose)}
              >
                <div className="asset-preview" aria-hidden="true">
                  <PortraitPreview pose={pose} />
                </div>
                <span>{t(p.title)}</span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
