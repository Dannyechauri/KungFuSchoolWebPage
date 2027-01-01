// Optativas, exenciones y formas sabidas en la demo: lo mismo que hace el servidor, sobre la copia en
// memoria. Cada cambio se apunta para repetirlo al entrar con otro perfil: lo que pide la alumna le
// llega al admin, y lo que decide el admin lo ve la alumna.
import type { ElectiveSlot, PendingElectiveRequest } from '../features/students/electivesApi'

export type Entry = { status: number; body: unknown }
export type Responses = Record<string, Entry>
type Belt = { id: number; name: string; order: number; beltColor: string; kind: 'obligatoria' | 'optativa' }
/** Con el cinturón de su estilo donde es obligatoria, si lo hay. */
type FormInfo = { formId: number; name: string; style: string; belt?: Belt | null }
export type StudentChange =
  | { kind: 'elective'; studentId: string; gradeId: number; form: FormInfo; status: 'PENDIENTE' | 'APROBADA' }
  | { kind: 'approve'; studentId: string; formId: number }
  | { kind: 'remove'; studentId: string; formId: number }
  | { kind: 'exempt'; studentId: string; gradeId: number; form: FormInfo; substitute: FormInfo | null }
  | { kind: 'known'; studentId: string; forms: FormInfo[]; learnedOn: string }
  | { kind: 'forget'; studentId: string; formId: number }
  | { kind: 'learn'; studentId: string; forms: FormInfo[] }
  | { kind: 'unlearn'; studentId: string; formId: number }
  | { kind: 'progress'; studentId: string; formId: number; percent: number | null }
  | { kind: 'electivesPerBelt'; gradeId: number; difference: number }
type Row = Record<string, unknown>
type Profile = {
  student: { id: number }
  knownForms: { id: number; name: string; description: string | null; style: string; learnedOn: string; belt: unknown }[]
  gradeForms: { id: number; name: string; description: string | null; style: string; optional: boolean; elective: boolean; known: boolean; learning: { percent: number; updatedOn: string } | null }[]
}

const same = (a: unknown, b: unknown) => String(a) === String(b)
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date())
const listAt = <T = Row>(responses: Responses, path: string) => {
  const body = responses[path]?.body
  return Array.isArray(body) ? body as T[] : []
}
export const tableRows = (responses: Responses, table: string) => listAt(responses, `/api/database/tables/${table}/rows?limit=500`)

const profileOf = (responses: Responses, studentId: string) => {
  const profile = responses['/api/me/profile']?.body as Profile | undefined
  return profile?.student && same(profile.student.id, studentId) ? profile : undefined
}

/** Los cinturones del alumno, en la ficha que ve el admin y en la suya propia si es quien ha entrado. */
function slotLists(responses: Responses, studentId: string) {
  const lists = [listAt<ElectiveSlot>(responses, `/api/database/students/${studentId}/electives`)]
  if (profileOf(responses, studentId)) lists.push(listAt<ElectiveSlot>(responses, '/api/me/electives'))
  return lists
}

export function formInfo(responses: Responses, formId: number): FormInfo {
  const form = tableRows(responses, 'formas').find((row) => same(row.id_forma, formId))
  const style = tableRows(responses, 'estilos').find((row) => same(row.id_estilo, form?.id_estilo))
  const grades = tableRows(responses, 'grados')
  const [belt] = tableRows(responses, 'grado_forma').filter((row) => same(row.id_forma, formId) && !row.es_opcional)
    .map((row) => grades.find((grade) => same(grade.id_grado, row.id_grado)))
    .filter((grade) => grade && same(grade.id_estilo, form?.id_estilo))
    .sort((a, b) => Number(a!.orden_grado) - Number(b!.orden_grado))
  return {
    formId, name: String(form?.nombre ?? 'Forma'), style: String(style?.nombre ?? ''),
    belt: belt ? { id: Number(belt.id_grado), name: String(belt.nombre), order: Number(belt.orden_grado), beltColor: String(belt.color_cinturon), kind: 'obligatoria' } : null,
  }
}

