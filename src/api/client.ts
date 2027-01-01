import { noteAnswer, noteFailure } from './connection'

const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/u, '')

/** Tiempo máximo de espera de una petición antes de dar el error de servidor sin respuesta. */
export const requestTimeoutMs = 15_000

export class ApiRequestError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
  }
}

type UnauthorizedListener = () => void
const unauthorizedListeners = new Set<UnauthorizedListener>()

/**
 * Avisa cuando el backend responde 401 a una petición con sesión (sesión caducada
 * o cerrada desde otro sitio), para volver al login en vez de dejar la pantalla
 * con errores. Devuelve la función para dejar de escuchar.
 */
export function onUnauthorized(listener: UnauthorizedListener) {
  unauthorizedListeners.add(listener)
  return () => { unauthorizedListeners.delete(listener) }
}

// Un 401 en el login significa credenciales incorrectas, no sesión caducada.
const pathsWithoutSession = new Set(['/api/auth/login'])

export async function apiRequest<Response>(path: string, options: RequestInit = {}) {
  // Temporizador propio en vez de AbortSignal.timeout/any, que faltan en Safari antiguos.
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, requestTimeoutMs)
  const callerSignal = options.signal
  const abortFromCaller = () => controller.abort()
  if (callerSignal?.aborted) controller.abort()
  callerSignal?.addEventListener('abort', abortFromCaller, { once: true })

  let response: globalThis.Response
  try {
    response = await fetch(`${apiUrl}${path}`, {
      ...options,
      signal: controller.signal,
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
  } catch (error) {
    if (callerSignal?.aborted) throw error
    noteFailure()
    if (timedOut) throw new ApiRequestError('El servidor no responde. Inténtalo de nuevo en unos segundos.', 0)
    throw new ApiRequestError('No se pudo conectar con el servidor. Revisa la conexión e inténtalo de nuevo.', 0)
  } finally {
    clearTimeout(timer)
    callerSignal?.removeEventListener('abort', abortFromCaller)
  }

  // 502–504: el servidor intermedio contesta, pero la escuela no (p. ej. mientras se actualiza).
  if (response.status >= 502 && response.status <= 504) noteFailure()
  else noteAnswer()

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    if (response.status === 401 && !pathsWithoutSession.has(path)) {
      for (const listener of unauthorizedListeners) listener()
    }
    throw new ApiRequestError(body?.message ?? 'No se pudo completar la solicitud.', response.status)
  }

  return response.json() as Promise<Response>
}
