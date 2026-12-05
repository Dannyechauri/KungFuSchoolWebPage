import { apiRequest } from '../../api/client'

// Datos de alumnos para «Alumnos» (instructor) y «Gestión» (admin). Vienen de las tablas que el
// backend ya expone a cada rol: al instructor no le llegan el correo ni la fecha de nacimiento.
export type StudentRow = {
  id_alumno: string | number
  nombre: string
  activo: boolean
  id_grado: string | number | null
  es_instructor: boolean
  id_estilo_principal: string | number | null
  fecha_ingreso: string
  correo_electronico?: string | null
  fecha_nacimiento?: string | null
}
export type GradeRow = { id_grado: string | number; nombre: string; color_cinturon: string | null; id_estilo: string | number | null; orden_grado: number | null }
export type StyleRow = { id_estilo: string | number; nombre: string }
export type FormRow = { id_forma: string | number; nombre: string; id_estilo: string | number; descripcion: string | null }
export type GradeFormRow = { id_grado: string | number; id_forma: string | number; es_opcional: boolean }
/** Alumno con todas las formas obligatorias de su grado al 100 % o sabidas, y el grado al que optaría. */
export type ExamReady = { id_alumno: string; alumno: string; grado: string; id_grado_siguiente: string; grado_siguiente: string; formas: number }

const rows = <T,>(table: string) => apiRequest<T[]>(`/api/database/tables/${table}/rows?limit=500`)

export const getStudents = () => rows<StudentRow>('alumnos')
export const getGrades = () => rows<GradeRow>('grados')
export const getStyles = () => rows<StyleRow>('estilos')
export const getForms = () => rows<FormRow>('formas')
export const getGradeForms = () => rows<GradeFormRow>('grado_forma')

export type InstructorRow = { id_instructor: string | number; nombre: string; activo: boolean | null; id_alumno: string | number; id_estilo_especialidad: string | number | null }
export type InstructorStyleRow = { id_instructor: string | number; id_estilo: string | number }
export const getInstructors = () => rows<InstructorRow>('instructores')
export const getInstructorStyles = () => rows<InstructorStyleRow>('instructor_estilo')

export type StudentPatch = Partial<Pick<StudentRow, 'nombre' | 'activo' | 'id_grado' | 'es_instructor' | 'id_estilo_principal' | 'fecha_ingreso' | 'correo_electronico' | 'fecha_nacimiento'>>

/**
 * Cambia datos de un alumno (solo admin). Al marcar o desmarcar «es instructor», la base de datos
 * crea, reactiva o desactiva su ficha de instructor; al darlo de baja, le quita las clases futuras.
 */
export function updateStudent(studentId: string, patch: StudentPatch) {
  return apiRequest<StudentRow>(`/api/database/tables/alumnos/rows/${encodeURIComponent(studentId)}`, { method: 'PUT', body: JSON.stringify(patch) })
}

export function addInstructorStyle(instructorId: string, styleId: string) {
  return apiRequest('/api/database/tables/instructor_estilo/rows', { method: 'POST', body: JSON.stringify({ id_instructor: instructorId, id_estilo: styleId }) })
}

export function removeInstructorStyle(instructorId: string, styleId: string) {
  return apiRequest(`/api/database/tables/instructor_estilo/rows/${encodeURIComponent(`${instructorId},${styleId}`)}`, { method: 'DELETE' })
}

const gradeFormPath = (gradeId: string, formId: string) => `/api/database/tables/grado_forma/rows/${encodeURIComponent(`${gradeId},${formId}`)}`

/** Formas de un grado (solo admin): añadir como obligatorias, cambiar a opcional y quitar. */
export async function addGradeForms(gradeId: string, formIds: string[]) {
  for (const formId of formIds) {
    await apiRequest('/api/database/tables/grado_forma/rows', { method: 'POST', body: JSON.stringify({ id_grado: gradeId, id_forma: formId, es_opcional: false }) })
  }
}
export const setGradeFormOptional = (gradeId: string, formId: string, optional: boolean) =>
  apiRequest(gradeFormPath(gradeId, formId), { method: 'PUT', body: JSON.stringify({ es_opcional: optional }) })
export const removeGradeForm = (gradeId: string, formId: string) => apiRequest(gradeFormPath(gradeId, formId), { method: 'DELETE' })
export const createForm = (styleId: string, nombre: string, descripcion: string | null) =>
  apiRequest<FormRow>('/api/database/tables/formas/rows', { method: 'POST', body: JSON.stringify({ id_estilo: styleId, nombre, descripcion }) })

export const getExamReady = () => apiRequest<ExamReady[]>('/api/database/students/exam-ready')
/** El propio alumno: el grado al que optaría si ya tiene todas las formas para el examen. */
export const getMyExam = () => apiRequest<{ nextGrade: string | null }>('/api/me/exam')

/** Registra formas como sabidas (p. ej. lo que alguien ya sabía antes de usar la app). Solo admin. */
export function addKnownForms(studentId: string, formIds: string[], learnedOn: string) {
  return apiRequest<{ added: string[]; alreadyKnown: string[] }>(`/api/database/students/${encodeURIComponent(studentId)}/known-forms`, {
    method: 'POST',
    body: JSON.stringify({ formIds, learnedOn }),
  })
}

export const key = (value: string | number | null | undefined) => (value === null || value === undefined ? '' : String(value))

/** Fecha de hoy (Madrid) en formato AAAA-MM-DD. */
export function todayKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date())
}
