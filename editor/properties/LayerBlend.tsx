import { t } from '../../src/i18n/index'
import { blendModes, isBlendMode, type BlendMode } from '../../src/print/blend'
import { markPath, node, type Document, type Update } from '../model'
import { SelectControl } from './DialFields'
import { Section } from './PropertyControls'

const captions: Record<BlendMode, string> = {
  normal: t('표준'), multiply: t('곱하기'), screen: t('스크린'), overlay: t('오버레이'),
  darken: t('어둡게'), lighten: t('밝게'), 'color-dodge': t('색상 닷지'), 'color-burn': t('색상 번'),
  'hard-light': t('강한 빛'), 'soft-light': t('부드러운 빛'), difference: t('차이'), exclusion: t('제외'),
  hue: t('색조'), saturation: t('채도'), color: t('색상'), luminosity: t('광도'),
}

const choices = blendModes.map((value) => ({
  value,
  label: value.split('-').map((s) => s[0].toUpperCase() + s.slice(1)).join(' ') + ' · ' + captions[value],
}))

export function LayerBlend({ doc, ids, update }: { doc: Document; ids: string[]; update: Update }) {
  const modes = ids.map((id) => {
    const mark = node(doc, id)
    const native = mark.encode?.update?.blend ?? mark.encode?.enter?.blend
    return mark.blendMode ?? (native && !('value' in native) ? 'data' : native?.value ?? 'normal')
  })
  const value = modes.every((m) => m === modes[0]) ? modes[0] : 'mixed'
  const label = value === 'mixed' ? t('여러 값') : t('데이터에 연결됨')
  return (
    <Section name={t('레이어 혼합')} summary={isBlendMode(value) ? captions[value] : label}>
      <SelectControl
        label={t('혼합 모드')}
        value={value}
        options={isBlendMode(value) ? choices : [{ value, label }, ...choices]}
        onChange={(mode) => {
          if (isBlendMode(mode)) update(ids.map((id) => [[...markPath(id), 'blendMode'], mode]))
        }}
      />
    </Section>
  )
}
