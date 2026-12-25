// Con la app instalada en la pantalla de inicio, iOS a veces dice al abrirla que la pantalla mide lo que mide
// sin la barra de estado, y no lo corrige solo: lo que va pegado abajo queda más arriba y el menú parece el
// doble de alto. Es un fallo abierto de WebKit (bugs 313800 y 254868), sin solución oficial. Si la página pasa
// un instante a ser más alta que esa medida, iOS vuelve a medir. Cuando la altura ya es buena, no hace nada.

/** Lo que mide la pantalla entera (100lvh); en la app instalada tiene que coincidir con window.innerHeight. */
function screenHeight() {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;visibility:hidden;height:100lvh'
  document.body.append(probe)
  const { height } = probe.getBoundingClientRect()
  probe.remove()
  return height
}

const writing = () => document.activeElement instanceof HTMLElement && document.activeElement.matches('input, textarea, select')

let measuring = false
export function restoreFullHeight() {
  // Con el teclado abierto es normal que quede menos alto; al cerrarlo se vuelve a mirar.
  if (measuring || writing() || screenHeight() - window.innerHeight < 4) return
  measuring = true
  const page = document.documentElement
  page.style.minHeight = '100lvh'
  window.scrollTo(0, 1)
  const finish = () => {
    window.removeEventListener('resize', finish)
    window.clearTimeout(timer)
    window.scrollTo(0, 0)
    page.style.minHeight = ''
    measuring = false
  }
  // iOS avisa con «resize» cuando ya ha medido bien; si no lo hace, no se insiste.
  const timer = window.setTimeout(finish, 600)
  window.addEventListener('resize', finish)
}

/** Vigila la altura al abrir la app, al volver a ella y al cerrar el teclado. Solo en iPhone o iPad y con la app instalada. */
export function keepFullHeight() {
  if ((window.navigator as Navigator & { standalone?: boolean }).standalone !== true) return
  restoreFullHeight()
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') restoreFullHeight() })
  document.addEventListener('focusout', () => { window.setTimeout(restoreFullHeight, 300) })
}
