// Demo estática: responde a la web sin servidor, con las respuestas grabadas de la base de
// demostración (datos inventados, ver scripts/demo/grabar.mjs). Solo se carga en el modo demo.
//
// - Iniciar sesión acepta cualquier correo y contraseña; se entra con el perfil elegido en el
//   login. Para cambiar de perfil: cerrar sesión y elegir otro.
// - Las fechas se mueven por semanas enteras para que la demo siempre parezca «de esta semana».
// - Apuntarse, cerrar avisos, el avance, las optativas, las exenciones, las traducciones, elegir
//   instructor y editar filas funcionan mientras se mira; al recargar vuelve a empezar. Lo de las
//   optativas y las traducciones se mantiene al cambiar de perfil. El resto se acepta pero no se guarda.

import type { SchoolText } from '../features/management/translationsApi'
import type { ElectiveCandidate, ElectiveSlot } from '../features/students/electivesApi'
import { applyStudentChange, electiveCandidates, formInfo, tableRows, type Entry, type StudentChange } from './studentChanges'

export type DemoRole = 'USER' | 'NOWUSHU' | 'INSTRUCTOR' | 'ADMIN'
type Fixture = { recordedOn: string; responses: Record<string, Entry> }
type DemoEvent = {
  id_curso_agendado: string | number
  id_sala: string | number | null
  id_horario_recurrente: string | number | null
  fecha_hora: string
  fecha_hora_fin: string
  mi_participacion: { rol: string; serie: boolean } | null
  serie_conocida?: boolean
  asistentes: { alumnos: number; instructores: number } | null
  completo: boolean
  limite_participantes: number | null
  id_curso?: unknown
  id_instructor?: unknown
  instructor_nombre?: string
  sin_instructor?: boolean
  visibilidad?: string
}

const roleKey = 'wushu-demo:rol'
const sessionKey = 'wushu-demo:sesion'

function readStorage(key: string) {
  try { return sessionStorage.getItem(key) } catch { return null }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, value)
  } catch { /* sin almacenamiento: la demo funciona igual hasta recargar */ }
}

export function demoRole(): DemoRole {
  const stored = readStorage(roleKey)
  return stored === 'NOWUSHU' || stored === 'INSTRUCTOR' || stored === 'ADMIN' ? stored : 'USER'
}

/** Perfil con el que se entrará al iniciar sesión (lo elige el selector del login). */
export function setDemoRole(role: DemoRole) {
  writeStorage(roleKey, role)
}

export function isDemoLoggedIn() {
  return readStorage(sessionKey) === '1'
}

// Fechas: se mueven por semanas enteras (mismo día de la semana) desde el día de la grabación.
const dateKeys = new Set(['fecha_hora', 'fecha_hora_fin', 'fecha_recurrencia', 'fecha_inicio', 'fecha_fin'])

function shiftDate(value: string, days: number) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(.*)$/u.exec(value)
  if (!match) return value
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days))
  return `${date.toISOString().slice(0, 10)}${match[4]}`
}

function shiftDates(value: unknown, days: number): unknown {
  if (Array.isArray(value)) return value.map((item) => shiftDates(item, days))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      dateKeys.has(key) && typeof item === 'string' ? shiftDate(item, days) : shiftDates(item, days),
    ]))
  }
  return value
}

function weeksSince(recordedOn: string) {
  const [year, month, day] = recordedOn.split('-').map(Number)
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((today - Date.UTC(year!, month! - 1, day!)) / 86_400_000)
  return Math.round(days / 7) * 7
}

const json = (status: number, body: unknown) => new Response(body === undefined ? null : JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
})

function overlaps(event: DemoEvent, from: string, to: string) {
  return event.fecha_hora <= to && event.fecha_hora_fin >= from
}

