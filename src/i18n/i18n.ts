import { catalan, catalanPatterns } from './ca'
import { reloadWithSplash } from './languageSplash'

// Idioma de la app (ticket #33): castellano o catalán. Por defecto, el del móvil (si está en catalán, la
// app sale en catalán); en Ajustes se puede fijar. El código está escrito en castellano y el diccionario
// (ca.ts) da la traducción: si falta una frase, se ve en castellano.
export type Language = 'es' | 'ca'
export type LanguagePreference = Language | 'system'

export const LANGUAGE_STORAGE_KEY = 'wushu-lang'

export function readLanguagePreference(): LanguagePreference {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    return stored === 'es' || stored === 'ca' ? stored : 'system'
  } catch {
    return 'system'
  }
}

/** El idioma del móvil: catalán si alguno de sus idiomas preferidos lo es (ca, ca-ES, ca-AD…). */
export function systemLanguage(): Language {
  const languages = typeof navigator === 'undefined' ? [] : (navigator.languages?.length ? navigator.languages : [navigator.language])
  return languages.some((value) => /^ca\b/i.test(value ?? '')) ? 'ca' : 'es'
}

export function resolveLanguage(preference: LanguagePreference = readLanguagePreference()): Language {
  return preference === 'system' ? systemLanguage() : preference
}

let active: Language = typeof window === 'undefined' ? 'es' : resolveLanguage()

export const currentLanguage = () => active
/** Código de idioma para fechas y horas (Intl). */
export const currentLocale = () => (active === 'ca' ? 'ca-ES' : 'es-ES')

/** Cambia el idioma de esta visita sin recargar (lo usan las pruebas). */
export function setActiveLanguage(language: Language) {
  active = language
  translations.clear()
}

/** Guarda el idioma elegido y recarga la app (con una pantalla de carga), para que todo (también fechas) salga en el nuevo idioma. */
export function saveLanguagePreference(preference: LanguagePreference) {
  try {
    if (preference === 'system') window.localStorage.removeItem(LANGUAGE_STORAGE_KEY)
    else window.localStorage.setItem(LANGUAGE_STORAGE_KEY, preference)
  } catch {
    // Sin almacenamiento: vale para esta visita.
  }
  reloadWithSplash(resolveLanguage(preference))
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
// Las frases más largas primero, para que «Ver ficha {0}» gane a «Ver {0}».
const patterns = [...catalanPatterns].sort(([a], [b]) => b.length - a.length).map(([spanish, catalanText]) => ({
  // {0:hora} solo admite una hora y {0:num}, un número: para frases cortas que, si no, encajarían con textos de la escuela.
  regex: new RegExp(`^${escape(spanish).replace(/\\\{(\d+):hora\\\}/gu, '(?<p$1>\\d{1,2}:\\d{2})').replace(/\\\{(\d+):num\\\}/gu, '(?<p$1>\\d+)').replace(/\\\{(\d+)\\\}/gu, '(?<p$1>.+?)')}$`, 'u'),
  catalanText,
}))
const translations = new Map<string, string>()

// Lo que escribe la escuela (cinturones, estilos, formas, cursos, salas y descripciones), traducido por el
// admin en Gestión › Traducciones. Llega del servidor (schoolTexts.ts) y se recuerda en este dispositivo,
// para que salga bien desde el principio.
const SCHOOL_STORAGE_KEY = 'wushu-textos-escuela'
let schoolTexts = readSchoolTexts()
const schoolListeners = new Set<() => void>()

function readSchoolTexts(): Map<string, string> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(SCHOOL_STORAGE_KEY) ?? '{}')
    return new Map(Object.entries(stored as Record<string, string>).filter(([, text]) => typeof text === 'string'))
  } catch {
    return new Map()
  }
}

/** Cambia los textos de la escuela y vuelve a traducir lo que ya está en pantalla. */
export function setSchoolTexts(texts: Record<string, string>) {
  schoolTexts = new Map(Object.entries(texts))
  translations.clear()
  try { window.localStorage.setItem(SCHOOL_STORAGE_KEY, JSON.stringify(texts)) } catch { /* solo esta visita */ }
  schoolListeners.forEach((listener) => listener())
  if (active !== 'es') translateNode(document.body)
}

