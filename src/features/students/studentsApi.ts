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
export type PendingValidation = { id_alumno: string; alumno: string; id_forma: string; forma: string; id_estilo: string; estilo: string; fecha_actualizacion: string }

const rows = <T,>(table: string) => apiRequest<T[]>(`/api/database/tables/${table}/rows?limit=500`)

export const getStudents = () => rows<StudentRow>('alumnos')
export const getGrades = () => rows<GradeRow>('grados')
export const getStyles = () => rows<StyleRow>('estilos')
export const getForms = () => rows<FormRow>('formas')
export const getGradeForms = () => rows<GradeFormRow>('grado_forma')

export const getPendingValidations = () => apiRequest<PendingValidation[]>('/api/database/students/pending-validations')

/** Registra formas como sabidas (validar o añadir). Solo admin. */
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
