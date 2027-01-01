import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { features } from '../config/features'
import { ProfilePage } from './ProfilePage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function profile(learning: { percent: number; updatedOn: string } | null) {
  return {
    student: { id: 1, name: 'Marc Soler', email: null, birthDate: null, joinedOn: '2024-01-10', active: true, isInstructor: false, mainStyle: { id: 3, name: 'Shaolin' } },
    grade: { id: 4, name: 'Cinta Naranja', beltColor: 'Naranja', order: 3, requiredForms: 2, style: { id: 3, name: 'Shaolin' } },
    knownForms: [
      { id: 9, name: 'Forma anterior', description: null, style: 'Ving Tsun', learnedOn: '2024-03-10' },
      { id: 10, name: 'Wu Bu Quan', description: null, style: 'Shaolin', learnedOn: '2024-05-01' },
    ],
    gradeForms: [
      { id: 10, name: 'Wu Bu Quan', description: null, style: 'Shaolin', optional: false, known: true, learning: null },
      { id: 11, name: 'Lian Bu Quan', description: 'Puños encadenados', style: 'Shaolin', optional: false, known: false, learning },
      { id: 12, name: 'Abanico', description: null, style: 'Taiji', optional: true, known: false, learning: { percent: 100, updatedOn: '2026-01-10' } },
    ],
    instructor: null,
  }
}

