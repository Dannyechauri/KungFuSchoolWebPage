import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('apiRequest', () => {
  it('uses the configured API origin and removes its trailing slash', async () => {
    vi.stubEnv('VITE_API_URL', 'https://backend.example.com/')
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)

    const { apiRequest } = await import('./client.js')
    await apiRequest('/api/database/health')

    expect(fetchMock).toHaveBeenCalledWith(
      'https://backend.example.com/api/database/health',
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('keeps API requests relative when no API origin is configured', async () => {
    vi.stubEnv('VITE_API_URL', '')
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)

    const { apiRequest } = await import('./client.js')
    await apiRequest('/api/database/health')

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/database/health',
      expect.objectContaining({ credentials: 'include' }),
    )
  })
})

describe('apiRequest robustness', () => {
  it('turns a network failure into a readable error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const { apiRequest } = await import('./client.js')
    await expect(apiRequest('/api/database/health')).rejects.toMatchObject({ status: 0, message: expect.stringContaining('No se pudo conectar') })
  })

  it('gives up when the server does not answer in time', async () => {
    vi.useFakeTimers()
    try {
      vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      })))
      const { apiRequest, requestTimeoutMs } = await import('./client.js')
      const pending = apiRequest('/api/database/health')
      const assertion = expect(pending).rejects.toMatchObject({ status: 0, message: expect.stringContaining('no responde') })
      await vi.advanceTimersByTimeAsync(requestTimeoutMs + 1)
      await assertion
    } finally {
      vi.useRealTimers()
    }
  })

  it('tells listeners about an expired session, but not about a failed login', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Inicie sesión' }), { status: 401 })))
    const { apiRequest, onUnauthorized } = await import('./client.js')
    const listener = vi.fn()
    const stop = onUnauthorized(listener)
    await expect(apiRequest('/api/auth/login', { method: 'POST', body: '{}' })).rejects.toMatchObject({ status: 401 })
    expect(listener).not.toHaveBeenCalled()
    await expect(apiRequest('/api/calendar/events')).rejects.toMatchObject({ status: 401 })
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
  })
})
