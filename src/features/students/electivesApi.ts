import { apiRequest } from '../../api/client'
import { currentLocale } from '../../i18n/i18n'

// Optativas (ticket #28): cada cinturón pide un número de optativas y cada alumno tiene las suyas.
// En el cinturón actual y los siguientes las pone el admin; en los ya superados el alumno las pide
// y el admin acepta o rechaza (rechazar solo libera el hueco). Las reglas las aplica el backend.

export type ElectiveStatus = 'PENDIENTE' | 'APROBADA'

export type Elective = {
  formId: number
  name: string
  style: string
  status: ElectiveStatus
  known: boolean
  requestedOn: string
  reviewedOn: string | null
}

/** Obligatoria de la que el admin ha eximido al alumno: su cinturón le pide una optativa más. */
export type Exemption = { formId: number; name: string; style: string }

/** Un cinturón del alumno (los superados y el actual) con cuántas optativas pide y las suyas. */
export type ElectiveSlot = {
  gradeId: number
  name: string
  beltColor: string
  order: number
  current: boolean
  /** Las optativas del cinturón más una por cada obligatoria eximida. */
  required: number
  electives: Elective[]
  /** Falta si el backend aún no lo envía. */
  exemptions?: Exemption[]
}

export type ElectiveCandidate = { formId: number; name: string; style: string; known: boolean }

export type PendingElectiveRequest = {
  studentId: number
  student: string
  gradeId: number
  grade: string
  formId: number
  form: string
  style: string
  requestedOn: string
}

const studentPath = (studentId: string) => `/api/database/students/${encodeURIComponent(studentId)}/electives`

// El propio alumno.
export const getMyElectives = () => apiRequest<ElectiveSlot[]>('/api/me/electives')
export const getMyElectiveCandidates = (gradeId: number) => apiRequest<ElectiveCandidate[]>(`/api/me/electives/candidates?gradeId=${gradeId}`)
export const requestElective = (gradeId: number, formId: number) =>
  apiRequest('/api/me/electives', { method: 'POST', body: JSON.stringify({ gradeId, formId }) })

/** Aviso único de «currículum marcial completo» (la escuela aceptó la última optativa que faltaba). */
export const getCurriculumNotice = () => apiRequest<{ complete: boolean }>('/api/me/curriculum-notice')
export const acknowledgeCurriculumNotice = () => apiRequest('/api/me/curriculum-notice/acknowledge', { method: 'POST' })

// Admin (el instructor solo puede leer las de un alumno).
export const getStudentElectives = (studentId: string) => apiRequest<ElectiveSlot[]>(studentPath(studentId))
export const getStudentElectiveCandidates = (studentId: string, gradeId: number) =>
  apiRequest<ElectiveCandidate[]>(`${studentPath(studentId)}/candidates?gradeId=${gradeId}`)
export const assignElective = (studentId: string, gradeId: number, formId: number) =>
  apiRequest(studentPath(studentId), { method: 'POST', body: JSON.stringify({ gradeId, formId }) })
export const approveElective = (studentId: string, formId: number) =>
  apiRequest(`${studentPath(studentId)}/${formId}/approve`, { method: 'POST' })
/** Rechaza una petición o quita una optativa: el hueco queda libre y lo ya sabido se conserva. */
export const removeElective = (studentId: string, formId: number) =>
  apiRequest(`${studentPath(studentId)}/${formId}`, { method: 'DELETE' })
/** Exime de una obligatoria del cinturón actual o de uno superado; sin sustituta, queda el hueco. */
export const exemptForm = (studentId: string, gradeId: number, formId: number, substituteFormId: number | null) =>
  apiRequest(`/api/database/students/${encodeURIComponent(studentId)}/exemptions`, { method: 'POST', body: JSON.stringify({ gradeId, formId, substituteFormId }) })
export const getPendingElectiveRequests = () => apiRequest<PendingElectiveRequest[]>('/api/database/electives/pending')

/** Cinturones superados que piden alguna optativa (los que forman el currículum de cinturones anteriores). */
export const pastSlotsWithElectives = (slots: ElectiveSlot[]) => slots.filter((slot) => !slot.current && slot.required > 0)
/** Exenciones de los cinturones ya superados, con el nombre del cinturón. */
export const pastExemptions = (slots: ElectiveSlot[]) => slots.filter((slot) => !slot.current).flatMap((slot) => (slot.exemptions ?? []).map((item) => ({ ...item, belt: slot.name })))
export const currentSlot = (slots: ElectiveSlot[]) => slots.find((slot) => slot.current)
export const approvedCount = (slot: ElectiveSlot) => slot.electives.filter((elective) => elective.status === 'APROBADA').length
export const pendingCount = (slots: ElectiveSlot[]) => slots.reduce((total, slot) => total + slot.electives.filter((elective) => elective.status === 'PENDIENTE').length, 0)
/** Huecos libres de un cinturón: los que pide menos los ya ocupados (aprobadas o pendientes). */
export const freeSlots = (slot: ElectiveSlot) => Math.max(0, slot.required - slot.electives.length)

const dayFormatter = new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Europe/Madrid' })
export const formatRequestDay = (value: string) => dayFormatter.format(new Date(`${value}T12:00:00`))

/** Avisa al menú de que han cambiado los avisos (p. ej. al aceptar o rechazar una petición) para que no espere a la próxima comprobación. */
export const noticesChangedEvent = 'wushu:notices-changed'
export const notifyNoticesChanged = () => window.dispatchEvent(new Event(noticesChangedEvent))