/** Formas que se pueden elegir para un cinturón: ni obligatorias en su estilo ni ya optativas del alumno. */
export function electiveCandidates(responses: Responses, studentId: string, gradeId: number) {
  const grades = tableRows(responses, 'grados')
  const styleId = grades.find((row) => same(row.id_grado, gradeId))?.id_estilo
  const ofStyle = new Set(grades.filter((row) => same(row.id_estilo, styleId)).map((row) => String(row.id_grado)))
  const taken = new Set(tableRows(responses, 'grado_forma').filter((row) => !row.es_opcional && ofStyle.has(String(row.id_grado))).map((row) => String(row.id_forma)))
  for (const slot of slotLists(responses, studentId)[0]!) for (const elective of slot.electives) taken.add(String(elective.formId))
  const known = new Set(listAt(responses, `/api/database/students/${studentId}/known-forms`).map((row) => String(row.id_forma)))
  return tableRows(responses, 'formas').filter((row) => !taken.has(String(row.id_forma)))
    .map((row) => ({ ...formInfo(responses, Number(row.id_forma)), belt: undefined, known: known.has(String(row.id_forma)) }))
    .sort((a, b) => Number(b.known) - Number(a.known) || a.style.localeCompare(b.style, 'es') || a.name.localeCompare(b.name, 'es'))
}

function learn(responses: Responses, studentId: string, form: FormInfo, learnedOn: string, slot?: ElectiveSlot) {
  const belt: Belt | null = slot ? { id: slot.gradeId, name: slot.name, order: slot.order, beltColor: slot.beltColor, kind: 'optativa' } : form.belt ?? null
  const known = responses[`/api/database/students/${studentId}/known-forms`]
  if (Array.isArray(known?.body) && !known.body.some((row: Row) => same(row.id_forma, form.formId))) {
    known.body.push({
      id_alumno: studentId, id_forma: String(form.formId), fecha_aprendida: learnedOn, nombre: form.name, estilo: form.style,
      id_estilo: tableRows(responses, 'formas').find((row) => same(row.id_forma, form.formId))?.id_estilo,
      descripcion: tableRows(responses, 'formas').find((row) => same(row.id_forma, form.formId))?.descripcion ?? null,
      cinturon_id: belt ? String(belt.id) : null, cinturon_nombre: belt?.name ?? null, cinturon_orden: belt?.order ?? null, cinturon_color: belt?.beltColor ?? null, cinturon_tipo: belt?.kind ?? null,
    })
  }
  setProgress(responses, studentId, form.formId, null)
  const profile = profileOf(responses, studentId)
  if (profile && !profile.knownForms.some((row) => row.id === form.formId)) {
    profile.knownForms.push({ id: form.formId, name: form.name, description: null, style: form.style, learnedOn, belt })
  }
  for (const row of profile?.gradeForms ?? []) if (row.id === form.formId) Object.assign(row, { known: true, learning: null })
}

/** El avance de una forma, en la ficha que ve el admin y en la del alumno; sin avance, una opcional desaparece. */
function setProgress(responses: Responses, studentId: string, formId: number, percent: number | null) {
  const entry = responses[`/api/database/students/${studentId}/learning-forms`]
  if (Array.isArray(entry?.body)) {
    const row = (entry.body as Row[]).find((item) => same(item.id_forma, formId))
    if (percent === null) entry.body = (entry.body as Row[]).filter((item) => item !== row)
    else if (row) Object.assign(row, { porcentaje: percent, fecha_actualizacion: today() })
    else entry.body.push({ id_alumno: studentId, id_forma: String(formId), porcentaje: percent, fecha_actualizacion: today(), nombre: formInfo(responses, formId).name, estilo: formInfo(responses, formId).style, opcional: false })
  }
  const profile = profileOf(responses, studentId)
  if (!profile) return
  if (percent === null) profile.gradeForms = profile.gradeForms.filter((row) => !(row.id === formId && row.optional && !row.elective))
  for (const row of profile.gradeForms) if (row.id === formId) row.learning = percent === null ? null : { percent, updatedOn: today() }
}

/** Marca una forma que ya tiene avance como opcional del alumno, o como optativa de su cinturón. */
function setOptional(responses: Responses, studentId: string, form: FormInfo, optional: boolean) {
  const row = listAt(responses, `/api/database/students/${studentId}/learning-forms`).find((item) => same(item.id_forma, form.formId))
  if (row) row.opcional = optional
  const profile = profileOf(responses, studentId)
  if (!profile) return
  const mine = profile.gradeForms.find((item) => item.id === form.formId)
  if (mine) mine.elective = !optional
  else profile.gradeForms.push({ id: form.formId, name: form.name, description: null, style: form.style, optional: true, elective: !optional, known: false, learning: null })
}

