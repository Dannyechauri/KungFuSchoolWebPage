import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { installDemoApi, setDemoRole, type DemoRole } from './demoApi'
import type { ElectiveCandidate, ElectiveSlot, PendingElectiveRequest } from '../features/students/electivesApi'

// La demo pública, con sus datos grabados: que lo nuevo de la v1.1 se pueda probar de verdad.
const call = async <T>(path: string, method = 'GET', body?: unknown) => {
  const response = await window.fetch(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })
  expect(response.status, `${method} ${path}`).toBeLessThan(300)
  return await response.json() as T
}
const enter = async (role: DemoRole) => { setDemoRole(role); return call<{ studentId: number }>('/api/auth/login', 'POST', {}) }
const gaps = (slots: ElectiveSlot[]) => slots.filter((slot) => slot.electives.length < slot.required)

describe('demo', () => {
  beforeAll(() => { window.fetch = (async () => new Response('{}')) as typeof window.fetch })
  beforeEach(() => { sessionStorage.clear() })

  it('la alumna pide su optativa, el admin la acepta y ella la ve en su currículum', async () => {
    await installDemoApi()
    const { studentId } = await enter('USER')
    const slot = gaps(await call<ElectiveSlot[]>('/api/me/electives'))[0]!
    expect(slot.exemptions).toHaveLength(1)
    const [form] = await call<ElectiveCandidate[]>(`/api/me/electives/candidates?gradeId=${slot.gradeId}`)
    await call('/api/me/electives', 'POST', { gradeId: slot.gradeId, formId: form!.formId })

    await enter('ADMIN')
    const pending = await call<PendingElectiveRequest[]>('/api/database/electives/pending')
    expect(pending.some((item) => item.studentId === studentId && item.form === form!.name)).toBe(true)
    await call(`/api/database/students/${studentId}/electives/${form!.formId}/approve`, 'POST')
    expect(await call('/api/database/electives/pending')).toHaveLength(pending.length - 1)

    await enter('USER')
    expect(gaps(await call<ElectiveSlot[]>('/api/me/electives'))).toHaveLength(0)
    expect(await call('/api/me/curriculum-notice')).toEqual({ complete: true })
    expect((await call<{ knownForms: { name: string }[] }>('/api/me/profile')).knownForms.map((item) => item.name)).toContain(form!.name)
  })

  it('eximir de la obligatoria que falta y poner una sustituta que ya sabe deja al alumno listo para examen', async () => {
    await installDemoApi()
    await enter('ADMIN')
    const students = await call<{ id_alumno: string; nombre: string }[]>('/api/database/tables/alumnos/rows?limit=500')
    const id = students.find((row) => row.nombre === 'Iris Soler')!.id_alumno
    const ready = async () => (await call<{ id_alumno: string }[]>('/api/database/students/exam-ready')).some((row) => row.id_alumno === id)
    expect(await ready()).toBe(false)
    const slot = (await call<ElectiveSlot[]>(`/api/database/students/${id}/electives`)).find((item) => item.current)!
    const done = new Set((await call<{ id_forma: string; porcentaje: number }[]>(`/api/database/students/${id}/learning-forms`)).filter((row) => row.porcentaje === 100).map((row) => row.id_forma))
    const missing = (await call<{ id_grado: string; id_forma: string; es_opcional: boolean }[]>('/api/database/tables/grado_forma/rows?limit=500')).filter((row) => Number(row.id_grado) === slot.gradeId && !row.es_opcional && !done.has(row.id_forma))
    expect(missing).toHaveLength(1)
    const substitute = (await call<ElectiveCandidate[]>(`/api/database/students/${id}/electives/candidates?gradeId=${slot.gradeId}`))[0]!
    expect(substitute.known).toBe(true)
    await call(`/api/database/students/${id}/exemptions`, 'POST', { gradeId: slot.gradeId, formId: Number(missing[0]!.id_forma), substituteFormId: substitute.formId })
    expect(await ready()).toBe(true)
    // Con los mismos datos que envía el servidor: la ficha pinta lo que llega.
    const exempted = (await call<ElectiveSlot[]>(`/api/database/students/${id}/electives`)).find((item) => item.current)!
    expect(Object.keys(exempted.exemptions![0]!)).toEqual(['formId', 'name', 'style'])
    expect(exempted.electives.every((item) => !('belt' in item))).toBe(true)
  })

  it('una forma añadida por error se puede quitar del currículum', async () => {
    await installDemoApi()
    const { studentId } = await enter('USER')
    const known = async () => (await call<{ knownForms: { id: number; belt: { kind: string } | null }[] }>('/api/me/profile')).knownForms
    const elective = (await known()).find((form) => form.belt?.kind === 'optativa')!
    const free = gaps(await call<ElectiveSlot[]>('/api/me/electives')).length
    await enter('ADMIN')
    await call(`/api/database/students/${studentId}/known-forms/${elective.id}`, 'DELETE')
    expect((await call<{ id_forma: string }[]>(`/api/database/students/${studentId}/known-forms`)).some((row) => Number(row.id_forma) === elective.id)).toBe(false)
    // Una suelta entra con el cinturón que le toca por su estilo, como en el servidor.
    const [mandatory] = (await call<{ id_forma: string; id_grado: string; es_opcional: boolean }[]>('/api/database/tables/grado_forma/rows?limit=500')).filter((row) => row.id_grado === '8' && !row.es_opcional)
    await call(`/api/database/students/${studentId}/known-forms`, 'POST', { formIds: [mandatory!.id_forma], learnedOn: '2026-12-26' })
    expect((await call<{ id_forma: string; cinturon_id: string; cinturon_tipo: string }[]>(`/api/database/students/${studentId}/known-forms`)).find((row) => row.id_forma === mandatory!.id_forma)).toMatchObject({ cinturon_id: '8', cinturon_tipo: 'obligatoria' })
    await enter('USER')
    expect((await known()).some((form) => form.id === elective.id)).toBe(false)
    expect(gaps(await call<ElectiveSlot[]>('/api/me/electives')).length).toBeGreaterThanOrEqual(free)
  })

  it('el admin añade una opcional, la alumna la avanza y, al darla por sabida, pasa al currículum sin cinturón', async () => {
    await installDemoApi()
    const { studentId } = await enter('USER')
    type Mine = { gradeForms: { id: number; optional: boolean; elective: boolean; learning: { percent: number } | null }[]; knownForms: { id: number; belt: unknown }[] }
    const optional = async () => (await call<Mine>('/api/me/profile')).gradeForms.filter((form) => form.optional && !form.elective)
    const before = await optional()
    expect(before.map((form) => form.learning?.percent)).toEqual([40])

    await enter('ADMIN')
    const base = `/api/database/students/${studentId}`
    const learning = () => call<{ id_forma: string; porcentaje: number; opcional: boolean }[]>(`${base}/learning-forms`)
    const taken = new Set([...await learning(), ...await call<{ id_forma: string }[]>(`${base}/known-forms`), ...await call<{ id_forma: string }[]>('/api/database/tables/grado_forma/rows?limit=500')].map((row) => row.id_forma))
    const form = (await call<{ id_forma: string }[]>('/api/database/tables/formas/rows?limit=500')).find((row) => !taken.has(row.id_forma))!
    await call(`${base}/learning-forms`, 'POST', { formIds: [form.id_forma] })
    expect((await learning()).find((row) => row.id_forma === form.id_forma)).toMatchObject({ porcentaje: 0, opcional: true })

    await enter('USER')
    expect(await optional()).toHaveLength(2)
    await call(`/api/me/forms/${form.id_forma}/progress`, 'PUT', { percent: 75 })
    await enter('ADMIN')
    expect((await learning()).find((row) => row.id_forma === form.id_forma)).toMatchObject({ porcentaje: 75, opcional: true })
    await call(`${base}/known-forms`, 'POST', { formIds: [form.id_forma], learnedOn: '2026-12-26' })
    await call(`${base}/learning-forms/${before[0]!.id}`, 'DELETE')

    await enter('USER')
    expect(await optional()).toHaveLength(0)
    expect((await call<Mine>('/api/me/profile')).knownForms.find((item) => String(item.id) === form.id_forma)).toMatchObject({ belt: null })
  })

  it('las traducciones, el instructor que falta y las formas de un cinturón cambian mientras se mira', async () => {
    await installDemoApi()
    await enter('ADMIN')
    type Text = { original: string; text: string | null }
    const waiting = (await call<Text[]>('/api/database/translations/ca')).filter((item) => item.text === null)
    expect(waiting).toHaveLength(1)
    await call('/api/database/translations/ca', 'PUT', { changes: [{ original: waiting[0]!.original, text: 'Prova' }] })

    const missing = await call<{ rules: { id_horario_recurrente: string }[] }>('/api/database/classes/without-instructor')
    expect(missing.rules.length).toBeGreaterThan(0)
    const [teacher] = await call<{ id_instructor: string }[]>('/api/calendar/instructors')
    await call(`/api/calendar/recurring-rules/${missing.rules[0]!.id_horario_recurrente}`, 'PATCH', { instructorId: Number(teacher!.id_instructor) })
    expect((await call<typeof missing>('/api/database/classes/without-instructor')).rules).toHaveLength(missing.rules.length - 1)

    const rows = await call<{ id_grado: string; id_forma: string }[]>('/api/database/tables/grado_forma/rows?limit=500')
    await call(`/api/database/tables/grado_forma/rows/${rows[0]!.id_grado}%2C${rows[0]!.id_forma}`, 'DELETE')
    expect(await call('/api/database/tables/grado_forma/rows?limit=500')).not.toContainEqual(rows[0])

    await enter('USER')
    expect((await call<Record<string, string>>('/api/me/translations/ca'))[waiting[0]!.original]).toBe('Prova')
  })

  it('quien no es wushu no recibe cinturón y ve otras clases reducidas a título y hora', async () => {
    await installDemoApi()
    await enter('NOWUSHU')
    expect((await call<{ grade: unknown }>('/api/me/profile')).grade).toBeNull()
    const events = await call<{ restringida?: boolean }[]>('/api/calendar/events?from=2000-01-01T00:00:00&to=2100-01-01T00:00:00')
    expect(events.some((event) => event.restringida)).toBe(true)
    expect(events.some((event) => !event.restringida)).toBe(true)
  })
})
