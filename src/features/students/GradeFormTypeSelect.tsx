import { SelectField } from '../../components/SelectField'
import type { GradeFormType } from './gradeFormType'

export function GradeFormTypeSelect({ value, onChange, label, disabled }: {
  value: GradeFormType
  onChange: (value: GradeFormType) => void
  label: string
  disabled?: boolean
}) {
  return (
    <SelectField aria-label={label} value={value} disabled={disabled} onChange={(event) => {
      const next = event.currentTarget.value
      if (next === 'obligatoria' || next === 'optativa' || next === 'opcional') onChange(next)
    }}>
      <option value="obligatoria">Obligatoria</option>
      <option value="optativa">Optativa</option>
      <option value="opcional">Opcional</option>
    </SelectField>
  )
}