function mockApi() {
  let learning: { percent: number; updatedOn: string } | null = null
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/api/me/promotions')) return new Response(JSON.stringify([]), { status: 200 })
    if (url.endsWith('/api/me/birthdays/today')) {
      return new Response(JSON.stringify([{ id: 2, name: 'Ana Sol' }]), { status: 200 })
    }
    if (url.endsWith('/api/me/forms/11/progress')) {
      if (init?.method === 'DELETE') learning = null
      else learning = { percent: JSON.parse(String(init?.body)).percent, updatedOn: '2026-02-01' }
      return new Response(JSON.stringify({ formId: 11 }), { status: 200 })
    }
    return new Response(JSON.stringify(profile(learning)), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('ProfilePage', () => {
  it('muestra la ficha: grado arriba, lo que estás aprendiendo con su avance, el currículum marcial y los datos plegados', async () => {
    const fetchMock = mockApi()
    const user = userEvent.setup()
    render(<ProfilePage />)

    expect(await screen.findByRole('heading', { name: 'Marc Soler' })).toBeTruthy()
    expect(screen.getByText('Cinta Naranja · Shaolin')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Lo que estás aprendiendo' })).toBeTruthy()
    expect(screen.getByText('1 de 2 obligatorias')).toBeTruthy()
    // La opcional, en su bloque: mueve su avance, pero no la puede quitar; al 100 % explica qué falta.
    const optional = within(screen.getByRole('list', { name: 'Opcionales' }))
    expect(optional.getByText('Taiji')).toBeTruthy()
    expect(optional.getByText('Cuando la escuela lo confirme, pasará a tu currículum marcial.')).toBeTruthy()
    expect(optional.getByText('Guardar avance')).toBeTruthy()
    expect(optional.queryByText('Dejar de aprender')).toBeNull()
    // Wu Bu Quan sale en lo que aprendes (Sabida) y en el currículum marcial, que se ve sin desplegar,
    // agrupado por estilo y con el de su grado primero.
    expect(screen.getAllByText('Wu Bu Quan')).toHaveLength(2)
    expect(screen.getAllByText('Sabida')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Mi currículum marcial' })).toBeTruthy()
    expect(screen.getAllByRole('region', { name: /^Currículum de/u }).map((region) => region.getAttribute('aria-label'))).toEqual(['Currículum de Shaolin', 'Currículum de Ving Tsun'])
    expect(screen.getByText('Forma anterior').closest('details')).toBeNull()
    expect(screen.getByText('Estilo principal').closest('details')?.open).toBe(false)
    expect(screen.queryByText('Ana Sol')).toBeNull()

    const [markLearning] = screen.getAllByRole('button', { name: 'Empezar a aprenderla' })
    await user.click(markLearning!)
    await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Avance en Lian Bu Quan' }).getAttribute('aria-valuenow')).toBe('0'))

    fireEvent.change(screen.getByLabelText('Porcentaje de avance en Lian Bu Quan'), { target: { value: '45' } })
    await user.click(within(screen.getByRole('list', { name: 'Obligatorias' })).getByRole('button', { name: 'Guardar avance' }))
    await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Avance en Lian Bu Quan' }).getAttribute('aria-valuenow')).toBe('45'))
    expect(screen.getByRole('status').textContent).toContain('45%')
    const puts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')
    expect(JSON.parse(String(puts.at(-1)?.[1]?.body))).toEqual({ percent: 45 })

    await user.click(screen.getByRole('button', { name: 'Dejar de aprender' }))
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Empezar a aprenderla' })).toHaveLength(1))
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true)
  })

  it('con todas las obligatorias al 100 % avisa de que está listo para examen; las sabidas se agrupan por estilo', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/api/me/birthdays/today') || url.endsWith('/api/me/promotions')) return new Response(JSON.stringify([]), { status: 200 })
      if (url.endsWith('/api/me/exam')) return new Response(JSON.stringify({ nextGrade: 'Cinta Azul' }), { status: 200 })
      return new Response(JSON.stringify(profile({ percent: 100, updatedOn: '2026-02-01' })), { status: 200 })
    }))
    render(<ProfilePage />)
    expect((await screen.findAllByText('100%')).length).toBeGreaterThan(0)
    expect(screen.queryByText(/validar/u)).toBeNull()
    expect((await screen.findByRole('region', { name: 'Listo para examen' })).textContent).toContain('examen de Cinta Azul')
    const headings = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
    expect(headings).toEqual(['Obligatorias · 2 de 2', 'Opcionales', 'Shaolin · 1', 'Ving Tsun · 1'])
  })

  it('a un usuario no wushu le enseña solo sus datos, sin cinturón ni formas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/api/me/promotions')) return new Response(JSON.stringify([]), { status: 200 })
      const base = profile(null)
      return new Response(JSON.stringify({ ...base, student: { ...base.student, wushu: false }, grade: null, knownForms: [], gradeForms: [] }), { status: 200 })
    }))
    render(<ProfilePage />)

    expect(await screen.findByRole('heading', { name: 'Marc Soler' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Mis datos' })).toBeTruthy()
    expect(screen.getByText('Correo electrónico')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Formas de tu grado' })).toBeNull()
    expect(screen.queryByText('Sin grado asignado')).toBeNull()
    expect(screen.queryByText('Estilo principal')).toBeNull()
    expect(screen.queryByText('Formas que ya sabes')).toBeNull()
    // Círculo con iniciales en lugar del cinturón; el tipo no se nombra al usuario.
    expect(screen.getByText('MS')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/wushu/iu)
  })

  it('a quien practica wushu sin cinturón no le enseña nada de cinturones; su currículum, solo si ya sabe formas', async () => {
    const show = (knownForms: unknown[]) => {
      vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        if (url.endsWith('/api/me/promotions') || url.endsWith('/api/me/electives')) return new Response(JSON.stringify([]), { status: 200 })
        const base = profile(null)
        return new Response(JSON.stringify({ ...base, student: { ...base.student, wushu: true, mainStyle: { id: 8, name: 'Tai Chi Yang' } }, grade: null, gradeForms: [], knownForms }), { status: 200 })
      }))
      return render(<ProfilePage />)
    }
    const view = show([])
    expect(await screen.findByRole('heading', { name: 'Marc Soler' })).toBeTruthy()
    expect(screen.getAllByText('Tai Chi Yang').length).toBeGreaterThan(0)
    expect(screen.getByText('MS')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Mis datos' })).toBeTruthy()
    for (const text of ['Sin grado asignado', 'Lo que estás aprendiendo', 'Mi currículum marcial']) expect(screen.queryByText(text)).toBeNull()
    view.unmount()

    show(profile(null).knownForms)
    expect(await screen.findByRole('heading', { name: 'Mi currículum marcial' })).toBeTruthy()
    expect(screen.queryByText('Lo que estás aprendiendo')).toBeNull()
  })

  it('con optativas: tres bloques en el grado y, en cinturones anteriores, pide la que hizo y queda pendiente', async () => {
    const calls: { url: string; init?: RequestInit }[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init })
      if (url.endsWith('/api/me/promotions')) return new Response(JSON.stringify([]), { status: 200 })
      if (url.endsWith('/api/me/exam')) return new Response(JSON.stringify({ nextGrade: null }), { status: 200 })
      if (url.endsWith('/api/me/electives') && init?.method === 'POST') return new Response(JSON.stringify({ status: 'PENDIENTE' }), { status: 201 })
      if (url.endsWith('/api/me/electives')) {
        return new Response(JSON.stringify([
          { gradeId: 2, name: 'Cinta Blanca', beltColor: 'Blanco', order: 1, current: false, required: 1, electives: [] },
          { gradeId: 3, name: 'Cinta Amarilla', beltColor: 'Amarillo', order: 2, current: false, required: 1, electives: [
            { formId: 30, name: 'Lanza', style: 'Shaolin', status: 'PENDIENTE', known: false, requestedOn: '2026-12-10', reviewedOn: null },
          ] },
          { gradeId: 4, name: 'Cinta Naranja', beltColor: 'Naranja', order: 3, current: true, required: 2, electives: [] },
        ]), { status: 200 })
      }
      if (url.includes('/api/me/electives/candidates?gradeId=2')) {
        return new Response(JSON.stringify([{ formId: 9, name: 'Forma anterior', style: 'Ving Tsun', known: true }, { formId: 40, name: 'Palo', style: 'Shaolin', known: false }]), { status: 200 })
      }
      const base = profile(null)
      return new Response(JSON.stringify({ ...base, gradeForms: [
        ...base.gradeForms,
        { id: 13, name: 'Abanico doble', description: null, style: 'Taiji', optional: true, elective: true, known: false, learning: null },
      ] }), { status: 200 })
    }))
    const user = userEvent.setup()
    render(<ProfilePage />)

    expect(await screen.findByRole('heading', { name: 'Obligatorias · 1 de 2' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Optativas · 1 de 2' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Opcionales' })).toBeTruthy()
    expect(within(screen.getByRole('list', { name: 'Optativas' })).getByText('Abanico doble')).toBeTruthy()
    expect(within(screen.getByRole('list', { name: 'Opcionales' })).getByText('Abanico')).toBeTruthy()

    // Recuadro de pendientes: cuántas faltan en total y, por cinturón, cuántas lleva indicadas; la
    // petición que espera, y «Indicar» solo donde quedan huecos (el Amarillo ya está lleno).
    const pending = screen.getByRole('region', { name: 'Te falta 1 optativa por indicar' })
    expect(within(pending).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Cinta Blanca0 de 1 indicada'),
      expect.stringContaining('Cinta Amarilla1 de 1 indicada'),
    ])
    expect(within(pending).getByText('Pendiente de revisar')).toBeTruthy()
    expect(within(pending).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Indicar optativa de Cinta Blanca'])
    await user.click(within(pending).getByRole('button', { name: 'Indicar optativa de Cinta Blanca' }))
    const picker = screen.getByRole('dialog', { name: 'Optativa de Cinta Blanca' })
    await user.click(within(picker).getByRole('radio', { name: /Forma anterior/u }))
    // Pide confirmación con lo que va a pasar antes de enviar.
    await user.click(within(picker).getByRole('button', { name: 'Pedir' }))
    expect(calls.some((call) => call.init?.method === 'POST')).toBe(false)
    expect(within(picker).getByRole('group', { name: 'Confirmar' }).textContent).toContain('¿Indicar Forma anterior como la optativa que hiciste en Cinta Blanca?')
    await user.click(within(picker).getByRole('button', { name: 'Sí, pedir' }))
    await waitFor(() => expect(calls.some((call) => call.init?.method === 'POST' && call.url.endsWith('/api/me/electives')
      && String(call.init.body) === JSON.stringify({ gradeId: 2, formId: 9 }))).toBe(true))
    expect(await screen.findByText('Petición enviada. La escuela revisará tu optativa de Cinta Blanca.')).toBeTruthy()
  })

  it('una obligatoria eximida se ve en su cinturón, y el hueco de uno superado se puede indicar', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/api/me/promotions')) return new Response(JSON.stringify([]), { status: 200 })
      if (url.endsWith('/api/me/electives')) {
        return new Response(JSON.stringify([
          { gradeId: 2, name: 'Cinta Blanca', beltColor: 'Blanco', order: 1, current: false, required: 1, electives: [], exemptions: [{ formId: 50, name: 'Puño largo', style: 'Shaolin' }] },
          { gradeId: 4, name: 'Cinta Naranja', beltColor: 'Naranja', order: 3, current: true, required: 1, electives: [], exemptions: [{ formId: 51, name: 'Bastón', style: 'Shaolin' }] },
        ]), { status: 200 })
      }
      return new Response(JSON.stringify(profile(null)), { status: 200 })
    }))
    render(<ProfilePage />)
    expect(within(await screen.findByRole('list', { name: 'Obligatorias eximidas' })).getByText('Bastón')).toBeTruthy()
    expect(screen.getByText('Incluye 1 más en lugar de Bastón.')).toBeTruthy()
    const pending = screen.getByRole('region', { name: 'Te falta 1 optativa por indicar' })
    expect(within(pending).getByText('Incluye 1 más en lugar de Puño largo.')).toBeTruthy()
    expect(within(pending).getByRole('button', { name: 'Indicar optativa de Cinta Blanca' })).toBeTruthy()
    expect(within(screen.getByRole('list', { name: 'Eximidas en cinturones anteriores' })).getByText('Puño largo')).toBeTruthy()
  })

  it('con el currículum de cinturones anteriores completo, el recuadro de pendientes no sale', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/api/me/promotions')) return new Response(JSON.stringify([]), { status: 200 })
      if (url.endsWith('/api/me/electives')) {
        return new Response(JSON.stringify([
          { gradeId: 2, name: 'Cinta Blanca', beltColor: 'Blanco', order: 1, current: false, required: 1, electives: [
            { formId: 9, name: 'Forma anterior', style: 'Ving Tsun', status: 'APROBADA', known: true, requestedOn: '2026-12-01', reviewedOn: '2026-12-02' },
          ] },
          { gradeId: 4, name: 'Cinta Naranja', beltColor: 'Naranja', order: 3, current: true, required: 0, electives: [] },
        ]), { status: 200 })
      }
      return new Response(JSON.stringify(profile(null)), { status: 200 })
    }))
    render(<ProfilePage />)
    expect(await screen.findByRole('heading', { name: 'Mi currículum marcial' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: /optativas? por indicar|revisando/u })).toBeNull()
  })

  it('cuando la escuela ha aceptado todo, avisa una vez de que el currículum está completo y «Entendido» lo quita', async () => {
    const calls: { url: string; init?: RequestInit }[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init })
      if (url.endsWith('/api/me/promotions')) return new Response(JSON.stringify([]), { status: 200 })
      if (url.endsWith('/api/me/curriculum-notice/acknowledge')) return new Response(JSON.stringify({ acknowledged: true }), { status: 200 })
      if (url.endsWith('/api/me/curriculum-notice')) return new Response(JSON.stringify({ complete: true }), { status: 200 })
      if (url.endsWith('/api/me/electives')) {
        return new Response(JSON.stringify([
          { gradeId: 2, name: 'Cinta Blanca', beltColor: 'Blanco', order: 1, current: false, required: 1, electives: [
            { formId: 9, name: 'Forma anterior', style: 'Ving Tsun', status: 'APROBADA', known: true, requestedOn: '2026-12-01', reviewedOn: '2026-12-02' },
          ] },
        ]), { status: 200 })
      }
      return new Response(JSON.stringify(profile(null)), { status: 200 })
    }))
    const user = userEvent.setup()
    render(<ProfilePage />)
    const done = await screen.findByRole('region', { name: '¡Tu currículum marcial está completo!' })
    await user.click(within(done).getByRole('button', { name: 'Entendido' }))
    expect(screen.queryByRole('region', { name: '¡Tu currículum marcial está completo!' })).toBeNull()
    await waitFor(() => expect(calls.some((call) => call.init?.method === 'POST' && call.url.endsWith('/api/me/curriculum-notice/acknowledge'))).toBe(true))
  })

  it('sin optativas en ningún cinturón ni nada pendiente, no salen ni los bloques ni el recuadro de pendientes', async () => {
    mockApi()
    render(<ProfilePage />)
    expect(await screen.findByRole('heading', { name: 'Lo que estás aprendiendo' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: /^Optativas/u })).toBeNull()
    expect(screen.queryByRole('region', { name: /optativas? por indicar|revisando/u })).toBeNull()
  })

  it('muestra la felicitación del ascenso hasta confirmar recepción', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/api/me/birthdays/today')) return new Response(JSON.stringify([]), { status: 200 })
      if (url.endsWith('/api/me/promotions')) {
        return new Response(JSON.stringify([{ id_aviso: '19', grado_anterior: 'Cinta Verde', grado_nuevo: 'Cinta Azul' }]), { status: 200 })
      }
      if (url.endsWith('/api/me/promotions/19/acknowledge') && init?.method === 'POST') {
        return new Response(JSON.stringify({ acknowledged: true }), { status: 200 })
      }
      return new Response(JSON.stringify(profile(null)), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    render(<ProfilePage />)

    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.getByText('Cinta Verde')).toBeTruthy()
    expect(screen.getByText('Cinta Azul')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Confirmar recepción' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/me/promotions/19/acknowledge', expect.objectContaining({ method: 'POST' }))
  })

  it('no muestra Logros en la v1, porque el ranking está oculto', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/api/me/birthdays/today') || url.endsWith('/api/me/promotions')) return new Response(JSON.stringify([]), { status: 200 })
      return new Response(JSON.stringify(profile(null)), { status: 200 })
    }))
    render(<ProfilePage />)
    expect(await screen.findByText('Mis datos')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Logros' })).toBeNull()
  })

  it('abre la ventana de logros con las medallas de los rankings mensuales', async () => {
    features.performance = true
    onTestFinished(() => { features.performance = false })
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/api/me/birthdays/today') || url.endsWith('/api/me/promotions')) return new Response(JSON.stringify([]), { status: 200 })
      if (url.endsWith('/api/me/achievements')) {
        return new Response(JSON.stringify([
          { month: '2026-10', category: 'overall', medal: 'GOLD', points: 12 },
          { month: '2026-10', category: 'cardio', medal: 'BRONZE', points: 4 },
          { month: '2026-09', category: 'forms', medal: 'SILVER', points: 1 },
        ]), { status: 200 })
      }
      return new Response(JSON.stringify(profile(null)), { status: 200 })
    }))
    const user = userEvent.setup()
    render(<ProfilePage />)

    await user.click(await screen.findByRole('button', { name: 'Logros' }))
    const dialog = await screen.findByRole('dialog', { name: 'Logros' })
    expect(await screen.findByText('octubre de 2026')).toBeTruthy()
    expect(screen.getByText('septiembre de 2026')).toBeTruthy()
    expect(screen.getByText('Absoluto')).toBeTruthy()
    expect(screen.getByLabelText('Oro: 1')).toBeTruthy()
    expect(screen.getByLabelText('Plata: 1')).toBeTruthy()
    expect(screen.getByLabelText('Bronce: 1')).toBeTruthy()
    expect(dialog).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
