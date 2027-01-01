import { configure } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { features } from '../config/features'

// Las pruebas de apuntarse siguen comprobando esa parte (oculta en la v1); las que prueban que
// está oculta lo apagan ellas mismas.
beforeEach(() => { features.participation = true })

// Las pruebas simulan el backend con rutas relativas (/api/...). Un VITE_API_URL en el
// .env.local de quien las ejecuta no debe cambiarlas.
vi.stubEnv('VITE_API_URL', '')

// findBy*/waitFor esperan hasta 5 s en lugar de 1 s antes de dar la prueba por fallida.
configure({ asyncUtilTimeout: 5_000 })

// jsdom no implementa el scroll de la ventana; la app lo usa al cambiar de página.
window.scrollTo = (() => undefined) as typeof window.scrollTo
// Tampoco el de los elementos (en el móvil se desplaza la zona del contenido, no la ventana).
Element.prototype.scrollTo = (() => undefined) as typeof Element.prototype.scrollTo

// Cada prueba empieza sin tablas guardadas en memoria. Se carga aquí (y no arriba) para no fijar
// el cliente de la API antes de que alguna prueba cambie VITE_API_URL.
afterEach(async () => { (await import('../features/students/studentsApi')).invalidateRows() })
