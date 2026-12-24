import { useSyncExternalStore } from 'react'
import { defaultChoice, type MotionChoice } from './motion'

// Probador de animaciones: solo existe con VITE_ANIMATION_LAB=true (la app de pruebas en local). Guarda
// lo elegido en este dispositivo. Cuando se elija, se deja lo ganador fijo y esto se borra.
export const labEnabled = import.meta.env.VITE_ANIMATION_LAB === 'true'
const KEY = 'wushu-motion-lab-2'
const listeners = new Set<() => void>()

function read(): MotionChoice {
  try {
    return { ...defaultChoice, ...JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<MotionChoice> }
  } catch {
    return defaultChoice
  }
}

let current = labEnabled ? read() : defaultChoice
export const motionChoice = () => current

// Deja la elección en el registro del servidor local de pruebas (la ruta no existe: solo se lee la dirección).
function report() {
  if (!labEnabled) return
  const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(current).map(([key, value]) => [key, String(value)])), pantalla: `${window.screen.width}x${window.screen.height}`, guardada: String(window.localStorage.getItem(KEY) !== null) })
  void fetch(`/api/eleccion-animaciones?${query}`).catch(() => undefined)
}
report()

export function changeMotion(patch: Partial<MotionChoice>) {
  current = { ...current, ...patch }
  try { window.localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* vale para esta visita */ }
  report()
  listeners.forEach((listener) => listener())
}

export const useMotionChoice = () => useSyncExternalStore((listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}, motionChoice)

/** Clase con la que entra lo que cambia en su sitio (p. ej. la tarjeta grande de Hoy). */
export const useChangeClass = () => {
  const { change } = useMotionChoice()
  return labEnabled ? `mo-change-${change}` : 'appear'
}
