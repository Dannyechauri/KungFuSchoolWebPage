import { useSyncExternalStore } from 'react'
import { apiRequest } from '../api/client'
import { currentLanguage, onSchoolTexts, schoolText, setSchoolTexts } from './i18n'

/** Trae lo que escribe la escuela en el idioma activo. En castellano no hace falta; si falla, se ve lo que hubiera. */
export async function loadSchoolTexts() {
  if (currentLanguage() === 'es') return
  try {
    const texts = await apiRequest<Record<string, string>>(`/api/me/translations/${currentLanguage()}`)
    if (texts && typeof texts === 'object' && !Array.isArray(texts)) setSchoolTexts(texts)
  } catch {
    // Se queda en castellano: no impide usar la app.
  }
}

/** Una descripción de la escuela en el idioma activo; se actualiza cuando llegan las traducciones. */
export const useSchoolText = (text: string) => useSyncExternalStore(onSchoolTexts, () => schoolText(text))
