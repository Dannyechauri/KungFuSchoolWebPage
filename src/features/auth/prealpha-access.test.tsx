import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { CalendarManagementPage } from '../calendar/CalendarManagementPage'
import { AppLayout } from '../../layouts/AppLayout'
import { AuthProvider } from './AuthProvider'
import { AuthContext, type AuthUser } from './authContext'
import { version } from '../../../package.json'

const mockedFetch = vi.fn()

function jsonResponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function sessionFor(role: AuthUser['role']): AuthUser {
  return { authenticated: true, role, userId: 7, displayName: `Cuenta ${role}` }
}

function renderLayout(role: AuthUser['role']) {
  const user = sessionFor(role)
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={{ user, isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
        <AppLayout />
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

describe('acceso de prealfa en la web', () => {
  beforeEach(() => {
    mockedFetch.mockReset()
    vi.stubGlobal('fetch', mockedFetch)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('da «Alumnos» al instructor, sin «Datos» ni «Inicio» en el menú', () => {
    renderLayout('INSTRUCTOR')

    expect(screen.getByRole('link', { name: /calendario/i })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /mi rendimiento/i })).toBeNull()
    expect(screen.getByRole('link', { name: /alumnos/i }).getAttribute('href')).toBe('/alumnos')
    expect(screen.queryByRole('link', { name: /datos/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /inicio/i })).toBeNull()
  })

  it('da «Inicio» y «Gestión» a la cuenta administrativa, sin «Datos» en el menú', () => {
    renderLayout('ADMIN')

    expect(screen.getByRole('link', { name: /inicio/i })).toBeTruthy()
    expect(screen.getByRole('link', { name: /gestión/i }).getAttribute('href')).toBe('/gestion')
    expect(screen.queryByRole('link', { name: /datos/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /mi rendimiento/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /mi ficha/i })).toBeNull()
  })

  it('«Avisar de un fallo» abre el formulario con la pantalla y el dispositivo ya puestos', () => {
    renderLayout('USER')
    const link = screen.getByRole('link', { name: 'Avisar de un fallo' })
    const url = new URL(link.getAttribute('href') ?? '')
    expect(url.searchParams.get('usp')).toBe('pp_url')
    expect(url.searchParams.get('entry.1991004318')).toBe('Hoy / Inicio')
    expect(url.searchParams.get('entry.932470149')).toMatch(/ · v\d/u)
    expect(link.getAttribute('target')).toBe('_blank')
  })

  it('en el ordenador, el menú se pliega y se despliega sin perder los enlaces, y lo recuerda', async () => {
    const user = userEvent.setup()
    window.localStorage.removeItem('wushu-menu-plegado')
    renderLayout('ADMIN')
    await user.click(screen.getByRole('button', { name: 'Plegar menú' }))
    expect(screen.getByRole('link', { name: /gestión/i }).getAttribute('href')).toBe('/gestion')
    expect(window.localStorage.getItem('wushu-menu-plegado')).toBe('1')
    await user.click(screen.getByRole('button', { name: 'Abrir menú' }))
    expect(screen.getByRole('button', { name: 'Plegar menú' })).toBeTruthy()
    expect(window.localStorage.getItem('wushu-menu-plegado')).toBe('0')
  })

  it('abre Ajustes con la rueda: contraseña, instalar, llamar y escribir a la escuela, cerrar sesión y versión', async () => {
    const user = userEvent.setup()
    renderLayout('ADMIN')
    // En el ordenador, la tarjeta de abajo del menú dice quién eres y con qué tipo de cuenta.
    expect(screen.getByRole('button', { name: /Admin.*Ajustes$|Instructor.*Ajustes$|Alumno.*Ajustes$/u })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Ajustes' }))
    const settings = screen.getByRole('dialog', { name: 'Ajustes' })
    expect(within(settings).getByText('Cambiar contraseña')).toBeTruthy()
    expect(within(settings).getByText('Instalar la app en el móvil')).toBeTruthy()
    expect(within(settings).getByRole('link', { name: /Llamar a la escuela/u }).getAttribute('href')).toBe('tel:+34934536788')
    expect(within(settings).getByRole('link', { name: /Escribir a la escuela/u }).getAttribute('href')).toBe('mailto:appwushubarcelona@gmail.com')
    expect(within(settings).getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy()
    expect(within(settings).getByText(new RegExp(`Versión ${version}`, 'u'))).toBeTruthy()
    expect(screen.queryByText(/herramienta de administración/i)).toBeNull()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('menú de cinco por perfil, con «Hoy» (o «Inicio») en el centro', () => {
    const links = () => within(screen.getByRole('navigation', { name: 'Navegación principal' })).getAllByRole('link').map((link) => link.textContent)
    renderLayout('USER')
    expect(links()).toEqual(['Calendario', 'Actividades', 'Hoy', 'Enciclopedia', 'Mi ficha'])
    cleanup()
    renderLayout('INSTRUCTOR')
    // El instructor tiene su ficha dentro de Alumnos («Tu ficha»).
    expect(links()).toEqual(['Calendario', 'Actividades', 'Hoy', 'Alumnos', 'Enciclopedia'])
    cleanup()
    renderLayout('ADMIN')
    expect(links()).toEqual(['Calendario', 'Actividades', 'Inicio', 'Gestión', 'Enciclopedia'])
  })

  it('usa un único menú de navegación, que en el móvil va abajo', () => {
    renderLayout('USER')
    expect(screen.getAllByRole('navigation', { name: 'Navegación principal' })).toHaveLength(1)
  })

  it('ofrece Mi ficha al alumno en el menú y oculta el registro de entrenamiento', () => {
    renderLayout('USER')
    expect(screen.getByRole('link', { name: /mi ficha/i }).getAttribute('href')).toBe('/mi-ficha')
    // En la v1 el registro de entrenamiento está oculto (features.performance).
    expect(screen.queryByRole('link', { name: /mi rendimiento/i })).toBeNull()
  })

  it('suma cancelaciones, solicitudes y respuestas de evento en el contador de Calendario', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/performance/confirmations/pending')) return Promise.resolve(jsonResponse([]))
      if (url.endsWith('/api/me/promotions')) return Promise.resolve(jsonResponse([]))
      if (url.endsWith('/api/calendar/cancellation-notifications')) {
        return Promise.resolve(jsonResponse([{ id_aviso: 1 }, { id_aviso: 2 }]))
      }
      if (url.endsWith('/api/calendar/event-notifications')) {
        return Promise.resolve(jsonResponse({ requests: [{ id_curso_agendado: 3 }], responses: [{ id_aviso: 4 }] }))
      }
      throw new Error(`Ruta inesperada en prueba: ${url}`)
    })
    renderLayout('INSTRUCTOR')

    expect(await screen.findByLabelText('4 avisos de calendario pendientes')).toBeTruthy()
  })

  it('avisa al administrador de las respuestas de los instructores en Calendario', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/calendar/event-notifications')) {
        return Promise.resolve(jsonResponse({ requests: [], responses: [{ id_aviso: 9 }] }))
      }
      throw new Error(`Ruta inesperada en prueba: ${url}`)
    })
    renderLayout('ADMIN')

    expect(await screen.findByLabelText('1 aviso de calendario pendiente')).toBeTruthy()
  })

  it('muestra al alumno sus datos y las formas que sabe', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(sessionFor('USER')))
      if (url.endsWith('/api/me/profile')) return Promise.resolve(jsonResponse({
        student: { id: 7, name: 'Marc Soler', email: 'marc@example.invalid', birthDate: '2001-05-09', joinedOn: '2020-09-01', active: true, isInstructor: false },
        grade: { id: 3, name: 'Cinta Verde', beltColor: 'Verde', order: 3, requiredForms: 2 },
        knownForms: [{ id: 11, name: 'Wu Bu Quan', description: 'Cinco pasos', style: 'Changquan', learnedOn: '2021-02-15' }],
        gradeForms: [
          { id: 11, name: 'Wu Bu Quan', style: 'Changquan', optional: false, known: true },
          { id: 12, name: 'Gong Li Quan', style: 'Changquan', optional: false, known: false },
        ],
        instructor: null,
      }))
      throw new Error(`Ruta inesperada en prueba: ${url}`)
    })

    render(
      <MemoryRouter initialEntries={['/mi-ficha']}>
        <App />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Marc Soler' })).toBeTruthy()
    expect(screen.queryByText('Matrícula')).toBeNull()
    expect(screen.getByText('15 de febrero de 2021')).toBeTruthy()
    expect(screen.getByText('1 de 2 obligatorias')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Empezar a aprenderla' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Como instructor' })).toBeNull()
  })

  it('«Programar clases» solo tiene sesiones y horarios; cursos y salas están en Gestión (C2)', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/calendar/courses')) return Promise.resolve(jsonResponse([]))
      if (url.endsWith('/api/calendar/instructors')) return Promise.resolve(jsonResponse([]))
      if (url.endsWith('/api/calendar/rooms')) return Promise.resolve(jsonResponse([]))
      if (url.endsWith('/api/calendar/recurring-rules')) return Promise.resolve(jsonResponse([]))
      throw new Error(`Ruta inesperada en prueba: ${url}`)
    })

    const renderManagement = (role: AuthUser['role']) => render(
      <MemoryRouter initialEntries={['/calendario/gestionar']}>
        <AuthContext.Provider value={{ user: sessionFor(role), isCheckingSession: false, login: async () => undefined, logout: async () => undefined }}>
          <Routes><Route path="/calendario/gestionar" element={<CalendarManagementPage />} /></Routes>
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    renderManagement('INSTRUCTOR')
    expect(await screen.findByRole('button', { name: 'Horarios' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Salas' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cursos' })).toBeNull()
    cleanup()

    renderManagement('ADMIN')
    expect(await screen.findByRole('button', { name: 'Horarios' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Salas' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cursos' })).toBeNull()
  })

  it('permite al alumno entrar en la web con el calendario en solo lectura', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse({ message: 'Sin sesión' }, 401))
      if (url.endsWith('/api/auth/login')) return Promise.resolve(jsonResponse(sessionFor('USER')))
      if (url.endsWith('/api/calendar/rooms')) return Promise.resolve(jsonResponse([]))
      if (url.startsWith('/api/calendar/events')) return Promise.resolve(jsonResponse([]))
      throw new Error(`Ruta inesperada en prueba: ${url}`)
    })
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/calendario']}>
        <App />
      </MemoryRouter>,
    )

    await user.type(await screen.findByLabelText('Correo electrónico'), 'alumno@example.invalid')
    await user.type(screen.getByLabelText('Contraseña'), 'password-test')
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect(await screen.findByRole('heading', { name: /^Calendario$/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '+ Programar clases' })).toBeNull()
    expect(screen.queryByRole('link', { name: /datos/i })).toBeNull()
    expect(mockedFetch.mock.calls.some(([url]) => String(url).endsWith('/api/auth/logout'))).toBe(false)
  })

  it('redirige al alumno que intenta acceder a la gestión de agenda', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(sessionFor('USER')))
      if (url.endsWith('/api/calendar/rooms')) return Promise.resolve(jsonResponse([]))
      if (url.startsWith('/api/calendar/events')) return Promise.resolve(jsonResponse([]))
      throw new Error(`Ruta inesperada en prueba: ${url}`)
    })

    render(
      <MemoryRouter initialEntries={['/calendario/gestionar']}>
        <App />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: /^Calendario$/ })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Programar clases' })).toBeNull()
  })

  it('permite al instructor acceder a la consulta de datos', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(sessionFor('INSTRUCTOR')))
      if (url.endsWith('/api/database/tables')) return Promise.resolve(jsonResponse(['alumnos', 'cursos', 'formas', 'estilos', 'cursos_agendados', 'horarios_recurrentes']))
      if (url.startsWith('/api/database/tables/')) return Promise.resolve(jsonResponse([]))
      if (url.endsWith('/api/calendar/rooms')) return Promise.resolve(jsonResponse([]))
      if (url.startsWith('/api/calendar/events')) return Promise.resolve(jsonResponse([]))
      throw new Error(`Ruta inesperada en prueba: ${url}`)
    })

    render(
      <MemoryRouter initialEntries={['/datos']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Datos de la escuela' })).toBeTruthy()
    // El modo avanzado (todas las tablas) es solo para administración.
    expect(screen.queryByRole('button', { name: 'Modo avanzado' })).toBeNull()
  })

  it('abre la app en «Hoy» para alumnos e instructores', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(sessionFor('USER')))
      return Promise.resolve(jsonResponse([]))
    })

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Hola, Cuenta' })).toBeTruthy()
  })

  it('lleva fuera de Mi rendimiento a quien entra por la dirección directa, porque en la v1 está oculto', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(sessionFor('USER')))
      return Promise.resolve(jsonResponse([]))
    })

    render(
      <MemoryRouter initialEntries={['/mi-desempeno']}>
        <App />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('link', { name: /mi ficha/i })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Mi rendimiento' })).toBeNull()
    expect(mockedFetch.mock.calls.some(([url]) => String(url).includes('/api/performance/'))).toBe(false)
  })

  it('redirige a /calendario cuando un usuario sin sesión accede a /calendario/gestionar', async () => {
    mockedFetch.mockImplementation((url: string) => {
      if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse({ message: 'Sin sesión' }, 401))
      throw new Error(`Ruta inesperada en prueba: ${url}`)
    })

    render(
      <MemoryRouter initialEntries={['/calendario/gestionar']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('button', { name: 'Iniciar sesión' })).toBeTruthy()
  })
})