export function onSchoolTexts(listener: () => void) {
  schoolListeners.add(listener)
  return () => { schoolListeners.delete(listener) }
}

/** Un texto entero de la escuela en el idioma activo (p. ej. una descripción, antes de darle formato). */
export const schoolText = (text: string) => (active === 'es' ? text : schoolTexts.get(text.trim()) ?? text)

function translateCore(text: string): string | null {
  const exact = catalan[text]
  if (exact !== undefined) return exact
  const written = schoolTexts.get(text)
  if (written !== undefined) return written
  for (const { regex, catalanText } of patterns) {
    const match = regex.exec(text)
    if (match?.groups) return catalanText.replace(/\{(\d+)\}/gu, (_, index: string) => translatePhrase(match.groups![`p${index}`] ?? ''))
  }
  // «· 2 optativas»: la parte de detrás de un « · » inicial.
  if (text.startsWith('· ')) {
    const rest = translateCore(text.slice(2))
    if (rest !== null) return `· ${rest}`
  }
  // «3 formas», «12 clases futuras»: número y palabras del diccionario.
  const counted = /^(\d+) (.+)$/u.exec(text)
  if (counted && catalan[counted[2]!] !== undefined) return `${counted[1]} ${catalan[counted[2]!]}`
  // Partes separadas por « · » («2 formas · 1 opcional»): solo si todas se traducen (o son números u
  // horas). Si alguna no, es un dato (p. ej. el nombre de un curso, «Clase diaria · mañana») y se deja.
  if (text.includes(' · ')) {
    const parts = text.split(' · ')
    const translated = parts.map((part) => (/^[\d\s:–%/.,-]*$/u.test(part) ? part : translateCore(part)))
    if (translated.every((part) => part !== null)) return translated.join(' · ')
    // Con el nombre de una persona en medio («Sala Tatami · Marta Serra»): solo lo que es de la escuela.
    if (parts.some((part) => schoolTexts.has(part))) return parts.map((part) => schoolTexts.get(part) ?? part).join(' · ')
  }
  return null
}

function translatePhrase(text: string): string {
  return translateCore(text) ?? text
}

/** Traduce un texto de la interfaz al idioma activo (respetando los espacios de alrededor). */
export function t(text: string): string {
  if (active === 'es' || !text.trim()) return text
  const cached = translations.get(text)
  if (cached !== undefined) return cached
  const [, before = '', core = '', after = ''] = /^(\s*)([\s\S]*?)(\s*)$/u.exec(text) ?? []
  const result = `${before}${translatePhrase(core)}${after}`
  translations.set(text, result)
  return result
}

const translatedAttributes = ['placeholder', 'aria-label', 'title', 'alt']

function translateAttributes(element: Element) {
  if (element.closest('[translate="no"]')) return
  for (const attribute of translatedAttributes) {
    const value = element.getAttribute(attribute)
    if (value) {
      const translated = t(value)
      if (translated !== value) element.setAttribute(attribute, translated)
    }
  }
}

function translateNode(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const parent = node.parentElement
    if (!parent || parent.closest('[translate="no"], script, style, textarea')) return
    const value = node.nodeValue ?? ''
    const translated = t(value)
    if (translated !== value) node.nodeValue = translated
    return
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return
  const element = node as Element
  if (element.closest('[translate="no"]')) return
  translateAttributes(element)
  if (element instanceof HTMLScriptElement || element instanceof HTMLStyleElement) return
  element.childNodes.forEach(translateNode)
}

/**
 * Con el catalán activo, traduce lo que se pinta en la página (textos, etiquetas de accesibilidad,
 * textos de ayuda de los campos) en el mismo momento en que aparece o cambia, antes de que se vea.
 * En castellano no hace nada.
 */
export function startTranslating(root: Node = document.body) {
  document.documentElement.lang = active
  if (active === 'es') return () => undefined
  document.title = t(document.title)
  translateNode(root)
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') translateNode(mutation.target)
      else if (mutation.type === 'attributes') translateAttributes(mutation.target as Element)
      else mutation.addedNodes.forEach(translateNode)
    }
  })
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: translatedAttributes })
  return () => observer.disconnect()
}