/** Instala la demo: a partir de aquí, toda llamada a /api la responde la propia página. */
export async function installDemoApi() {
  const loaders: Record<DemoRole, () => Promise<{ default: Fixture }>> = {
    USER: () => import('./fixtures/user.json') as Promise<{ default: Fixture }>,
    NOWUSHU: () => import('./fixtures/nowushu.json') as Promise<{ default: Fixture }>,
    INSTRUCTOR: () => import('./fixtures/instructor.json') as Promise<{ default: Fixture }>,
    ADMIN: () => import('./fixtures/admin.json') as Promise<{ default: Fixture }>,
  }
  // Los datos del perfil se cargan al iniciar sesión (y al recargar, si ya había sesión).
  let responses: Record<string, Entry> = {}
  let events: DemoEvent[] = []
  let me: unknown = null
  // Lo que se cambia con un perfil y tiene que verse también con los demás.
  const studentChanges: StudentChange[] = []
  const translated = new Map<string, string | null>()
  async function load(role: DemoRole) {
    // Una copia nueva cada vez: los cambios apuntados se repiten sobre los datos grabados, sin duplicarse.
    const fixture = structuredClone((await loaders[role]()).default)
    responses = shiftDates(fixture.responses, weeksSince(fixture.recordedOn)) as Record<string, Entry>
    events = (responses.__events__?.body ?? []) as DemoEvent[]
    me = responses['/api/auth/me']?.body
    for (const change of studentChanges) applyStudentChange(responses, structuredClone(change))
    translate([...translated])
  }
  function change(value: StudentChange) {
    studentChanges.push(value)
    applyStudentChange(responses, structuredClone(value))
  }
  function translate(changes: [string, string | null][]) {
    const texts = responses['/api/database/translations/ca']?.body
    const mine = responses['/api/me/translations/ca']?.body as Record<string, string> | undefined
    for (const [original, text] of changes) {
      if (Array.isArray(texts)) for (const item of texts as SchoolText[]) if (item.original === original) item.text = text
      if (mine && text) mine[original] = text
      else if (mine) delete mine[original]
    }
  }
  if (isDemoLoggedIn()) await load(demoRole())

  const list = (path: string) => (responses[path]?.body ?? []) as { id_aviso?: unknown; id?: unknown }[]
  const removeFrom = (path: string, id: string, field: 'id_aviso' | 'id' = 'id_aviso') => {
    const entry = responses[path]
    if (entry && Array.isArray(entry.body)) entry.body = entry.body.filter((item: Record<string, unknown>) => String(item[field]) !== id)
  }

  function participation(id: string, method: string, url: URL, body: Record<string, unknown>) {
    const target = events.find((event) => String(event.id_curso_agendado) === id)
    if (!target) return json(404, { message: 'No se encontró la clase.' })
    const series = method === 'POST' ? body.scope === 'series' : url.searchParams.get('scope') === 'series'
    const affected = series && target.id_horario_recurrente !== null
      ? events.filter((event) => String(event.id_horario_recurrente) === String(target.id_horario_recurrente) && event.fecha_hora >= target.fecha_hora)
      : [target]
    for (const event of affected) {
      const before = event.mi_participacion
      if (method === 'POST') {
        event.mi_participacion = { rol: String(body.role ?? 'ALUMNO'), serie: series }
        if (!before && event.asistentes) event.asistentes.alumnos += 1
      } else if (before) {
        event.mi_participacion = null
        if (event.asistentes) event.asistentes.alumnos = Math.max(0, event.asistentes.alumnos - 1)
      }
      if (target.id_horario_recurrente !== null && String(event.id_horario_recurrente) === String(target.id_horario_recurrente)) event.serie_conocida = true
    }
    for (const event of events) {
      if (target.id_horario_recurrente !== null && String(event.id_horario_recurrente) === String(target.id_horario_recurrente)) event.serie_conocida = true
    }
    return method === 'POST'
      ? json(200, { joined: affected.map((event) => event.id_curso_agendado), skipped: [] })
      : json(200, { scope: series ? 'series' : 'occurrence', removed: affected.length })
  }

  function formProgress(studentId: string, formId: string, method: string, body: Record<string, unknown>) {
    change({ kind: 'progress', studentId, formId: Number(formId), percent: method === 'DELETE' ? null : Number(body.percent ?? 0) })
    return json(200, { formId: Number(formId), percent: Number(body.percent ?? 0) })
  }

  function editRow(table: string, id: string[] | null, method: string, body: Record<string, unknown>) {
    const rows = tableRows(responses, table)
    const columns = (responses[`/api/database/tables/${table}/columns`]?.body ?? []) as { name: string; primaryKey: boolean }[]
    const keys = columns.filter((column) => column.primaryKey).map((column) => column.name)
    if (!id) {
      const row: Record<string, unknown> = { ...(keys.length === 1 ? { [keys[0]!]: String(1 + Math.max(0, ...rows.map((item) => Number(item[keys[0]!]) || 0))) } : {}), ...body }
      rows.unshift(row)
      return json(201, row)
    }
    // La clave de una fila con varias columnas llega en el orden de la tabla.
    const index = rows.findIndex((row) => keys.length === id.length && keys.every((name, position) => String(row[name]) === id[position]))
    if (method === 'DELETE') {
      if (index >= 0) rows.splice(index, 1)
      return json(200, { deleted: index >= 0 })
    }
    const row = rows[index]
    if (row && table === 'grados' && 'formas_optativas' in body) change({ kind: 'electivesPerBelt', gradeId: Number(row.id_grado), difference: Number(body.formas_optativas) - Number(row.formas_optativas) })
    if (row) Object.assign(row, body)
    // Quien sube de grado deja de estar «listo para examen».
    const ready = responses['/api/database/students/exam-ready']
    if (table === 'alumnos' && 'id_grado' in body && Array.isArray(ready?.body)) {
      ready.body = (ready.body as { id_alumno: unknown }[]).filter((item) => String(item.id_alumno) !== id[0])
    }
    return json(200, row ?? body)
  }

  function editCalendar(kind: string, id: string, body: Record<string, unknown>) {
    if (kind === 'courses') {
      const course = (responses['/api/calendar/courses']?.body as Record<string, unknown>[] | undefined ?? []).find((item) => String(item.id_curso) === id)
      if (course) Object.assign(course, body)
      for (const event of events) if (String(event.id_curso) === id && body.visibilidad) event.visibilidad = String(body.visibilidad)
      return json(200, course ?? body)
    }
    // De una clase o un horario, en la demo solo se aplica el cambio de instructor.
    const teacher = (responses['/api/calendar/instructors']?.body as { id_instructor: unknown; nombre: string }[] | undefined ?? []).find((item) => String(item.id_instructor) === String(body.instructorId))
    if (teacher) {
      const now = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Europe/Madrid' }).format(new Date()).replace(' ', 'T')
      const rules = (kind === 'recurring-rules' ? responses['/api/calendar/recurring-rules']?.body ?? [] : []) as Record<string, unknown>[]
      const affected = kind === 'events' ? events.filter((event) => String(event.id_curso_agendado) === id) : events.filter((event) => String(event.id_horario_recurrente) === id && event.fecha_hora > now)
      for (const item of [...affected, ...rules.filter((rule) => String(rule.id_horario_recurrente) === id)]) Object.assign(item, { id_instructor: teacher.id_instructor, instructor_nombre: teacher.nombre, sin_instructor: false })
      const missing = responses['/api/database/classes/without-instructor']?.body as { sessions: Record<string, unknown>[]; rules: Record<string, unknown>[] } | undefined
      if (missing) {
        const column = kind === 'events' ? 'id_curso_agendado' : 'id_horario_recurrente'
        missing.sessions = missing.sessions.filter((item) => String(item[column]) !== id)
        if (kind !== 'events') missing.rules = missing.rules.filter((item) => String(item[column]) !== id)
      }
    }
    return json(200, body)
  }

  async function handle(method: string, url: URL, rawBody: unknown): Promise<Response> {
    const path = url.pathname
    const body = (typeof rawBody === 'string' && rawBody ? JSON.parse(rawBody) : {}) as Record<string, unknown>

    if (path === '/api/auth/login') { await load(demoRole()); writeStorage(sessionKey, '1'); window.location.hash = '#/'; return json(200, me) }
    if (path === '/api/auth/logout') { writeStorage(sessionKey, null); return json(200, {}) }
    if (path === '/api/auth/me') return isDemoLoggedIn() ? json(200, me) : json(401, { message: 'Inicie sesión para continuar' })
    if (!isDemoLoggedIn()) return json(401, { message: 'Inicie sesión para continuar' })

    if (method === 'GET' && path === '/api/calendar/events') {
      const from = url.searchParams.get('from') ?? ''
      const to = url.searchParams.get('to') ?? '9999'
      const roomId = url.searchParams.get('roomId')
      return json(200, events.filter((event) => overlaps(event, from, to) && (!roomId || String(event.id_sala) === roomId)))
    }
    const eventMatch = /^\/api\/calendar\/events\/([^/]+)\/participation$/u.exec(path)
    if (eventMatch && (method === 'POST' || method === 'DELETE')) return participation(eventMatch[1]!, method, url, body)
    if (method === 'GET' && /^\/api\/calendar\/events\/[^/]+\/participants$/u.test(path)) return json(200, responses[path]?.body ?? [])

    const ack = /^\/api\/(calendar\/cancellation-notifications|me\/promotions)\/([^/]+)\/acknowledge$/u.exec(path)
    if (ack) { removeFrom(`/api/${ack[1]}`, ack[2]!); return json(200, {}) }
    const notice = /^\/api\/calendar\/event-(notifications|requests)\/([^/]+)\/(acknowledge|respond)$/u.exec(path)
    if (notice) {
      const entry = responses['/api/calendar/event-notifications']
      const notices = entry?.body as { requests: { id_aviso?: unknown; id_invitacion?: unknown }[]; responses: { id_aviso?: unknown }[] } | undefined
      if (notices) {
        notices.requests = notices.requests.filter((item) => String(item.id_invitacion ?? item.id_aviso) !== notice[2])
        notices.responses = notices.responses.filter((item) => String(item.id_aviso) !== notice[2])
      }
      return json(200, {})
    }
    const student = /^\/api\/database\/students\/([^/]+)\/(known-forms|learning-forms|exemptions|electives)(?:\/([^/]+))?(\/approve)?$/u.exec(path)
    if (student) {
      const [, studentId = '', part, last] = student
      if (method === 'POST' && part === 'known-forms') {
        const known = new Set((responses[path]?.body as { id_forma: unknown }[] | undefined ?? []).map((row) => String(row.id_forma)))
        const formIds = (body.formIds as unknown[] ?? []).map(String)
        change({ kind: 'known', studentId, forms: formIds.map((id) => formInfo(responses, Number(id))), learnedOn: String(body.learnedOn) })
        return json(200, { added: formIds.filter((id) => !known.has(id)), alreadyKnown: formIds.filter((id) => known.has(id)) })
      }
      if (method === 'POST' && part === 'learning-forms') {
        const formIds = (body.formIds as unknown[] ?? []).map(String)
        change({ kind: 'learn', studentId, forms: formIds.map((id) => formInfo(responses, Number(id))) })
        return json(200, { added: formIds })
      }
      if (method === 'DELETE' && part === 'learning-forms') { change({ kind: 'unlearn', studentId, formId: Number(last) }); return json(200, { formId: Number(last), removed: true }) }
      if (method === 'DELETE' && part === 'known-forms') {
        const slots = (responses[`/api/database/students/${studentId}/electives`]?.body ?? []) as ElectiveSlot[]
        const freed = slots.find((slot) => !slot.current && slot.electives.some((item) => item.formId === Number(last)))
        change({ kind: 'forget', studentId, formId: Number(last) })
        return json(200, { formId: Number(last), removed: true, freedGradeId: freed?.gradeId ?? null })
      }
      if (method === 'POST' && part === 'exemptions') {
        change({ kind: 'exempt', studentId, gradeId: Number(body.gradeId), form: formInfo(responses, Number(body.formId)), substitute: body.substituteFormId === null ? null : formInfo(responses, Number(body.substituteFormId)) })
        return json(200, body)
      }
      if (part === 'electives' && last === 'candidates') return json(200, electiveCandidates(responses, studentId, Number(url.searchParams.get('gradeId'))))
      if (part === 'electives' && method === 'POST') {
        change(last ? { kind: 'approve', studentId, formId: Number(last) } : { kind: 'elective', studentId, gradeId: Number(body.gradeId), form: formInfo(responses, Number(body.formId)), status: 'APROBADA' })
        return json(200, body)
      }
      if (part === 'electives' && method === 'DELETE') { change({ kind: 'remove', studentId, formId: Number(last) }); return json(200, {}) }
    }
    // El propio alumno: elegir y pedir una optativa.
    if (path === '/api/me/electives/candidates' || (path === '/api/me/electives' && method === 'POST')) {
      const gradeId = Number(url.searchParams.get('gradeId') ?? body.gradeId)
      const taken = new Set((responses['/api/me/electives']?.body as { electives: { formId: number }[] }[] | undefined ?? []).flatMap((slot) => slot.electives.map((item) => item.formId)))
      const candidates = (responses[`/api/me/electives/candidates?gradeId=${gradeId}`]?.body as ElectiveCandidate[] | undefined ?? []).filter((item) => !taken.has(item.formId))
      if (method === 'GET') return json(200, candidates)
      const form = candidates.find((item) => item.formId === Number(body.formId))
      if (!form) return json(409, { message: 'Esa forma ya es optativa en otro cinturón de este alumno.' })
      change({ kind: 'elective', studentId: String((me as { studentId: number }).studentId), gradeId, form: { formId: form.formId, name: form.name, style: form.style }, status: 'PENDIENTE' })
      return json(201, { gradeId, formId: form.formId, status: 'PENDIENTE' })
    }
    if (path === '/api/me/curriculum-notice/acknowledge') { responses['/api/me/curriculum-notice'] = { status: 200, body: { complete: false } }; return json(200, { acknowledged: true }) }
    if (path === '/api/database/translations/ca' && method === 'PUT') {
      const changes = (body.changes as { original: string; text: string | null }[]).map((item): [string, string | null] => [item.original, item.text?.trim() || null])
      for (const [original, text] of changes) translated.set(original, text)
      translate(changes)
      return json(200, { saved: changes.length })
    }
    // Cambiar una clase, un horario habitual o un curso.
    const calendarEdit = /^\/api\/calendar\/(events|recurring-rules|courses)\/([^/]+)$/u.exec(path)
    if (calendarEdit && method === 'PATCH') return editCalendar(calendarEdit[1]!, calendarEdit[2]!, body)
    const progress = /^\/api\/(?:me|database\/students\/([^/]+))\/forms\/([^/]+)\/progress$/u.exec(path)
    if (progress) return formProgress(progress[1] ?? String((me as { studentId: number }).studentId), progress[2]!, method, body)

    // Crear, editar o borrar una fila (alumnos, formas de un grado…): se aplica a la copia en memoria.
    const rowEdit = /^\/api\/database\/tables\/([a-z_]+)\/rows(?:\/([^/]+))?$/u.exec(path)
    if (rowEdit && method !== 'GET') return editRow(rowEdit[1]!, rowEdit[2] ? decodeURIComponent(rowEdit[2]).split(',') : null, method, body)

    if (method === 'GET') {
      const entry = responses[`${path}${url.search}`] ?? responses[path] ?? responses[`${path}?limit=500`]
      if (entry) return json(entry.status, entry.body)
      if (list(path)) return json(404, { message: 'Esta parte no está en la demo.' })
    }
    // Crear, editar o borrar: en la demo se acepta pero no se guarda.
    return json(200, Object.keys(body).length ? body : {})
  }

  const originalFetch = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(href, window.location.href)
    if (!url.pathname.startsWith('/api/')) return originalFetch(input, init)
    await new Promise((resolve) => setTimeout(resolve, 120))
    return handle((init?.method ?? 'GET').toUpperCase(), url, init?.body)
  }
}
