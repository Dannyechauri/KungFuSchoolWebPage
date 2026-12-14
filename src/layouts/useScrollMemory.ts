import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Al entrar en una página nueva (enlace, menú) se empieza arriba. Al volver atrás (botón del
 * navegador, gesto o «‹ Atrás»), se recupera la posición en la que estabas; como el contenido
 * se carga después, se reintenta unos instantes hasta que la página es lo bastante alta.
 * Las sustituciones (REPLACE, p. ej. cambiar de vista en el calendario) no mueven nada.
 */
export function useScrollMemory() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const positions = useRef(new Map<string, number>())

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
  }, [])

  useEffect(() => {
    const key = location.key
    const save = () => positions.current.set(key, window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [location.key])

  useEffect(() => {
    if (navigationType === 'PUSH') {
      window.scrollTo(0, 0)
      return
    }
    if (navigationType !== 'POP') return
    const target = positions.current.get(location.key) ?? 0
    let frames = 0
    let id = 0
    const restore = () => {
      const reachable = document.documentElement.scrollHeight - window.innerHeight >= target
      if (reachable || frames++ > 60) window.scrollTo(0, target)
      else id = window.requestAnimationFrame(restore)
    }
    id = window.requestAnimationFrame(restore)
    return () => window.cancelAnimationFrame(id)
  }, [location.key, navigationType])
}
