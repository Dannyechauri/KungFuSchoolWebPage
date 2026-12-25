import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keepFullHeight, restoreFullHeight } from './fullHeight'

// Ejemplo: la pantalla mide 812 y, al abrir la app instalada, iOS dice 762.
const page = document.documentElement
const scrollTo = vi.fn()
const setHeight = (value: number) => { Object.defineProperty(window, 'innerHeight', { value, configurable: true }) }

describe('altura en la app instalada del iPhone', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('scrollTo', scrollTo)
    scrollTo.mockClear()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 812 } as DOMRect)
    setHeight(762)
  })
  afterEach(() => {
    vi.runAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
    Reflect.deleteProperty(window.navigator, 'standalone')
  })

  it('con la altura corta, alarga la página un instante y la deja como estaba cuando iOS vuelve a medir', () => {
    restoreFullHeight()
    expect(page.style.minHeight).toBe('100lvh')
    setHeight(812)
    window.dispatchEvent(new Event('resize'))
    expect(page.style.minHeight).toBe('')
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  })

  it('si iOS no contesta, no la deja alargada', () => {
    restoreFullHeight()
    vi.advanceTimersByTime(600)
    expect(page.style.minHeight).toBe('')
  })

  it('no hace nada si la altura es buena o se está escribiendo', () => {
    setHeight(812)
    restoreFullHeight()
    setHeight(500)
    const input = document.body.appendChild(document.createElement('input'))
    input.focus()
    restoreFullHeight()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('fuera de la app instalada del iPhone no vigila; dentro, sí', () => {
    keepFullHeight()
    expect(scrollTo).not.toHaveBeenCalled()
    Object.defineProperty(window.navigator, 'standalone', { value: true, configurable: true })
    keepFullHeight()
    expect(scrollTo).toHaveBeenCalledWith(0, 1)
  })
})
