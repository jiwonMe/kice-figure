import { t } from '../../../src/i18n/index'
import { useMemo, useState } from 'react'
import { CarFront, FlaskConical, Unlink2 } from 'lucide-react'
import { isLaboratory, isRoadLab, roadSettings } from '../../../src/integrated/linked'
import { useLab } from '../../physics/suspension/LabProvider'
import { markPath } from '../../../src/workspace/figure-path'
import { customTool } from '../../../src/authoring/custom/compile'
import { retune, detach, type LinkedGroup } from '../../../src/authoring/custom/object'
import type { Update } from '../../model'
import { factory } from '../../ai/sources'
import { Section } from '../PropertyControls'
import { ObjectFields } from './ObjectFields'
import './linked.css'

const create = factory({ width: 540, height: 300 })
type Props = { mark: LinkedGroup; id: string; update: Update }

export function LinkedProperties({ mark, id, update }: Props) {
  const lab = useLab()
  const [problem, warn] = useState<{ mark: LinkedGroup; text: string }>()
  const result = useMemo(() => {
    try {
      return { tool: customTool(mark.parameters.spec, 'user:object', create) }
    } catch (e) {
      return { error: (e as Error).message }
    }
  }, [mark.parameters.spec])
  const error = result.error ?? (problem?.mark === mark ? problem.text : '')
  const path = markPath(id)
  return (
    <Section name={t('공통 속성')}>
      <div className="linked-fields">
        {isRoadLab(mark) && (
          <button className="lab-open" onClick={() => lab.edit(roadSettings(mark), path, mark)}><CarFront />{t('노면 응답 실험실 열기')}</button>
        )}
        {isLaboratory(mark) && (
          <button className="lab-open" onClick={() => lab.editScience(mark, path)}><FlaskConical />{t('통합과학 실험실 열기')}</button>
        )}
        {!!result.tool?.description && <p>{result.tool.description}</p>}
        {result.tool && (
          <ObjectFields
            tool={result.tool}
            change={(k, v, key) => {
              try {
                const { mark: next } = retune(mark, { [k]: v }, create)
                warn(undefined)
                update([[path, next]], key ? 'linked:' + id + ':' + k + ':' + key : undefined)
              } catch (e) {
                const text = (e as Error).message
                warn({ mark, text })
                return text
              }
            }}
          />
        )}
        {error && <p role="alert">{error}</p>}
        <button
          className="linked-detach"
          data-ui-hint={t('속성 연결 해제')}
          aria-description={t('그룹은 그대로 두고 공통 속성만 제거합니다. 실행 취소로 다시 연결할 수 있습니다.')}
          onClick={() => update([[path, detach(mark)]])}
        >
          <Unlink2 />
          {t('속성 연결 해제')}
        </button>
      </div>
    </Section>
  )
}
