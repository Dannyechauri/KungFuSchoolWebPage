import { useEffect, useRef, type RefObject } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Lo que se desplaza: en el móvil, la zona del contenido (la página entera no se mueve, para que iOS
 * no la «rebote»); en el ordenador, la ventana.
 */
function scrollerOf(container: RefObject<HTMLElement | null>) {
  const element = container.current
  const scrolls = element && window.getComputedStyle(element).overflowY === 'auto'
  return {
    get top() { return scrolls ? element.scrollTop : window.scrollY },
    get reach() { return scrolls ? element.scrollHeight - element.clientHeight : document.documentElement.scrollHeight - window.innerHeight },
    to(top: number) {
      if (scrolls) element.scrollTo(0, top)
      else window.scrollTo(0, top)
    },
    target: scrolls ? element : window,
  }
}

/**
 * Al entrar en una página nueva (enlace, menú) se empieza arriba. Al volver atrás (botón del
 * navegador, gesto o «‹ Atrás»), se recupera la posición en la que estabas; como el contenido
 * se carga después, se reintenta unos instantes hasta que la página es lo bastante alta.
 * Las sustituciones (REPLACE, p. ej. cambiar de vista en el calendario) no mueven nada.
 */
export function useScrollMemory(container: RefObject<HTMLElement | null>) {
  const location = useLocation()
  const navigationType = useNavigationType()
  const positions = useRef(new Map<string, number>())

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
  }, [])

  useEffect(() => {
    const key = location.key
    const scroller = scrollerOf(container)
    const save = () => positions.current.set(key, scroller.top)
    scroller.target.addEventListener('scroll', save, { passive: true })
    return () => scroller.target.removeEventListener('scroll', save)
  }, [container, location.key])

  useEffect(() => {
    const scroller = scrollerOf(container)
    if (navigationType === 'PUSH') {
      scroller.to(0)
      return
    }
    if (navigationType !== 'POP') return
    const target = positions.current.get(location.key) ?? 0
    let frames = 0
    let id = 0
    const restore = () => {
      if (scroller.reach >= target || frames++ > 60) scroller.to(target)
      else id = window.requestAnimationFrame(restore)
    }
    id = window.requestAnimationFrame(restore)
    return () => window.cancelAnimationFrame(id)
  }, [container, location.key, navigationType])
}
