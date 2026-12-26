import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppLayout } from '../../layouts/AppLayout'
import { AuthContext, type AuthUser } from '../auth/authContext'
import { StudentFilePage } from './StudentFilePage'
import { StudentsPage } from './StudentsPage'
import { StudentsWorkspace } from './StudentsWorkspace'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  electiveSlots = []
})

const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } })

const admin: AuthUser = { authenticated: true, role: 'ADMIN', userId: 1, displayName: 'Admin', studentId: null }
const instructor: AuthUser = { authenticated: true, role: 'INSTRUCTOR', userId: 2, displayName: 'Marta Serra', studentId: 2, instructorId: 7 }

const tables: Record<string, unknown[]> = {
  alumnos: [
    { id_alumno: '10', nombre: 'Marc Soler', activo: true, id_grado: '1', es_instructor: false, id_estilo_principal: '1', fecha_ingreso: '2024-01-10' },
    { id_alumno: '11', nombre: 'Aina Puig', activo: true, id_grado: '2', es_instructor: false, es_wushu: false, id_estilo_principal: '2', fecha_ingreso: '2023-05-01' },
    { id_alumno: '12', nombre: 'Baja Antigua', activo: false, id_grado: '1', es_instructor: false, id_estilo_principal: '1', fecha_ingreso: '2020-01-01' },
  ],
  grados: [
    { id_grado: '1', nombre: 'Cinturón amarillo', color_cinturon: 'Amarillo', id_estilo: '1', orden_grado: 1 },
    { id_grado: '2', nombre: 'Cinturón verde', color_cinturon: 'Verde', id_estilo: '2', orden_grado: 3 },
    { id_grado: '3', nombre: 'Cinturón naranja', color_cinturon: 'Naranja', id_estilo: '1', orden_grado: 2 },
  ],
  estilos: [{ id_estilo: '1', nombre: 'Hung Gar' }, { id_estilo: '2', nombre: 'Shaolin Norte' }],
  formas: [
    { id_forma: '100', nombre: 'Mui Fah', id_estilo: '1', descripcion: null },
    { id_forma: '101', nombre: 'Fu Pao', id_estilo: '1', descripcion: null },
    { id_forma: '102', nombre: 'Lau Gar', id_estilo: '1', descripcion: null },
    { id_forma: '200', nombre: 'Lanza', id_estilo: '2', descripcion: null },
  ],
  grado_forma: [
    { id_grado: '1', id_forma: '100', es_opcional: false },
    { id_grado: '1', id_forma: '101', es_opcional: false },
  ],
}

// Optativas del alumno 10 (por defecto ninguna: la ficha se ve como siempre).
let electiveSlots: unknown[] = []
// Lo que ya sabe el alumno 10.
const defaultKnownForms = [{ id_forma: '100', fecha_aprendida: '2025-03-04', nombre: 'Mui Fah', id_estilo: '1', estilo: 'Hung Gar' }]
let knownForms: Record<string, unknown>[] = defaultKnownForms
const defaultLearningForms = [{ id_forma: '101', porcentaje: 100, fecha_actualizacion: '2026-12-01', opcional: false }]
let learningForms: Record<string, unknown>[] = defaultLearningForms

function mockApi() {
  const calls: { url: string; init?: RequestInit }[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    if (url === '/api/database/students/10/electives' && !init?.method) return json(electiveSlots)
    if (url.startsWith('/api/database/students/10/electives/candidates')) {
      return json([{ formId: 102, name: 'Lau Gar', style: 'Hung Gar', known: true }, { formId: 200, name: 'Lanza', style: 'Shaolin Norte', known: false }])
    }
    const table = /^\/api\/database\/tables\/([a-z_]+)\/rows/u.exec(url)?.[1]
    if (table) return json(tables[table] ?? [])
    if (url === '/api/database/students/exam-ready') {
      return json([{ id_alumno: '10', alumno: 'Marc Soler', grado: 'Cinturón amarillo', id_grado_siguiente: '3', grado_siguiente: 'Cinturón naranja', formas: 2 }])
    }
    if (url === '/api/database/students/10/known-forms' && init?.method === 'POST') return json({ added: JSON.parse(String(init.body)).formIds, alreadyKnown: [] })
    if (url === '/api/database/students/10/known-forms') {
      return json(knownForms)
    }
    if (url.startsWith('/api/database/students/10/known-forms/')) return json({ removed: true, freedGradeId: url.endsWith('/303') ? 9 : null })
    if (url === '/api/database/students/10/learning-forms' && init?.method === 'POST') return json({ added: JSON.parse(String(init.body)).formIds })
    if (url === '/api/database/students/10/learning-forms') return json(learningForms)
    if (url.endsWith('/comments')) return json([])
    return json([])
  }))
  return calls
}

