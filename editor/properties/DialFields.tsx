import { Toggle as ToggleField, SelectControl as Options } from 'dialkit'
import { useProperty } from './property-store'
import type { ComponentProps } from 'react'

export function Toggle(props: ComponentProps<typeof ToggleField>) {
  useProperty({ kind: 'flag', name: props.label, value: props.checked, change: props.onChange })
  return <ToggleField {...props} />
}
export function SelectControl(props: ComponentProps<typeof Options>) {
  useProperty({
    kind: 'choice',
    name: props.label,
    value: props.value,
    change: props.onChange,
    choices: props.options.map((q) => typeof q === 'string' ? [q, q] : [q.value, q.label]),
  })
  return <Options {...props} />
}
