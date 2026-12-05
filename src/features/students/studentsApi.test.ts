import { afterEach, describe, expect, it, vi } from 'vitest'
import { getGrades, getStudents, updateStudent } from './studentsApi'

afterEach(() => vi.unstubAllGlobals())

const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } })

describe('tablas guardadas un minuto', () => {
  it('dos pantallas que piden la misma tabla hacen una sola petición; al guardar, se vuelve a pedir', async () => {
    const fetchMock = vi.fn(async (url: string) => json(url.includes('/alumnos/rows/') ? {} : []))
    vi.stubGlobal('fetch', fetchMock)
    const reads = () => fetchMock.mock.calls.filter(([url]) => url === '/api/database/tables/alumnos/rows?limit=500').length

    await Promise.all([getStudents(), getStudents()])
    await getStudents()
    await getGrades()
    expect(reads()).toBe(1)

    await updateStudent('10', { activo: false })
    await getStudents()
    expect(reads()).toBe(2)
  })
})
