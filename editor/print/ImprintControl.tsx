import { t } from '../../src/i18n/index'
import { ScanText, Type } from 'lucide-react'
import type { Imprint } from '../../src/print/imprints/imprint'
import { markPath, type Update } from '../model'
import { Section } from '../properties/PropertyControls'

export function ImprintControl({ id, imprint, update }: { id: string; imprint: Imprint; update: Update }) {
  const set = (live: boolean) => update([[[...markPath(id), 'imprint', 'disabled'], live || undefined]])
  return (
    <Section name={t('기출 인쇄')}>
      <div className="science-row">
        <button aria-pressed={!imprint.disabled} onClick={() => set(false)}>
          <ScanText />{t(' 원본 활자')}
        </button>
        <button aria-pressed={!!imprint.disabled} onClick={() => set(true)}>
          <Type />{t(' 다시 조판')}
        </button>
      </div>
      <p className="science-help">
        {imprint.disabled
          ? t('전체를 현재 글꼴로 조판합니다. 원본 활자를 선택하면 그대로인 부분만 복원합니다.')
          : t('글자를 두 번 눌러 수정하세요. 내용이나 서식을 바꾼 곳만 다시 조판합니다.')}
      </p>
    </Section>
  )
}
