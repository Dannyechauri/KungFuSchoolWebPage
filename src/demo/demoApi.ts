// Demo estática: responde a la web sin servidor, con las respuestas grabadas de la base de
// demostración (datos inventados, ver scripts/demo/grabar.mjs). Solo se carga en el modo demo.
//
// - Iniciar sesión acepta cualquier correo y contraseña; se entra con el perfil elegido en el
//   login (Alumno, Instructor o Admin). Para cambiar de perfil: cerrar sesión y elegir otro.
// - Las fechas se mueven por semanas enteras para que la demo siempre parezca «de esta semana».
// - Apuntarse, «No puedo ir», cerrar avisos y cambiar el avance funcionan mientras se mira;
//   al recargar vuelve a empezar. El resto de cambios se aceptan pero no se guardan.

export type DemoRole = 'USER' | 'INSTRUCTOR' | 'ADMIN'
type Entry = { status: number; body: unknown }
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
  return stored === 'INSTRUCTOR' || stored === 'ADMIN' ? stored : 'USER'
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
    INSTRUCTOR: () => import('./fixtures/instructor.json') as Promise<{ default: Fixture }>,
    ADMIN: () => import('./fixtures/admin.json') as Promise<{ default: Fixture }>,
  }
  // Los datos del perfil se cargan al iniciar sesión (y al recargar, si ya había sesión).
  let responses: Record<string, Entry> = {}
  let events: DemoEvent[] = []
  let me: unknown = null
  async function load(role: DemoRole) {
    const fixture = (await loaders[role]()).default
    responses = shiftDates(fixture.responses, weeksSince(fixture.recordedOn)) as Record<string, Entry>
    events = (responses.__events__?.body ?? []) as DemoEvent[]
    me = responses['/api/auth/me']?.body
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

  function formProgress(formId: string, method: string, body: Record<string, unknown>) {
    const profile = responses['/api/me/profile']?.body as { gradeForms?: { id: unknown; learning: unknown }[] } | undefined
    const form = profile?.gradeForms?.find((item) => String(item.id) === formId)
    if (form) form.learning = method === 'DELETE' ? null : { percent: Number(body.percent ?? 0), updatedOn: new Date().toISOString().slice(0, 10) }
    return json(200, { formId: Number(formId), percent: Number(body.percent ?? 0) })
  }

  async function handle(method: string, url: URL, rawBody: unknown): Promise<Response> {
    const path = url.pathname
    const body = (typeof rawBody === 'string' && rawBody ? JSON.parse(rawBody) : {}) as Record<string, unknown>

    if (path === '/api/auth/login') { await load(demoRole()); writeStorage(sessionKey, '1'); return json(200, me) }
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
    // Añadir formas sabidas (admin): pasan a «Ya sabe».
    const knownForms = /^\/api\/database\/students\/([^/]+)\/known-forms$/u.exec(path)
    if (knownForms && method === 'POST') {
      const studentId = knownForms[1]!
      const formIds = (body.formIds as unknown[] ?? []).map(String)
      const forms = (responses['/api/database/tables/formas/rows?limit=500']?.body ?? []) as { id_forma: unknown; nombre: string; id_estilo: unknown }[]
      const styles = (responses['/api/database/tables/estilos/rows?limit=500']?.body ?? []) as { id_estilo: unknown; nombre: string }[]
      const knownPath = `/api/database/students/${studentId}/known-forms`
      const known = (responses[knownPath] ??= { status: 200, body: [] }).body as { id_forma: string }[]
      const added = formIds.filter((id) => !known.some((row) => String(row.id_forma) === id))
      for (const id of added) {
        const form = forms.find((row) => String(row.id_forma) === id)
        known.push({ id_forma: id, fecha_aprendida: String(body.learnedOn), nombre: form?.nombre ?? 'Forma', id_estilo: String(form?.id_estilo ?? ''), estilo: styles.find((row) => String(row.id_estilo) === String(form?.id_estilo))?.nombre ?? '' } as { id_forma: string })
      }
      const learningPath = `/api/database/students/${studentId}/learning-forms`
      if (Array.isArray(responses[learningPath]?.body)) responses[learningPath]!.body = (responses[learningPath]!.body as { id_forma: unknown }[]).filter((row) => !formIds.includes(String(row.id_forma)))
      return json(200, { added, alreadyKnown: formIds.filter((id) => !added.includes(id)) })
    }
    const progress = /^\/api\/me\/forms\/([^/]+)\/progress$/u.exec(path)
    if (progress) return formProgress(progress[1]!, method, body)

    // Editar una fila (p. ej. datos de un alumno o subirle de grado): se aplica a la copia en memoria.
    // Quien sube de grado deja de estar «listo para examen».
    const rowEdit = /^\/api\/database\/tables\/([a-z_]+)\/rows\/([^/]+)$/u.exec(path)
    if (rowEdit && method === 'PUT') {
      const rows = responses[`/api/database/tables/${rowEdit[1]}/rows?limit=500`]?.body
      const row = Array.isArray(rows) ? (rows as Record<string, unknown>[]).find((item) => String(Object.values(item)[0]) === rowEdit[2]) : undefined
      if (row) Object.assign(row, body)
      const ready = responses['/api/database/students/exam-ready']
      if (rowEdit[1] === 'alumnos' && 'id_grado' in body && Array.isArray(ready?.body)) {
        ready.body = (ready.body as { id_alumno: unknown }[]).filter((item) => String(item.id_alumno) !== rowEdit[2])
      }
      return json(200, row ?? body)
    }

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
