import { apiRequest } from '../../api/client'

export type SchoolText = {
  section: 'cinturones' | 'estilos' | 'formas' | 'cursos' | 'salas' | 'clases'
  field: 'nombre' | 'tema' | 'descripcion'
  original: string
  /** Sin traducir: null. Si es igual en los dos idiomas, el mismo texto. */
  text: string | null
}

export const getSchoolTexts = (language: string) => apiRequest<SchoolText[]>(`/api/database/translations/${language}`)
export const saveSchoolTexts = (language: string, changes: { original: string; text: string | null }[]) =>
  apiRequest(`/api/database/translations/${language}`, { method: 'PUT', body: JSON.stringify({ changes }) })
