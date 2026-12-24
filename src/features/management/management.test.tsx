import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CoursesPage } from './CoursesPage'
import { GradesFormsPage } from './GradesFormsPage'
import { InstructorsPage } from './InstructorsPage'
import { ManagementPage } from './ManagementPage'
import { RoomsPage } from './RoomsPage'
import { TranslationsPage } from './TranslationsPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })

type Call = { url: string; method: string; body: unknown }

function mockApi(overrides: (url: string, init?: RequestInit) => Response | undefined = () => undefined) {
  const calls: Call[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const override = overrides(url, init)
    if (override) return override
    if (init?.method && init.method !== 'GET') return json({})
    if (url.startsWith('/api/database/tables/alumnos/')) return json([{ id_alumno: 1, nombre: 'Aina', activo: true }, { id_alumno: 2, nombre: 'Biel', activo: true }, { id_alumno: 3, nombre: 'Baja', activo: false }])
    if (url === '/api/calendar/courses') {
      return json([
        { id_curso: 1, nombre: 'Clase diaria · tarde', tema: 'Kung fu', descripcion: null, tipo_curso: 'HABITUAL' },
        { id_curso: 2, nombre: 'Clase diaria · mañana', tema: 'Kung fu', descripcion: null, tipo_curso: 'HABITUAL' },
        { id_curso: 3, nombre: 'Seminario Taiji', tema: 'Taiji', descripcion: 'Fin de semana', tipo_curso: 'CURSO_ESPECIAL' },
      ])
    }
    if (url.startsWith('/api/database/tables/instructores/')) {
      return json([
        { id_instructor: 7, nombre: 'Marta Serra', activo: true, id_alumno: 20, id_estilo_especialidad: 1 },
        { id_instructor: 8, nombre: 'Pau Ferrer', activo: false, id_alumno: 21, id_estilo_especialidad: 2 },
      ])
    }
    if (url.startsWith('/api/database/tables/instructor_estilo/')) return json([{ id_instructor: 7, id_estilo: 1 }])
    if (url.startsWith('/api/database/tables/estilos/')) return json([{ id_estilo: 1, nombre: 'Shaolin Norte' }, { id_estilo: 2, nombre: 'Taiji' }])
    if (url.startsWith('/api/database/tables/grados/')) {
      return json([
        { id_grado: 11, nombre: 'Cinturón amarillo', color_cinturon: 'Amarillo', id_estilo: 1, orden_grado: 2 },
        { id_grado: 10, nombre: 'Cinturón blanco', color_cinturon: 'Blanco', id_estilo: 1, orden_grado: 1 },
      ])
    }
    if (url.startsWith('/api/database/tables/formas/')) {
      return json([
        { id_forma: 100, nombre: 'Tan Tui', id_estilo: 1, descripcion: null },
        { id_forma: 101, nombre: 'Lian Bu Quan', id_estilo: 1, descripcion: null },
        { id_forma: 102, nombre: 'Gong Li Quan', id_estilo: 1, descripcion: null },
        { id_forma: 200, nombre: 'Forma 24', id_estilo: 2, descripcion: null },
      ])
    }
    if (url.startsWith('/api/database/tables/grado_forma/')) return json([{ id_grado: 10, id_forma: 100, es_opcional: false }, { id_grado: 10, id_forma: 101, es_opcional: true }])
    if (url === '/api/calendar/rooms') return json([{ id_sala: 1, nombre: 'Sala principal', activo: true }, { id_sala: 2, nombre: 'Patio', activo: false }])
    if (/\/api\/database\/students\/\d+\/instructor-load$/u.test(url)) return json({ instructorId: 7, futureSessions: 3, activeRules: 1 })
    if (url === '/api/database/students/exam-ready') return json([{ id_alumno: '1', alumno: 'Aina', grado: 'Cinturón blanco', id_grado_siguiente: '2', grado_siguiente: 'Cinturón amarillo', formas: 3 }])
    return json([])
  }))
  return calls
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/gestion" element={<ManagementPage />} />
        <Route path="/gestion/cursos" element={<CoursesPage />} />
        <Route path="/gestion/salas" element={<RoomsPage />} />
        <Route path="/gestion/instructores" element={<InstructorsPage />} />
        <Route path="/gestion/grados" element={<GradesFormsPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Gestión por tareas (C2)', () => {
  it('Traducciones: enseña lo pendiente, permite decir que es igual y guarda varias a la vez', async () => {
    let texts = [
      { section: 'cinturones', field: 'nombre', original: 'Cinturón Verde', text: 'Cinturó Verd' },
      { section: 'formas', field: 'nombre', original: 'Lau Gar Kuen', text: null as string | null },
      { section: 'cursos', field: 'descripcion', original: 'Trae ropa cómoda.', text: null as string | null },
    ]
    const calls = mockApi((url, init) => {
      if (!url.startsWith('/api/database/translations/ca')) return undefined
      if (init?.method !== 'PUT') return json(texts)
      const { changes } = JSON.parse(String(init.body)) as { changes: { original: string; text: string | null }[] }
      texts = texts.map((item) => ({ ...item, text: changes.find((change) => change.original === item.original)?.text ?? item.text }))
      return json({ saved: changes.length })
    })
    const user = userEvent.setup()
    render(<MemoryRouter><TranslationsPage /></MemoryRouter>)

    expect(await screen.findByRole('button', { name: 'Por traducir · 2' })).toBeTruthy()
    expect(screen.queryByText('Cinturón Verde')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Es igual en catalán: Lau Gar Kuen' }))
    await user.type(screen.getByLabelText('En catalán: Trae ropa cómoda.'), 'Porta roba còmoda.')
    // Nada se guarda hasta pulsar el botón, y van juntas.
    expect(calls.some((call) => call.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Guardar 2 cambios' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('2 traducciones guardadas.'))
    expect(calls.find((call) => call.method === 'PUT')!.body).toEqual({ changes: [
      { original: 'Lau Gar Kuen', text: 'Lau Gar Kuen' }, { original: 'Trae ropa cómoda.', text: 'Porta roba còmoda.' },
    ] })
    // Sin pendientes, salen todas y se pueden corregir o vaciar.
    expect(await screen.findByRole('button', { name: 'Por traducir · 0' })).toBeTruthy()
    await user.clear(await screen.findByLabelText('En catalán: Cinturón Verde'))
    await user.click(screen.getByRole('button', { name: 'Guardar 1 cambio' }))
    await waitFor(() => expect(calls.filter((call) => call.method === 'PUT').at(-1)!.body).toEqual({ changes: [{ original: 'Cinturón Verde', text: null }] }))
  })

  it('muestra los listos para examen arriba, las tareas con su recuento y el modo avanzado aparte', async () => {
    mockApi()
    renderAt('/gestion')
    const tasks = await screen.findByRole('list', { name: 'Tareas de gestión' })
    await waitFor(() => expect(within(tasks).getByRole('link', { name: /Alumnos/u }).textContent).toContain('2 activos · 1 antiguo'))
    expect(within(tasks).getByRole('link', { name: /Instructores/u }).textContent).toContain('1 activo')
    expect(within(tasks).getByRole('link', { name: /Cursos/u }).textContent).toContain('2 habituales · 1 especial')
    expect(within(tasks).getByRole('link', { name: /Salas/u }).textContent).toContain('1 activa')
    expect(within(tasks).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/gestion/alumnos', '/gestion/instructores', '/gestion/cursos', '/gestion/salas', '/gestion/grados', '/gestion/traducciones'])
    expect(screen.getByRole('link', { name: /Modo avanzado/u }).getAttribute('href')).toBe('/datos')

    expect(screen.getByText('Listos para examen · 1')).toBeTruthy()
    const ready = screen.getByRole('link', { name: /Aina/u })
    expect(ready.textContent).toContain('Para Cinturón amarillo · 3 formas listas')
    expect(ready.getAttribute('href')).toBe('/gestion/alumnos/1')
  })

  it('Cursos: habituales y especiales por separado, editar en una hoja y crear uno nuevo', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt('/gestion/cursos')
    const list = await screen.findByRole('list', { name: 'Lista de cursos' })
    expect(within(list).getAllByRole('button').map((button) => button.textContent)).toEqual([
      expect.stringContaining('Clase diaria · mañana'), expect.stringContaining('Clase diaria · tarde'),
    ])
    await user.click(screen.getByRole('button', { name: 'Especiales · 1' }))
    expect(screen.getByRole('list', { name: 'Lista de cursos' }).textContent).toContain('Taiji · Fin de semana')

    await user.click(screen.getByRole('button', { name: /Seminario Taiji/u }))
    const sheet = screen.getByRole('dialog', { name: 'Seminario Taiji' })
    const name = within(sheet).getByLabelText('Nombre')
    await user.clear(name)
    await user.type(name, 'Seminario Taiji Chen')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.find((call) => call.method === 'PATCH')).toMatchObject({ url: '/api/calendar/courses/3', body: { nombre: 'Seminario Taiji Chen', tipo_curso: 'CURSO_ESPECIAL' } })
    expect(screen.getByRole('status').textContent).toBe('Curso actualizado.')

    // Un curso nuevo sale ya del tipo que estás mirando.
    await user.click(screen.getByRole('button', { name: '+ Nuevo curso' }))
    const create = screen.getByRole('dialog', { name: 'Nuevo curso' })
    await user.type(within(create).getByLabelText('Nombre'), 'Taller de abanico')
    await user.type(within(create).getByLabelText('Tema'), 'Armas')
    await user.click(screen.getByRole('button', { name: 'Crear curso' }))
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true))
    expect(calls.find((call) => call.method === 'POST')).toMatchObject({ url: '/api/calendar/courses', body: { nombre: 'Taller de abanico', tema: 'Armas', descripcion: null, tipo_curso: 'CURSO_ESPECIAL' } })
  })

  it('Cursos: el admin elige quién ve cada curso y la lista lo marca si no es para todos', async () => {
    const calls = mockApi((url, init) => (url === '/api/calendar/courses' && !init?.method ? json([
      { id_curso: 1, nombre: 'Clase diaria · tarde', tema: 'Kung fu', descripcion: null, tipo_curso: 'HABITUAL', visibilidad: 'WUSHU' },
      { id_curso: 2, nombre: 'Clase diaria · mañana', tema: 'Kung fu', descripcion: null, tipo_curso: 'HABITUAL', visibilidad: 'TODOS' },
    ]) : undefined))
    const user = userEvent.setup()
    renderAt('/gestion/cursos')
    const list = await screen.findByRole('list', { name: 'Lista de cursos' })
    expect(within(list).getByRole('button', { name: /tarde/u }).textContent).toContain('Solo wushu')
    expect(within(list).getByRole('button', { name: /mañana/u }).textContent).not.toContain('Todos')

    await user.click(within(list).getByRole('button', { name: /mañana/u }))
    const sheet = screen.getByRole('dialog', { name: 'Clase diaria · mañana' })
    expect((within(sheet).getByLabelText(/Quién lo ve/u) as HTMLSelectElement).value).toBe('TODOS')
    await user.selectOptions(within(sheet).getByLabelText(/Quién lo ve/u), 'NADIE')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')).toMatchObject({ url: '/api/calendar/courses/2', body: { visibilidad: 'NADIE' } }))
  })

  it('con 3 o más peticiones de optativas, el recuadro sale plegado en una línea y se despliega con un toque', async () => {
    mockApi((url, init) => (url === '/api/database/electives/pending' && !init?.method ? json(['Aina Puig', 'Biel Mas', 'Clara Prat'].map((student, index) => (
      { studentId: index + 1, student, gradeId: 10, grade: 'Cinturón blanco', formId: 200 + index, form: `Forma ${index}`, style: 'Taiji', requestedOn: '2026-12-14' }
    ))) : undefined))
    const user = userEvent.setup()
    renderAt('/gestion')
    const section = await screen.findByRole('region', { name: /Peticiones de optativas · 3/u })
    const toggle = within(section).getByRole('button', { expanded: false })
    expect(toggle.textContent).toContain('Aina, Biel y 1 más')
    expect(within(section).queryByRole('button', { name: /^Aceptar/u })).toBeNull()
    await user.click(toggle)
    expect(within(section).getAllByRole('button', { name: /^Aceptar/u })).toHaveLength(3)
  })

  it('Gestión enseña las clases sin instructor y se elige el nuevo ahí mismo (en un horario, una vez para todas)', async () => {
    let fixed = false
    const calls = mockApi((url) => {
      if (url === '/api/database/classes/without-instructor') {
        return json(fixed ? { rules: [], sessions: [] } : {
          rules: [{ id_horario_recurrente: '40', curso: 'Clase diaria · tarde', dia_semana: 1, hora_inicio: '18:30', hora_fin: '20:00', instructor_anterior: 'Pau Ferrer' }],
          sessions: [
            // Sesión del mismo horario: no se repite.
            { id_curso_agendado: '501', id_horario_recurrente: '40', curso: 'Clase diaria · tarde', fecha_hora: '2097-01-05T18:30:00', fecha_hora_fin: '2097-01-05T20:00:00', instructor_anterior: 'Pau Ferrer' },
            { id_curso_agendado: '502', id_horario_recurrente: null, curso: 'Seminario Taiji', fecha_hora: '2097-01-10T10:00:00', fecha_hora_fin: '2097-01-10T13:00:00', instructor_anterior: 'Pau Ferrer' },
          ],
        })
      }
      if (url === '/api/calendar/instructors') {
        return json([
          { id_instructor: 9, nombre: 'Laia Font', activo: true },
          { id_instructor: 8, nombre: 'Pau Ferrer', activo: false },
          { id_instructor: 7, nombre: 'Marta Serra', activo: true },
        ])
      }
      if (url === '/api/calendar/recurring-rules/40') { fixed = true; return json({ id_horario_recurrente: 40 }) }
      return undefined
    })
    const user = userEvent.setup()
    renderAt('/gestion')
    const box = await screen.findByRole('region', { name: 'Clases sin instructor · 2' })
    expect(within(box).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Cada lunes · 18:30–20:00 · era de Pau Ferrer'),
      expect.stringContaining('Seminario Taiji'),
    ])

    // Clase suelta: avisa de que le llegará como solicitud; «Cancelar» no cambia nada.
    await user.click(within(box).getByRole('button', { name: /Elegir instructor para Seminario Taiji/u }))
    expect(within(box).getByRole('group', { name: /Elegir instructor para Seminario Taiji/u }).textContent).toContain('Le llegará como solicitud')
    await user.click(within(box).getByRole('button', { name: 'Cancelar' }))

    // Horario habitual: solo instructores activos, por orden; no se guarda hasta elegir y confirmar.
    await user.click(within(box).getByRole('button', { name: /Elegir instructor para Clase diaria · tarde de cada lunes/u }))
    const picker = within(box).getByRole('group', { name: /Elegir instructor para Clase diaria · tarde de cada lunes/u })
    expect(picker.textContent).toContain('El cambio vale para todas sus clases siguientes.')
    const select = within(picker).getByRole('combobox', { name: 'Instructor' })
    await waitFor(() => expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual(['Elige un instructor', 'Laia Font', 'Marta Serra']))
    expect(within(picker).getByRole('button', { name: 'Sí, asignar' })).toHaveProperty('disabled', true)
    await user.selectOptions(select, '7')
    await user.click(within(picker).getByRole('button', { name: 'Sí, asignar' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')).toMatchObject({ url: '/api/calendar/recurring-rules/40', body: { instructorId: 7 } }))
    // Gestión se recarga y la lista desaparece.
    await waitFor(() => expect(screen.queryByRole('region', { name: /Clases sin instructor/u })).toBeNull())
  })

  it('Salas: se activan o desactivan con un toque y avisa si aún tiene clases', async () => {
    const calls = mockApi((url, init) => (url === '/api/calendar/rooms/1' && init?.method === 'PATCH' ? json({ message: 'Tiene actividades futuras' }, 409) : undefined))
    const user = userEvent.setup()
    renderAt('/gestion/salas')
    await user.click(await screen.findByRole('switch', { name: 'Patio activa' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')).toMatchObject({ url: '/api/calendar/rooms/2', body: { activo: true } }))

    await user.click(screen.getByRole('switch', { name: 'Sala principal activa' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Mueve o cancela las clases futuras')
  })

  it('Instructores: estilos a un toque, desactivar sin borrar y hacer instructor a un alumno', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt('/gestion/instructores')
    const list = await screen.findByRole('list', { name: 'Lista de instructores' })
    expect(within(list).getAllByRole('button').map((button) => button.textContent)).toEqual([expect.stringContaining('Marta Serra')])
    expect(within(list).getByText('Shaolin Norte')).toBeTruthy()

    await user.click(within(list).getByRole('button', { name: /Marta Serra/u }))
    const sheet = screen.getByRole('dialog', { name: 'Marta Serra' })
    await user.click(within(sheet).getByRole('button', { name: 'Shaolin Norte' }))
    await user.click(within(sheet).getByRole('button', { name: 'Taiji' }))
    await user.click(screen.getByRole('button', { name: 'Guardar estilos' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.filter((call) => call.method !== 'GET').map(({ url, method, body }) => ({ url, method, body }))).toEqual([
      { url: '/api/database/tables/instructor_estilo/rows', method: 'POST', body: { id_instructor: '7', id_estilo: '2' } },
      { url: '/api/database/tables/instructor_estilo/rows/7%2C1', method: 'DELETE', body: undefined },
    ])

    // Desactivar = quitarle «es instructor» a su ficha de alumno (la base de datos desactiva al instructor).
    await user.click(within(screen.getByRole('list', { name: 'Lista de instructores' })).getByRole('button', { name: /Marta Serra/u }))
    // Antes de desactivar avisa de lo que quedará sin instructor, y pide confirmación.
    await user.click(screen.getByRole('button', { name: 'Desactivar como instructor' }))
    expect((await screen.findByRole('group', { name: 'Confirmar' })).textContent).toContain('Tiene 3 clases futuras y 1 horario habitual: quedarán sin instructor')
    expect(calls.some((call) => call.url === '/api/database/tables/alumnos/rows/20' && call.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sí, desactivar' }))
    await waitFor(() => expect(calls.find((call) => call.url === '/api/database/tables/alumnos/rows/20')).toMatchObject({ method: 'PUT', body: { es_instructor: false } }))

    await user.click(await screen.findByRole('button', { name: '+ Hacer instructor a un alumno' }))
    const create = screen.getByRole('dialog', { name: 'Hacer instructor a un alumno' })
    expect(within(create).queryByRole('button', { name: /Baja/u })).toBeNull()
    await user.click(within(create).getByRole('button', { name: /Biel/u }))
    await user.click(screen.getByRole('button', { name: 'Hacer instructor a Biel' }))
    await waitFor(() => expect(calls.some((call) => call.url === '/api/database/tables/alumnos/rows/2' && call.method === 'PUT')).toBe(true))
    expect(calls.find((call) => call.url === '/api/database/tables/alumnos/rows/2')?.body).toEqual({ es_instructor: true })
  })

  it('Grados y formas: grados en orden, obligatoria/opcional, quitar, añadir del mismo estilo y crear forma', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt('/gestion/grados')
    const grades = await screen.findByRole('list', { name: 'Grados de Shaolin Norte' })
    expect(within(grades).getAllByRole('button', { expanded: false }).map((button) => button.textContent)).toEqual([
      expect.stringContaining('Cinturón blanco2 formas · 1 opcional'), expect.stringContaining('Cinturón amarillo0 formas'),
    ])

    await user.click(within(grades).getByRole('button', { name: /Cinturón blanco/u }))
    const forms = screen.getByRole('list', { name: 'Formas de Cinturón blanco' })
    expect(within(forms).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Tan Tuiobligatoria', 'Lian Bu Quanopcional'])
    await user.click(within(forms).getByRole('button', { name: 'Tan Tui: obligatoria. Cambiar' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'PUT')).toMatchObject({ url: '/api/database/tables/grado_forma/rows/10%2C100', body: { es_opcional: true } }))
    // Quitar pide confirmación antes de llamar al servidor.
    await user.click(within(forms).getByRole('button', { name: 'Quitar Lian Bu Quan de Cinturón blanco' }))
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false)
    expect(screen.getByRole('group', { name: 'Confirmar' }).textContent).toContain('¿Quitar Lian Bu Quan de Cinturón blanco?')
    await user.click(screen.getByRole('button', { name: 'Sí, quitar' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'DELETE')?.url).toBe('/api/database/tables/grado_forma/rows/10%2C101'))

    // Solo formas de su estilo; las que ya tiene, marcadas y sin poder elegirse.
    await user.click(screen.getByRole('button', { name: '+ Añadir formas' }))
    const sheet = screen.getByRole('dialog', { name: 'Añadir formas · Cinturón blanco' })
    expect(within(sheet).queryByText('Forma 24')).toBeNull()
    expect((within(sheet).getByRole('checkbox', { name: /Tan Tui/u }) as HTMLInputElement).disabled).toBe(true)
    await user.click(within(sheet).getByRole('checkbox', { name: /Gong Li Quan/u }))
    await user.click(screen.getByRole('button', { name: 'Añadir 1 forma' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'POST')).toMatchObject({ url: '/api/database/tables/grado_forma/rows', body: { id_grado: '10', id_forma: '102', es_opcional: false } }))

    await user.click(screen.getByRole('button', { name: 'Taiji' }))
    expect(await screen.findByText('Taiji todavía no tiene grados. Se crean en el modo avanzado.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: '+ Nueva forma de Taiji' }))
    await user.type(within(screen.getByRole('dialog', { name: 'Nueva forma · Taiji' })).getByLabelText('Nombre'), 'Forma 42')
    await user.click(screen.getByRole('button', { name: 'Crear forma' }))
    await waitFor(() => expect(calls.find((call) => call.url === '/api/database/tables/formas/rows')).toMatchObject({ method: 'POST', body: { id_estilo: '2', nombre: 'Forma 42', descripcion: null } }))
  })

  it('Grados y formas: el admin fija cuántas optativas pide cada cinturón (0 a 10)', async () => {
    const calls = mockApi((url) => (url.startsWith('/api/database/tables/grados/') ? json([
      { id_grado: 10, nombre: 'Cinturón blanco', color_cinturon: 'Blanco', id_estilo: 1, orden_grado: 1, formas_optativas: 0 },
      { id_grado: 11, nombre: 'Cinturón amarillo', color_cinturon: 'Amarillo', id_estilo: 1, orden_grado: 2, formas_optativas: 2 },
    ]) : undefined))
    const user = userEvent.setup()
    renderAt('/gestion/grados')
    const grades = await screen.findByRole('list', { name: 'Grados de Shaolin Norte' })
    expect(within(grades).getByRole('button', { name: /Cinturón amarillo/u }).textContent).toContain('2 optativas')

    await user.click(within(grades).getByRole('button', { name: /Cinturón blanco/u }))
    const counter = screen.getByRole('group', { name: 'Optativas que pide Cinturón blanco' })
    expect((within(counter).getByRole('button', { name: 'Una optativa menos en Cinturón blanco' }) as HTMLButtonElement).disabled).toBe(true)
    // El − / + solo cambia el número en pantalla; se guarda una vez con «Aplicar».
    await user.click(within(counter).getByRole('button', { name: 'Una optativa más en Cinturón blanco' }))
    await user.click(within(counter).getByRole('button', { name: 'Una optativa más en Cinturón blanco' }))
    await user.click(within(counter).getByRole('button', { name: 'Una optativa menos en Cinturón blanco' }))
    expect(calls.some((call) => call.method === 'PUT')).toBe(false)
    await user.click(within(counter).getByRole('button', { name: 'Aplicar (0 → 1)' }))
    await waitFor(() => expect(calls.filter((call) => call.method === 'PUT')).toEqual([expect.objectContaining({ url: '/api/database/tables/grados/rows/10', body: { formas_optativas: 1 } })]))
  })

  it('Gestión enseña las peticiones de optativas y el admin las acepta o rechaza', async () => {
    const calls = mockApi((url, init) => (url === '/api/database/electives/pending' && (!init?.method || init.method === 'GET') ? json([
      { studentId: 1, student: 'Aina', gradeId: 10, grade: 'Cinturón blanco', formId: 200, form: 'Forma 24', style: 'Taiji', requestedOn: '2026-12-14' },
      { studentId: 2, student: 'Biel', gradeId: 10, grade: 'Cinturón blanco', formId: 102, form: 'Gong Li Quan', style: 'Shaolin Norte', requestedOn: '2026-12-13' },
    ]) : undefined))
    const user = userEvent.setup()
    renderAt('/gestion')
    const section = await screen.findByRole('region', { name: 'Peticiones de optativas · 2' })
    expect(within(section).getByRole('link', { name: /Aina/u }).getAttribute('href')).toBe('/gestion/alumnos/1')
    // Aceptar y rechazar piden confirmación con lo que va a pasar.
    await user.click(within(section).getByRole('button', { name: 'Aceptar Forma 24 para Aina' }))
    expect(within(section).getByRole('group', { name: 'Confirmar' }).textContent).toContain('¿Aceptar Forma 24 como optativa de Aina en Cinturón blanco?')
    expect(calls.some((call) => call.url.endsWith('/approve'))).toBe(false)
    await user.click(within(section).getByRole('button', { name: 'Sí, aceptar' }))
    await waitFor(() => expect(calls.some((call) => call.method === 'POST' && call.url === '/api/database/students/1/electives/200/approve')).toBe(true))
    await user.click(within(screen.getByRole('region', { name: /Peticiones de optativas/u })).getByRole('button', { name: 'Rechazar Gong Li Quan de Biel' }))
    await user.click(screen.getByRole('button', { name: 'Sí, rechazar' }))
    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE' && call.url === '/api/database/students/2/electives/102')).toBe(true))
  })

  it('con varios listos para examen, el apartado sale plegado y se despliega con un toque', async () => {
    mockApi((url) => url === '/api/database/students/exam-ready' ? json(['Aina Puig', 'Biel Navarro', 'Clara Prat'].map((alumno, index) => ({ id_alumno: String(index + 1), alumno, grado: 'Cinturón blanco', id_grado_siguiente: '2', grado_siguiente: 'Cinturón amarillo', formas: 3 }))) : undefined)
    const user = userEvent.setup()
    renderAt('/gestion')
    const toggle = await screen.findByRole('button', { name: /Listos para examen · 3/u })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.textContent).toContain('Aina, Biel y 1 más')
    expect(screen.queryByRole('link', { name: /Clara Prat/u })).toBeNull()
    await user.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('link', { name: /Clara Prat/u }).getAttribute('href')).toBe('/gestion/alumnos/3')
  })
})