function forget(responses: Responses, studentId: string, formId: number) {
  const known = responses[`/api/database/students/${studentId}/known-forms`]
  if (Array.isArray(known?.body)) known.body = known.body.filter((row: Row) => !same(row.id_forma, formId))
  const profile = profileOf(responses, studentId)
  if (!profile) return
  profile.knownForms = profile.knownForms.filter((row) => row.id !== formId)
  for (const row of profile.gradeForms) if (row.id === formId) row.known = false
}

function addElective(responses: Responses, studentId: string, gradeId: number, form: FormInfo, status: 'PENDIENTE' | 'APROBADA') {
  for (const slots of slotLists(responses, studentId)) {
    const slot = slots.find((item) => item.gradeId === gradeId)
    if (!slot || slot.electives.some((item) => item.formId === form.formId)) continue
    slot.electives.push({ formId: form.formId, name: form.name, style: form.style, status, known: false, requestedOn: today(), reviewedOn: status === 'APROBADA' ? today() : null })
  }
  if (status === 'APROBADA') accepted(responses, studentId, form.formId)
}

/** Una optativa aceptada consta como sabida si es de un cinturón superado; en el actual, cuenta para el examen. */
function accepted(responses: Responses, studentId: string, formId: number) {
  for (const slots of slotLists(responses, studentId)) {
    const slot = slots.find((item) => item.electives.some((elective) => elective.formId === formId))
    const elective = slot?.electives.find((item) => item.formId === formId)
    if (!slot || !elective) continue
    Object.assign(elective, { status: 'APROBADA', reviewedOn: today(), known: elective.known || !slot.current })
    if (!slot.current) learn(responses, studentId, elective, today(), slot)
    const profile = profileOf(responses, studentId)
    if (slot.current) {
      setOptional(responses, studentId, elective, false)
      for (const row of profile?.gradeForms ?? []) if (row.id === formId) row.known = elective.known
    }
    const notice = responses['/api/me/curriculum-notice']
    if (profile && notice && !slot.current && slots.every((item) => item.current || item.electives.filter((row) => row.status === 'APROBADA').length >= item.required)) notice.body = { complete: true }
  }
}

const withoutRequest = (responses: Responses, studentId: string, formId: number) => {
  const pending = responses['/api/database/electives/pending']
  if (Array.isArray(pending?.body)) pending.body = pending.body.filter((row: PendingElectiveRequest) => !(same(row.studentId, studentId) && row.formId === formId))
}

/** «Listo para examen»: obligatorias no eximidas y optativas del cinturón actual, todas sabidas o al 100 %. */
function refreshExam(responses: Responses, studentId: string) {
  const ready = responses['/api/database/students/exam-ready']
  const student = tableRows(responses, 'alumnos').find((row) => same(row.id_alumno, studentId))
  const slot = slotLists(responses, studentId)[0]!.find((item) => item.current)
  if (!Array.isArray(ready?.body) || !student || !slot) return
  const done = new Set([
    ...listAt(responses, `/api/database/students/${studentId}/known-forms`).map((row) => String(row.id_forma)),
    ...listAt(responses, `/api/database/students/${studentId}/learning-forms`).filter((row) => Number(row.porcentaje) === 100).map((row) => String(row.id_forma)),
  ])
  const exempted = new Set((slot.exemptions ?? []).map((item) => String(item.formId)))
  const electives = slot.electives.filter((item) => item.status === 'APROBADA')
  const forms = [
    ...tableRows(responses, 'grado_forma').filter((row) => same(row.id_grado, slot.gradeId) && !row.es_opcional && !exempted.has(String(row.id_forma))).map((row) => String(row.id_forma)),
    ...electives.map((item) => String(item.formId)),
  ]
  const grades = tableRows(responses, 'grados')
  const grade = grades.find((row) => same(row.id_grado, slot.gradeId))
  const next = grades.filter((row) => same(row.id_estilo, grade?.id_estilo) && Number(row.orden_grado) > slot.order).sort((a, b) => Number(a.orden_grado) - Number(b.orden_grado))[0]
  ready.body = ready.body.filter((row: Row) => !same(row.id_alumno, studentId))
  if (student.activo && student.es_wushu !== false && next && forms.length && electives.length >= slot.required && forms.every((id) => done.has(id))) {
    (ready.body as Row[]).push({ id_alumno: studentId, alumno: student.nombre, grado: slot.name, id_grado_siguiente: String(next.id_grado), grado_siguiente: next.nombre, formas: forms.length })
  }
}

