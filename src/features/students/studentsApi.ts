import { apiRequest } from '../../api/client'

// Datos de alumnos para «Alumnos» (instructor) y «Gestión» (admin). Vienen de las tablas que el
// backend ya expone a cada rol: al instructor no le llegan el correo ni la fecha de nacimiento.
export type StudentRow = {
  id_alumno: string | number
  nombre: string
  activo: boolean
  id_grado: string | number | null
  es_instructor: boolean
  /** Practica artes marciales chinas, con o sin cinturones. Si no llega (backend anterior), se considera que sí. */
  es_wushu?: boolean
  id_estilo_principal: string | number | null
  fecha_ingreso: string
  correo_electronico?: string | null
  fecha_nacimiento?: string | null
}
export type GradeRow = { id_grado: string | number; nombre: string; color_cinturon: string | null; id_estilo: string | number | null; orden_grado: number | null; /** Optativas que pide el cinturón (0 si el backend aún no lo envía). */ formas_optativas?: number }
export type StyleRow = { id_estilo: string | number; nombre: string }
export type FormRow = { id_forma: string | number; nombre: string; id_estilo: string | number; descripcion: string | null }
export type GradeFormRow = { id_grado: string | number; id_forma: string | number; es_opcional: boolean }
/** Alumno con todas las formas obligatorias de su grado al 100 % o sabidas, y el grado al que optaría. */
export type ExamReady = { id_alumno: string; alumno: string; grado: string; id_grado_siguiente: string; grado_siguiente: string; formas: number }

// Las tablas de consulta (alumnos, grados, estilos, formas…) se guardan un minuto en memoria: cada
// pantalla de Gestión pide varias y el backend limita las consultas por minuto. Dos pantallas que
// piden la misma tabla a la vez comparten la petición. Al guardar un cambio se vacían.
const cacheMs = 60_000
const rowsCache = new Map<string, { at: number; promise: Promise<unknown[]> }>()

function rows<T>(table: string): Promise<T[]> {
  const cached = rowsCache.get(table)
  if (cached && Date.now() - cached.at < cacheMs) return cached.promise as Promise<T[]>
  const promise = apiRequest<T[]>(`/api/database/tables/${table}/rows?limit=500`)
  rowsCache.set(table, { at: Date.now(), promise })
  promise.catch(() => { if (rowsCache.get(table)?.promise === promise) rowsCache.delete(table) })
  return promise
}

/** Vacía las tablas guardadas (todas, o las indicadas) para que la próxima lectura vaya al servidor. */
export function invalidateRows(...tables: string[]) {
  if (!tables.length) rowsCache.clear()
  for (const table of tables) rowsCache.delete(table)
}

/** Tras guardar algo, se vacía lo guardado aunque falle (puede haberse guardado a medias). */
async function changing<T>(tables: string[], request: () => Promise<T>) {
  try {
    return await request()
  } finally {
    invalidateRows(...tables)
  }
}

export const getStudents = () => rows<StudentRow>('alumnos')
export const getGrades = () => rows<GradeRow>('grados')
export const getStyles = () => rows<StyleRow>('estilos')
export const getForms = () => rows<FormRow>('formas')
export const getGradeForms = () => rows<GradeFormRow>('grado_forma')

export type InstructorRow = { id_instructor: string | number; nombre: string; activo: boolean | null; id_alumno: string | number; id_estilo_especialidad: string | number | null }
export type InstructorStyleRow = { id_instructor: string | number; id_estilo: string | number }
export const getInstructors = () => rows<InstructorRow>('instructores')
export const getInstructorStyles = () => rows<InstructorStyleRow>('instructor_estilo')

export type StudentPatch = Partial<Pick<StudentRow, 'nombre' | 'activo' | 'id_grado' | 'es_instructor' | 'es_wushu' | 'id_estilo_principal' | 'fecha_ingreso' | 'correo_electronico' | 'fecha_nacimiento'>>

/**
 * Cambia datos de un alumno (solo admin). Al marcar o desmarcar «es instructor», la base de datos
 * crea, reactiva o desactiva su ficha de instructor; al darlo de baja, le quita las clases futuras.
 */
export function updateStudent(studentId: string, patch: StudentPatch) {
  // Cambiar «es instructor» o dar de baja también toca la tabla de instructores (lo hace la base de datos).
  return changing(['alumnos', 'instructores'], () => apiRequest<StudentRow>(`/api/database/tables/alumnos/rows/${encodeURIComponent(studentId)}`, { method: 'PUT', body: JSON.stringify(patch) }))
}

