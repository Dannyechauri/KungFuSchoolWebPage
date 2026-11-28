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