export function applyStudentChange(responses: Responses, change: StudentChange) {
  if (change.kind === 'electivesPerBelt') {
    for (const [path, entry] of Object.entries(responses)) {
      if (!path.endsWith('/electives') || !Array.isArray(entry.body)) continue
      for (const slot of entry.body as ElectiveSlot[]) if (slot.gradeId === change.gradeId) slot.required = Math.max(0, slot.required + change.difference)
    }
    return
  }
  const { studentId } = change
  if (change.kind === 'elective') {
    addElective(responses, studentId, change.gradeId, change.form, change.status)
    const pending = responses['/api/database/electives/pending']
    const student = tableRows(responses, 'alumnos').find((row) => same(row.id_alumno, studentId))
    const slot = slotLists(responses, studentId)[0]!.find((item) => item.gradeId === change.gradeId)
    if (change.status === 'PENDIENTE' && Array.isArray(pending?.body) && student && slot) {
      (pending.body as PendingElectiveRequest[]).push({ studentId: Number(studentId), student: String(student.nombre), gradeId: slot.gradeId, grade: slot.name, formId: change.form.formId, form: change.form.name, style: change.form.style, requestedOn: today() })
    }
  } else if (change.kind === 'approve') {
    accepted(responses, studentId, change.formId)
    withoutRequest(responses, studentId, change.formId)
  } else if (change.kind === 'remove') {
    for (const slots of slotLists(responses, studentId)) for (const slot of slots) slot.electives = slot.electives.filter((item) => item.formId !== change.formId)
    const profile = profileOf(responses, studentId)
    const started = Number(listAt(responses, `/api/database/students/${studentId}/learning-forms`).find((row) => same(row.id_forma, change.formId))?.porcentaje
      ?? profile?.gradeForms.find((row) => row.elective && row.id === change.formId)?.learning?.percent ?? 0)
    // Empezada, sigue como opcional; sin avance, desaparece.
    if (started) setOptional(responses, studentId, formInfo(responses, change.formId), true)
    else {
      if (profile) profile.gradeForms = profile.gradeForms.filter((row) => !(row.elective && row.id === change.formId))
      setProgress(responses, studentId, change.formId, null)
    }
    withoutRequest(responses, studentId, change.formId)
  } else if (change.kind === 'learn') {
    for (const form of change.forms) {
      setProgress(responses, studentId, form.formId, 0)
      setOptional(responses, studentId, form, true)
      setProgress(responses, studentId, form.formId, 0)
    }
  } else if (change.kind === 'unlearn' || change.kind === 'progress') {
    setProgress(responses, studentId, change.formId, change.kind === 'progress' ? change.percent : null)
  } else if (change.kind === 'forget') {
    forget(responses, studentId, change.formId)
    for (const slots of slotLists(responses, studentId)) for (const slot of slots) {
      // La de un cinturón superado deja libre su hueco; la del actual queda pendiente.
      if (!slot.current) slot.electives = slot.electives.filter((item) => item.formId !== change.formId)
      for (const item of slot.electives) if (item.formId === change.formId) item.known = false
    }
  } else if (change.kind === 'exempt') {
    for (const slots of slotLists(responses, studentId)) {
      const slot = slots.find((item) => item.gradeId === change.gradeId)
      if (!slot || slot.exemptions?.some((item) => item.formId === change.form.formId)) continue
      slot.exemptions = [...(slot.exemptions ?? []), { formId: change.form.formId, name: change.form.name, style: change.form.style }]
      slot.required += 1
    }
    forget(responses, studentId, change.form.formId)
    setProgress(responses, studentId, change.form.formId, null)
    const profile = profileOf(responses, studentId)
    if (profile) profile.gradeForms = profile.gradeForms.filter((row) => row.id !== change.form.formId)
    if (change.substitute) addElective(responses, studentId, change.gradeId, change.substitute, 'APROBADA')
  } else {
    for (const form of change.forms) {
      learn(responses, studentId, form, change.learnedOn)
      // Lo que consta como sabido deja de estar eximido.
      for (const slots of slotLists(responses, studentId)) for (const slot of slots) {
        const left = (slot.exemptions ?? []).filter((item) => item.formId !== form.formId)
        slot.required -= (slot.exemptions ?? []).length - left.length
        slot.exemptions = left
      }
    }
  }
  refreshExam(responses, studentId)
}