function renderAt(user: AuthUser, path: string) {
  return render(
    <AuthContext.Provider value={{ user, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/alumnos" element={<StudentsPage />} />
          <Route path="/gestion/alumnos" element={<StudentsPage management />} />
          <Route path="/alumnos/:studentId" element={<StudentFilePage />} />
          <Route path="/gestion/alumnos/:studentId" element={<StudentFilePage management />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('Alumnos y Gestión', () => {
  it('lista solo los alumnos activos, filtra por estilo y busca por nombre', async () => {
    mockApi()
    const user = userEvent.setup()
    renderAt(instructor, '/alumnos')
    const list = await screen.findByRole('list', { name: 'Lista de alumnos' })
    expect(within(list).getAllByRole('link').map((link) => link.textContent)).toEqual([
      expect.stringContaining('Aina Puig'), expect.stringContaining('Marc Soler'),
    ])
    expect(screen.queryByText('Baja Antigua')).toBeNull()
    // El instructor ve arriba a los listos para examen, y la etiqueta en la lista.
    expect(screen.getByText('Listos para examen · 1')).toBeTruthy()
    expect(within(list).getByRole('link', { name: /Marc Soler/u }).textContent).toContain('Listo para examen · Cinturón naranja')

    await user.click(screen.getByRole('button', { name: 'Hung Gar · 1' }))
    expect(within(list).getAllByRole('link')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Todos · 2' }))
    await user.type(screen.getByLabelText('Buscar alumno'), 'aina')
    expect(within(screen.getByRole('list', { name: 'Lista de alumnos' })).getByRole('link').getAttribute('href')).toBe('/alumnos/11')
  })

  it('en Gestión › Alumnos, el admin ve la etiqueta de listo para examen (el apartado está en Gestión)', async () => {
    mockApi()
    renderAt(admin, '/gestion/alumnos')
    const list = await screen.findByRole('list', { name: 'Lista de alumnos' })
    await waitFor(() => expect(within(list).getByRole('link', { name: /Marc Soler/u }).textContent).toContain('Listo para examen'))
    expect(screen.queryByText('Listos para examen · 1')).toBeNull()
    expect(within(list).getByRole('link', { name: /Marc Soler/u }).getAttribute('href')).toBe('/gestion/alumnos/10')
  })

  it('en la ficha, listo para examen; solo el admin sube de grado al aprobar (y no hay «Validar»)', async () => {
    mockApi()
    renderAt(instructor, '/alumnos/10')
    expect(await screen.findByRole('heading', { name: 'Marc Soler' })).toBeTruthy()
    expect((await screen.findByRole('region', { name: 'Listo para examen' })).textContent).toContain('examen de Cinturón naranja')
    expect(screen.queryByText(/validar/u)).toBeNull()
    expect(screen.queryByRole('button', { name: /Validar|Ha aprobado/u })).toBeNull()
    expect(screen.queryByRole('button', { name: '+ Añadir formas' })).toBeNull()
    cleanup()

    const calls = mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion/alumnos/10')
    await user.click(await screen.findByRole('button', { name: 'Ha aprobado: subir a Cinturón naranja' }))
    expect(screen.getByRole('group', { name: 'Confirmar el ascenso' }).textContent).toContain('las formas de su grado quedarán como sabidas')
    await user.click(screen.getByRole('button', { name: 'Sí, subir de grado' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('¡Ascenso registrado! Marc Soler ya es Cinturón naranja.'))
    const put = calls.find((call) => call.init?.method === 'PUT')!
    expect([put.url, JSON.parse(String(put.init?.body))]).toEqual(['/api/database/tables/alumnos/rows/10', { id_grado: '3' }])
  })

  it('el selector agrupa las formas por estilo, con el del alumno primero, y añade varias a la vez', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion/alumnos/10')
    await user.click(await screen.findByRole('button', { name: '+ Añadir formas' }))
    const dialog = screen.getByRole('dialog', { name: 'Añadir formas' })
    expect(within(dialog).getByRole('button', { name: 'Hung Gar · su estilo' }).getAttribute('aria-pressed')).toBe('true')
    // La que ya sabe, marcada y desactivada; cada una con su cinturón, como en el currículum.
    expect((within(dialog).getByRole('checkbox', { name: /Mui Fah/u }) as HTMLInputElement).disabled).toBe(true)
    expect(within(dialog).getByRole('checkbox', { name: /^Fu Pao\s*Cinturón amarillo · obligatoria$/u })).toBeTruthy()
    // No le falta ninguna optativa: sin aviso.
    expect(within(dialog).queryByRole('button', { name: 'Ver cuáles' })).toBeNull()
    expect(within(dialog).queryByText('Lanza')).toBeNull()

    await user.click(within(dialog).getByRole('button', { name: 'Todos' }))
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Hung Gar', 'Shaolin Norte'])
    // Con «Todos», el estilo del alumno abierto y el resto plegado, a un toque.
    expect(within(dialog).queryByRole('checkbox', { name: /Lanza/u })).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: /Shaolin Norte\s*1/u }))
    await user.click(within(dialog).getByRole('checkbox', { name: /Fu Pao/u }))
    await user.click(within(dialog).getByRole('checkbox', { name: /Lanza/u }))
    await user.click(within(dialog).getByRole('button', { name: 'Añadir 2 formas' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const post = calls.find((call) => call.init?.method === 'POST')!
    expect(JSON.parse(String(post.init?.body)).formIds).toEqual(['101', '200'])
    expect(screen.getByRole('status').textContent).toBe('2 formas añadidas a su currículum.')
  })

  it('el admin añade opcionales para aprender, y desde su ficha las da por sabidas o las quita; el instructor solo cambia el avance', async () => {
    learningForms = [...defaultLearningForms, { id_forma: '200', porcentaje: 50, fecha_actualizacion: '2026-12-20', opcional: true }]
    try {
      const calls = mockApi()
      const user = userEvent.setup()
      renderAt(admin, '/gestion/alumnos/10')
      const optional = await screen.findByRole('list', { name: 'Opcionales' })
      expect(within(optional).getAllByRole('listitem')).toHaveLength(1)
      expect(within(optional).getByText('50%', { selector: 'span' })).toBeTruthy()

      await user.click(screen.getByRole('button', { name: '+ Añadir formas' }))
      const dialog = screen.getByRole('dialog', { name: 'Añadir formas' })
      const box = (name: RegExp) => within(dialog).getByRole('checkbox', { name }) as HTMLInputElement
      // Fu Pao es de su cinturón: se puede dar por sabida, pero no añadirla para aprender.
      await user.click(box(/Fu Pao/u))
      await user.click(within(dialog).getByRole('button', { name: 'Las va a aprender' }))
      expect(box(/Fu Pao.*ya la aprende/u).disabled).toBe(true)
      expect(within(dialog).queryByLabelText('Aprendidas el')).toBeNull()
      expect((within(dialog).getByRole('button', { name: 'Elige las formas' }) as HTMLButtonElement).disabled).toBe(true)
      await user.click(box(/Lau Gar/u))
      await user.click(within(dialog).getByRole('button', { name: 'Añadir 1 forma' }))
      await waitFor(() => expect(screen.getByRole('status').textContent).toBe('1 forma añadida para aprender.'))
      const post = calls.find((call) => call.init?.method === 'POST')!
      expect([post.url, JSON.parse(String(post.init?.body))]).toEqual(['/api/database/students/10/learning-forms', { formIds: ['102'] }])

      await user.click(screen.getByRole('button', { name: 'Ver descripción de Lanza' }))
      await user.click(screen.getByRole('button', { name: 'Quitar de sus opcionales' }))
      await user.click(screen.getByRole('button', { name: 'Sí, quitar' }))
      await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Lanza ya no es opcional de Marc Soler.'))
      expect(calls.find((call) => call.init?.method === 'DELETE')!.url).toBe('/api/database/students/10/learning-forms/200')

      await user.click(screen.getByRole('button', { name: 'Ver descripción de Lanza' }))
      await user.click(screen.getByRole('button', { name: 'Ya la sabe' }))
      await user.click(screen.getByRole('button', { name: 'Sí, ya la sabe' }))
      await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Lanza ya está en el currículum de Marc Soler.'))
      expect(JSON.parse(String(calls.filter((call) => call.init?.method === 'POST').at(-1)!.init?.body)).formIds).toEqual(['200'])
      cleanup()

      mockApi()
      renderAt(instructor, '/alumnos/10')
      const seen = await screen.findByRole('list', { name: 'Opcionales' })
      expect(within(seen).getByText('Cambiar avance ›')).toBeTruthy()
      expect(screen.queryByRole('button', { name: '+ Añadir formas' })).toBeNull()
      await user.click(within(seen).getByRole('button', { name: 'Ver descripción de Lanza' }))
      expect(screen.queryByRole('button', { name: /Quitar|Ya la sabe/u })).toBeNull()
    } finally {
      learningForms = defaultLearningForms
    }
  })
  it('en Gestión, «Antiguos» enseña los de baja; «Editar datos» guarda solo lo cambiado y la baja pide confirmación', async () => {
    mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion/alumnos')
    await user.click(await screen.findByRole('button', { name: 'Antiguos · 1' }))
    expect(within(screen.getByRole('list', { name: 'Lista de alumnos' })).getAllByRole('link').map((link) => link.textContent)).toEqual([expect.stringContaining('Baja Antigua')])
    cleanup()

    const calls = mockApi()
    renderAt(admin, '/gestion/alumnos/10')
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    const sheet = screen.getByRole('dialog', { name: 'Editar datos' })
    // Al cambiar de estilo solo salen sus grados.
    await user.selectOptions(within(sheet).getByLabelText('Estilo'), '2')
    expect(within(within(sheet).getByLabelText('Grado')).getAllByRole('option').map((option) => option.textContent)).toEqual(['Sin grado', 'Cinturón verde'])
    await user.selectOptions(within(sheet).getByLabelText('Grado'), '2')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('status').textContent).toBe('Datos guardados.')
    const puts = () => calls.filter((call) => call.init?.method === 'PUT').map((call) => [call.url, JSON.parse(String(call.init?.body))])
    expect(puts()).toEqual([['/api/database/tables/alumnos/rows/10', { id_estilo_principal: '2', id_grado: '2' }]])

    await user.click(screen.getByRole('button', { name: 'Editar datos' }))
    await user.click(screen.getByRole('button', { name: 'Dar de baja' }))
    expect(screen.getByRole('group', { name: 'Confirmar la baja' }).textContent).toContain('Se puede reactivar')
    await user.click(screen.getByRole('button', { name: 'Sí, dar de baja' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Marc Soler está de baja.'))
    expect(puts().at(-1)).toEqual(['/api/database/tables/alumnos/rows/10', { activo: false }])
  })
  it('el admin marca quién es wushu: «No wushu» en la lista y en la ficha, y el interruptor guarda solo ese cambio', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion/alumnos')
    const list = within(await screen.findByRole('list', { name: 'Lista de alumnos' }))
    expect(list.getByRole('link', { name: /Aina Puig/u }).textContent).toContain('No wushu')
    expect(list.getByRole('link', { name: /Marc Soler/u }).textContent).not.toContain('No wushu')
    cleanup()

    renderAt(admin, '/gestion/alumnos/10')
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    const wushu = within(screen.getByRole('dialog', { name: 'Editar datos' })).getByRole('checkbox', { name: /Wushu/u }) as HTMLInputElement
    expect(wushu.checked).toBe(true)
    await user.click(wushu)
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Datos guardados.'))
    const puts = calls.filter((call) => call.init?.method === 'PUT').map((call) => [call.url, JSON.parse(String(call.init?.body))])
    expect(puts).toEqual([['/api/database/tables/alumnos/rows/10', { es_wushu: false }]])
    cleanup()

    // A quien no lo es, ponerle un estilo le marca la casilla sola; aún se puede desmarcar.
    const more = mockApi()
    renderAt(admin, '/gestion/alumnos/11')
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    const sheet = within(screen.getByRole('dialog', { name: 'Editar datos' }))
    const box = sheet.getByRole('checkbox', { name: /Wushu/u }) as HTMLInputElement
    expect(box.checked).toBe(false)
    await user.selectOptions(sheet.getByRole('combobox', { name: 'Estilo' }), '1')
    expect(box.checked).toBe(true)
    await user.selectOptions(sheet.getByRole('combobox', { name: 'Grado' }), '1')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(more.find((call) => call.init?.method === 'PUT')).toBeTruthy())
    expect(JSON.parse(String(more.find((call) => call.init?.method === 'PUT')!.init?.body))).toEqual({ id_estilo_principal: '1', id_grado: '1', es_wushu: true })
    cleanup()

    // El tipo es solo para la gestión del admin: en «Alumnos» del instructor no aparece.
    mockApi()
    renderAt(instructor, '/alumnos')
    expect(await screen.findByRole('link', { name: /Aina Puig/u })).toBeTruthy()
    expect(document.body.textContent).not.toContain('No wushu')
  })

  it('optativas en la ficha: el admin elige las del cinturón actual y acepta las pedidas de cinturones anteriores; cuentan para el examen', async () => {
    electiveSlots = [
      { gradeId: 9, name: 'Cinturón blanco', beltColor: 'Blanco', order: 0, current: false, required: 1, electives: [
        { formId: 101, name: 'Fu Pao', style: 'Hung Gar', status: 'PENDIENTE', known: false, requestedOn: '2026-12-14', reviewedOn: null },
      ] },
      { gradeId: 1, name: 'Cinturón amarillo', beltColor: 'Amarillo', order: 1, current: true, required: 2, electives: [] },
    ]
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion/alumnos/10')

    // Pide 2 optativas y no tiene ninguna: ya no está listo para examen aunque tenga las obligatorias.
    expect(await screen.findByRole('heading', { name: 'Optativas · 0 de 2' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Listo para examen' })).toBeNull()
    expect(screen.getByText('Todavía no tiene optativas elegidas.')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '+ Elegir optativa' }))
    const picker = screen.getByRole('dialog', { name: 'Optativa de Cinturón amarillo' })
    expect(within(picker).getAllByRole('group').map((group) => group.firstChild?.textContent)).toEqual(['Ya las sabe', 'Shaolin Norte'])
    await user.click(within(picker).getByRole('radio', { name: /Lau Gar/u }))
    await user.click(within(picker).getByRole('button', { name: 'Elegir optativa' }))
    await user.click(within(picker).getByRole('button', { name: 'Sí, elegir optativa' }))
    await waitFor(() => expect(calls.some((call) => call.init?.method === 'POST' && call.url === '/api/database/students/10/electives'
      && JSON.parse(String(call.init.body)).formId === 102 && JSON.parse(String(call.init.body)).gradeId === 1)).toBe(true))

    // Recuadro de pendientes de cinturones anteriores: la petición, con confirmación al aceptar.
    const pending = screen.getByRole('region', { name: 'Optativas de cinturones anteriores por completar' })
    expect(within(pending).getByRole('listitem').textContent).toContain('Cinturón blanco1 de 1 indicada')
    expect(within(pending).getByText('Pedida el 14/12/2026')).toBeTruthy()
    await user.click(within(pending).getByRole('button', { name: 'Aceptar' }))
    expect(within(pending).getByRole('group', { name: 'Confirmar' }).textContent).toContain('¿Aceptar Fu Pao como optativa de Marc Soler en Cinturón blanco?')
    await user.click(within(pending).getByRole('button', { name: 'Sí, aceptar' }))
    await waitFor(() => expect(calls.some((call) => call.init?.method === 'POST' && call.url === '/api/database/students/10/electives/101/approve')).toBe(true))
    cleanup()

    // El instructor lo ve, pero no elige ni decide.
    mockApi()
    renderAt(instructor, '/alumnos/10')
    expect(await screen.findByRole('heading', { name: 'Optativas · 0 de 2' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '+ Elegir optativa' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Aceptar' })).toBeNull()
  })

  it('eximir de una obligatoria: solo el admin, con sustituta o dejando el hueco, y se ve en el cinturón', async () => {
    electiveSlots = [
      { gradeId: 9, name: 'Cinturón blanco', beltColor: 'Blanco', order: 0, current: false, required: 1, electives: [], exemptions: [{ formId: 90, name: 'Forma básica', style: 'Hung Gar' }] },
      { gradeId: 1, name: 'Cinturón amarillo', beltColor: 'Amarillo', order: 1, current: true, required: 1, electives: [], exemptions: [{ formId: 101, name: 'Fu Pao', style: 'Hung Gar' }] },
    ]
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion/alumnos/10')

    // La eximida no cuenta como obligatoria; el cinturón pide una optativa más y dice por qué.
    expect(await screen.findByRole('heading', { name: 'Obligatorias · 1 de 1' })).toBeTruthy()
    expect(within(screen.getByRole('list', { name: 'Obligatorias eximidas' })).getByText('Fu Pao')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Optativas · 0 de 1' })).toBeTruthy()
    expect(screen.getByText('Incluye 1 más en lugar de Fu Pao.')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Listo para examen' })).toBeNull()
    // El hueco de un cinturón superado, en los pendientes y en el currículum.
    expect(within(screen.getByRole('region', { name: 'Optativas de cinturones anteriores por completar' })).getByText('Incluye 1 más en lugar de Forma básica.')).toBeTruthy()
    expect(within(screen.getByRole('list', { name: 'Eximidas en cinturones anteriores', hidden: true })).getByText('Cinturón blanco')).toBeTruthy()

    // Con sustituta, y con confirmación antes de guardar.
    // Se hace desde la ficha de la forma, que explica lo que implica.
    await user.click(screen.getAllByRole('button', { name: 'Ver descripción de Mui Fah' })[0]!)
    expect(within(screen.getByRole('dialog', { name: 'Mui Fah' })).getByText('Si no la va a hacer en este cinturón. A cambio se le pide una optativa más.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Eximir de esta forma' }))
    const sheet = screen.getByRole('dialog', { name: 'Eximir de Mui Fah' })
    await user.click(await within(sheet).findByRole('radio', { name: /Lanza/u }))
    await user.click(within(sheet).getByRole('button', { name: 'Eximir' }))
    expect(within(sheet).getByRole('group', { name: 'Confirmar' }).textContent).toContain('¿Eximir a Marc Soler de Mui Fah y poner Lanza en su lugar?')
    const posts = () => calls.filter((call) => call.init?.method === 'POST').map((call) => [call.url, JSON.parse(String(call.init?.body))])
    expect(posts()).toEqual([])
    // Cambia de idea: deja el hueco.
    await user.click(within(sheet).getByRole('radio', { name: /Elegir la sustituta más tarde/u }))
    await user.click(within(sheet).getByRole('button', { name: 'Eximir' }))
    await user.click(within(sheet).getByRole('button', { name: 'Sí, eximir' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Exención guardada: Mui Fah.'))
    expect(posts()).toEqual([['/api/database/students/10/exemptions', { gradeId: 1, formId: 100, substituteFormId: null }]])
    // Tocar el nombre de una forma abre su ficha.
    await user.click(screen.getAllByRole('button', { name: 'Ver descripción de Mui Fah' })[0]!)
    expect(within(screen.getByRole('dialog', { name: 'Mui Fah' })).getByText('Esta forma todavía no tiene descripción.')).toBeTruthy()
    cleanup()

    mockApi()
    renderAt(instructor, '/alumnos/10')
    expect(await screen.findByRole('list', { name: 'Obligatorias eximidas' })).toBeTruthy()
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Ver descripción de Mui Fah' })[0]!)
    expect(screen.queryByRole('button', { name: /^Eximir/u })).toBeNull()
  })

  it('quitar una optativa se hace desde la ficha de la forma, con confirmación; al 100 % cuenta como hecha', async () => {
    electiveSlots = [
      { gradeId: 1, name: 'Cinturón amarillo', beltColor: 'Amarillo', order: 1, current: true, required: 1, electives: [
        { formId: 200, name: 'Lanza', style: 'Shaolin Norte', status: 'APROBADA', known: false, requestedOn: '2026-12-01', reviewedOn: '2026-12-01' },
      ] },
    ]
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion/alumnos/10')
    // Una sabida y otra al 100 %.
    expect(await screen.findByRole('heading', { name: 'Obligatorias · 2 de 2' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Ver descripción de Lanza' }))
    await user.click(screen.getByRole('button', { name: 'Quitar de sus optativas' }))
    expect(calls.some((call) => call.init?.method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sí, quitar' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Lanza ya no es optativa de Marc Soler.'))
    expect(calls.find((call) => call.init?.method === 'DELETE')!.url).toBe('/api/database/students/10/electives/200')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('el admin quita del currículum lo añadido por error; una obligatoria de un cinturón superado solo se exime', async () => {
    const known = (id: string, nombre: string, belt: [string, string] | null, tipo: string | null) => ({
      id_forma: id, nombre, fecha_aprendida: '2026-12-26', id_estilo: '1', estilo: 'Hung Gar',
      cinturon_id: belt?.[0] ?? null, cinturon_nombre: belt?.[1] ?? null, cinturon_orden: 0, cinturon_color: 'Blanco', cinturon_tipo: tipo,
    })
    const white: [string, string] = ['9', 'Cinturón blanco']
    knownForms = [known('301', 'Suelta', null, null), known('303', 'Optativa', white, 'optativa'), known('304', 'Básica', white, 'obligatoria'), known('100', 'Mui Fah', ['1', 'Cinturón amarillo'], 'obligatoria'), known('305', 'Futura', ['3', 'Cinturón naranja'], 'obligatoria')]
    electiveSlots = [
      { gradeId: 9, name: 'Cinturón blanco', beltColor: 'Blanco', order: 0, current: false, required: 1, electives: [{ formId: 303, name: 'Optativa', style: 'Hung Gar', status: 'APROBADA', known: true, requestedOn: '2026-12-01', reviewedOn: '2026-12-01' }] },
      { gradeId: 1, name: 'Cinturón amarillo', beltColor: 'Amarillo', order: 1, current: true, required: 0, electives: [] },
    ]
    const scrollIntoView = vi.fn()
    HTMLElement.prototype.scrollIntoView = scrollIntoView
    try {
      const calls = mockApi()
      const user = userEvent.setup()
      renderAt(admin, '/gestion/alumnos/10')
      await screen.findByText('Suelta')
      const actions = async (name: string) => {
        await user.click(screen.getAllByRole('button', { name: `Ver descripción de ${name}`, hidden: true }).at(-1)!)
        const sheet = screen.getByRole('dialog', { name })
        const found = within(sheet).getAllByRole('button').map((button) => button.textContent).filter((text) => /^(Quitar|Eximir)/u.test(text ?? ''))
        await user.click(within(sheet).getByRole('button', { name: 'Cerrar' }))
        return found
      }
      expect(await actions('Suelta')).toEqual(['Quitar del currículum'])
      expect(await actions('Optativa')).toEqual(['Quitar del currículum'])
      expect(await actions('Futura')).toEqual(['Quitar del currículum'])
      expect(await actions('Básica')).toEqual(['Eximir de esta forma'])
      expect(await actions('Mui Fah')).toEqual(['Eximir de esta forma', 'Quitar del currículum'])

      await user.click(screen.getByRole('button', { name: 'Ver descripción de Suelta', hidden: true }))
      await user.click(screen.getByRole('button', { name: 'Quitar del currículum' }))
      expect(screen.getByRole('group', { name: 'Confirmar' }).textContent).toContain('¿Quitar Suelta del currículum de Marc Soler?')
      expect(calls.some((call) => call.init?.method === 'DELETE')).toBe(false)
      await user.click(screen.getByRole('button', { name: 'Sí, quitar' }))
      await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Suelta ya no está en el currículum de Marc Soler.'))
      expect(calls.find((call) => call.init?.method === 'DELETE')!.url).toBe('/api/database/students/10/known-forms/301')
      // Solo sube a las optativas que faltan cuando ha quedado un hueco.
      expect(scrollIntoView).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'Ver descripción de Optativa', hidden: true }))
      await user.click(screen.getByRole('button', { name: 'Quitar del currículum' }))
      await user.click(screen.getByRole('button', { name: 'Sí, quitar' }))
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
      cleanup()

      // Con un hueco, el selector de formas avisa de que se elige aparte y lleva hasta él.
      electiveSlots = [{ gradeId: 9, name: 'Cinturón blanco', beltColor: 'Blanco', order: 0, current: false, required: 1, electives: [] }]
      mockApi()
      renderAt(admin, '/gestion/alumnos/10')
      expect(await screen.findByRole('button', { name: 'Elegir optativa de Cinturón blanco' })).toBeTruthy()
      await user.click(screen.getByRole('button', { name: '+ Añadir formas', hidden: true }))
      await user.click(screen.getByRole('button', { name: 'Ver cuáles' }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(scrollIntoView).toHaveBeenCalledTimes(2)
      cleanup()

      mockApi()
      renderAt(instructor, '/alumnos/10')
      await screen.findByText('Suelta')
      await user.click(screen.getByRole('button', { name: 'Ver descripción de Suelta', hidden: true }))
      expect(screen.queryByRole('button', { name: /^Quitar/u })).toBeNull()
    } finally {
      knownForms = defaultKnownForms
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
    }
  })

  it('si fallan las notas, la ficha no se queda cargando', async () => {
    mockApi()
    const normal = globalThis.fetch
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => (url.endsWith('/comments') ? new Response(JSON.stringify({ message: 'No se han podido leer las notas.' }), { status: 500 }) : normal(url, init))))
    renderAt(instructor, '/alumnos/10')
    expect(await screen.findByText('No se han podido leer las notas.')).toBeTruthy()
    expect(await screen.findByRole('heading', { name: 'Marc Soler' })).toBeTruthy()
    await waitFor(() => expect(document.querySelector('[data-loading]')).toBeNull())
  })

  it('al guardar «Editar datos» se vuelven a pedir también sus optativas y sus formas', async () => {
    const calls = mockApi()
    const user = userEvent.setup()
    renderAt(admin, '/gestion/alumnos/10')
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    const asked = () => ['electives', 'known-forms'].map((part) => calls.filter((call) => call.url === `/api/database/students/10/${part}` && !call.init?.method).length)
    const before = asked()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Grado' }), '3')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(asked()).toEqual(before.map((count) => count + 1)))
  })

  it('en el ordenador, la lista y la ficha del alumno elegido salen una al lado de la otra', async () => {
    vi.stubGlobal('innerWidth', 1280)
    mockApi()
    render(
      <AuthContext.Provider value={{ user: admin, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
        <MemoryRouter initialEntries={['/gestion/alumnos/10']}>
          <Routes><Route path="/gestion/alumnos/:studentId?" element={<StudentsWorkspace management />} /></Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )
    const list = await screen.findByRole('list', { name: 'Lista de alumnos' })
    expect(within(list).getByRole('link', { name: /Marc Soler/u }).getAttribute('aria-current')).toBe('page')
    expect(await screen.findByRole('heading', { name: 'Marc Soler' })).toBeTruthy()
    // Al lado de la lista no hace falta «Volver».
    expect(screen.queryByRole('link', { name: /Volver a Alumnos/u })).toBeNull()
  })
})

describe('Menú', () => {
  it('el botón activo lleva relleno y halo, también el central; los demás no', () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ requests: [], responses: [] })))
    const layout = (path: string) => render(
      <AuthContext.Provider value={{ user: instructor, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes><Route path="*" element={<AppLayout />} /></Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )
    const centerIcon = () => screen.getByRole('link', { name: /Hoy/u }).querySelector('span')!.className
    layout('/')
    expect(centerIcon()).toContain('max-lg:outline-gold/45')
    cleanup()
    layout('/calendario')
    expect(centerIcon()).not.toContain('max-lg:outline-gold/45')
    // El activo (Calendario) lleva el mismo halo que llevaría el central.
    expect(screen.getByRole('link', { name: /Calendario/u }).querySelector('span')!.className).toContain('max-lg:outline-gold/45')
  })
})