/** Lo que quedará «sin instructor» si se desactiva o se da de baja a este alumno instructor. Solo admin. */
export const getInstructorLoad = (studentId: string) =>
  apiRequest<{ instructorId: number | null; futureSessions: number; activeRules: number }>(`/api/database/students/${encodeURIComponent(studentId)}/instructor-load`)

/** «6 clases futuras y 2 horarios habituales», o null si no tiene nada asignado. */
export function instructorLoadText(load: { futureSessions: number; activeRules: number } | null) {
  if (!load || (!load.futureSessions && !load.activeRules)) return null
  const parts = [
    load.futureSessions ? `${load.futureSessions} ${load.futureSessions === 1 ? 'clase futura' : 'clases futuras'}` : null,
    load.activeRules ? `${load.activeRules} ${load.activeRules === 1 ? 'horario habitual' : 'horarios habituales'}` : null,
  ].filter(Boolean)
  return parts.join(' y ')
}

export function addInstructorStyle(instructorId: string, styleId: string) {
  return changing(['instructor_estilo'], () => apiRequest('/api/database/tables/instructor_estilo/rows', { method: 'POST', body: JSON.stringify({ id_instructor: instructorId, id_estilo: styleId }) }))
}

export function removeInstructorStyle(instructorId: string, styleId: string) {
  return changing(['instructor_estilo'], () => apiRequest(`/api/database/tables/instructor_estilo/rows/${encodeURIComponent(`${instructorId},${styleId}`)}`, { method: 'DELETE' }))
}

const gradeFormPath = (gradeId: string, formId: string) => `/api/database/tables/grado_forma/rows/${encodeURIComponent(`${gradeId},${formId}`)}`

/** Formas de un grado (solo admin): sus obligatorias. Las opcionales son de cada alumno, no del grado. */
export async function addGradeForms(gradeId: string, formIds: string[]) {
  for (const formId of formIds) {
    await changing(['grado_forma'], () => apiRequest('/api/database/tables/grado_forma/rows', { method: 'POST', body: JSON.stringify({ id_grado: gradeId, id_forma: formId, es_opcional: false }) }))
  }
}
export const removeGradeForm = (gradeId: string, formId: string) => changing(['grado_forma'], () => apiRequest(gradeFormPath(gradeId, formId), { method: 'DELETE' }))
export const createForm = (styleId: string, nombre: string, descripcion: string | null) =>
  changing(['formas'], () => apiRequest<FormRow>('/api/database/tables/formas/rows', { method: 'POST', body: JSON.stringify({ id_estilo: styleId, nombre, descripcion }) }))

/** Cuántas optativas pide un cinturón (0 a 10). Solo admin. */
export const setGradeElectives = (gradeId: string, count: number) =>
  changing(['grados'], () => apiRequest(`/api/database/tables/grados/rows/${encodeURIComponent(gradeId)}`, { method: 'PUT', body: JSON.stringify({ formas_optativas: count }) }))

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

/** Añade opcionales para que las aprenda, al 0 %: de cualquier estilo y sin contar para el examen. Solo admin. */
export const addOptionalForms = (studentId: string, formIds: string[]) =>
  apiRequest<{ added: string[] }>(`/api/database/students/${encodeURIComponent(studentId)}/learning-forms`, { method: 'POST', body: JSON.stringify({ formIds }) })

/** Quita una opcional que está aprendiendo, con su avance. Solo admin. */
export const removeOptionalForm = (studentId: string, formId: string) =>
  apiRequest(`/api/database/students/${encodeURIComponent(studentId)}/learning-forms/${encodeURIComponent(formId)}`, { method: 'DELETE' })

/** Quita una forma que consta como sabida por error; si era la optativa de un cinturón superado, libera su hueco. Solo admin. */
export const removeKnownForm = (studentId: string, formId: string) =>
  apiRequest<{ freedGradeId: number | null }>(`/api/database/students/${encodeURIComponent(studentId)}/known-forms/${encodeURIComponent(formId)}`, { method: 'DELETE' })

export const key = (value: string | number | null | undefined) => (value === null || value === undefined ? '' : String(value))

/** Fecha de hoy (Madrid) en formato AAAA-MM-DD. */
export function todayKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date())
}
