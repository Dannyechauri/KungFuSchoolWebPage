#!/usr/bin/env node
// Graba las respuestas del backend para la demo estática (src/demo/fixtures/*.json).
//
// Usa SOLO la base de demostración (kungfu_school_dev, datos inventados): nunca la real.
// Requiere el backend en marcha contra esa base y las credenciales de las cuentas de
// demostración en variables de entorno (no se guardan en el repo):
//
//   DEMO_API=http://127.0.0.1:8081 \
//   DEMO_USER_EMAIL=… DEMO_USER_PASSWORD=… \
//   DEMO_NOWUSHU_EMAIL=… DEMO_NOWUSHU_PASSWORD=… \
//   DEMO_INSTRUCTOR_EMAIL=… DEMO_INSTRUCTOR_PASSWORD=… \
//   DEMO_ADMIN_EMAIL=… DEMO_ADMIN_PASSWORD=… \
//   node scripts/demo/grabar.mjs
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const api = process.env.DEMO_API ?? 'http://127.0.0.1:8081'
const outDir = join(dirname(fileURLToPath(import.meta.url)), '../../src/demo/fixtures')
const roles = ['USER', 'NOWUSHU', 'INSTRUCTOR', 'ADMIN']

const pad = (value) => String(value).padStart(2, '0')
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const addDays = (days) => { const date = new Date(); date.setDate(date.getDate() + days); return date }

async function session(role) {
  const email = process.env[`DEMO_${role}_EMAIL`]
  const password = process.env[`DEMO_${role}_PASSWORD`]
  if (!email || !password) throw new Error(`Faltan DEMO_${role}_EMAIL / DEMO_${role}_PASSWORD`)
  const login = await fetch(`${api}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
  })
  if (!login.ok) throw new Error(`Login ${role}: ${login.status}`)
  const cookie = login.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ')
  const responses = {}
  async function get(path) {
    if (path in responses) return responses[path]
    // El backend limita las consultas por minuto: si responde 429, espera lo que pide y reintenta.
    let response = await fetch(`${api}${path}`, { headers: { cookie } })
    while (response.status === 429) {
      const wait = Number(response.headers.get('retry-after') ?? 10)
      await new Promise((resolve) => setTimeout(resolve, (Number.isFinite(wait) ? wait : 10) * 1000 + 500))
      response = await fetch(`${api}${path}`, { headers: { cookie } })
    }
    const text = await response.text()
    const entry = { status: response.status, body: text ? JSON.parse(text) : null }
    responses[path] = entry
    return entry
  }
  return { get, responses }
}

for (const role of roles) {
  const { get, responses } = await session(role)
  const from = `${dateKey(addDays(-35))}T00:00:00`
  const to = `${dateKey(addDays(120))}T23:59:59`
  for (const path of [
    '/api/auth/me', '/api/calendar/rooms', '/api/calendar/courses', '/api/calendar/instructors',
    '/api/calendar/recurring-rules', '/api/calendar/cancellation-notifications', '/api/calendar/event-notifications',
    '/api/me/profile', '/api/me/promotions', '/api/me/birthdays/today', '/api/database/health', '/api/database/tables',
    '/api/database/students/exam-ready', '/api/me/exam', '/api/me/curriculum-notice', '/api/me/electives', '/api/me/translations/ca',
    '/api/database/electives/pending', '/api/database/classes/without-instructor', '/api/database/translations/ca',
  ]) await get(path)
  // Formas que puede pedir el propio alumno en cada cinturón (las de los demás las calcula la demo).
  const mySlots = responses['/api/me/electives'].body
  for (const slot of Array.isArray(mySlots) ? mySlots : []) await get(`/api/me/electives/candidates?gradeId=${slot.gradeId}`)

  // Todas las clases de -35 a +120 días (el backend admite 93 días por consulta, así que
  // van en dos tramos); la demo las filtra por fechas y sala.
  const middle = dateKey(addDays(50))
  const first = await get(`/api/calendar/events?${new URLSearchParams({ from, to: `${middle}T23:59:59` })}`)
  const second = await get(`/api/calendar/events?${new URLSearchParams({ from: `${dateKey(addDays(51))}T00:00:00`, to })}`)
  const allEvents = [...first.body, ...second.body.filter((event) => !first.body.some((seen) => seen.id_curso_agendado === event.id_curso_agendado))]
  for (const key of Object.keys(responses)) if (key.startsWith('/api/calendar/events?')) delete responses[key]
  responses.__events__ = { status: 200, body: allEvents }
  const soon = dateKey(addDays(35))
  for (const event of allEvents) {
    if (event.fecha_hora.slice(0, 10) <= soon) await get(`/api/calendar/events/${event.id_curso_agendado}/participants`)
  }

  const tables = (await get('/api/database/tables')).body
  // Además de las del listado, las que usan Alumnos y la ficha (el instructor puede leerlas).
  for (const table of new Set([...(Array.isArray(tables) ? tables : []), 'alumnos', 'grados', 'estilos', 'formas', 'grado_forma'])) {
    await get(`/api/database/tables/${table}/columns`)
    await get(`/api/database/tables/${table}/rows?limit=500`)
  }
  const students = responses['/api/database/tables/alumnos/rows?limit=500']?.body
  for (const student of Array.isArray(students) ? students : []) {
    for (const part of ['known-forms', 'learning-forms', 'electives', 'comments', ...(student.es_instructor ? ['instructor-load'] : [])]) await get(`/api/database/students/${student.id_alumno}/${part}`)
  }

  for (const instructor of role === 'ADMIN' ? responses['/api/database/tables/instructores/rows?limit=500'].body : []) await get(`/api/database/instructors/${instructor.id_instructor}/deletion-impact`)

  const limited = Object.keys(responses).filter((path) => responses[path].status === 429)
  if (limited.length) throw new Error(`${role}: respuestas 429 sin resolver (${limited.length})`)
  if (/\$2[aby]\$\d\d\$/u.test(JSON.stringify(responses))) throw new Error(`${role}: hay contraseñas en lo grabado`)
  await mkdir(outDir, { recursive: true })
  const file = join(outDir, `${role.toLowerCase()}.json`)
  await writeFile(file, JSON.stringify({ recordedOn: dateKey(new Date()), responses }))
  console.log(`${role}: ${Object.keys(responses).length} respuestas → ${file}`)
}
