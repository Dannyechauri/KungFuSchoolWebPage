export type GradeFormType = 'obligatoria' | 'optativa' | 'opcional'

export function gradeFormType(row: { es_opcional?: unknown; es_optativa?: unknown }): GradeFormType {
  return row.es_optativa === true ? 'optativa' : row.es_opcional === true ? 'opcional' : 'obligatoria'
}

export function gradeFormTypePatch(type: GradeFormType) {
  return { es_opcional: type !== 'obligatoria', es_optativa: type === 'optativa' }
}
