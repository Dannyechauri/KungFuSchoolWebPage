import { BugIcon } from '../features/feedback/BugIcon'
import { bugReportUrl } from '../features/feedback/bugReport'
import { RoleBadge } from '../features/auth/RoleBadge'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { labEnabled } from '../motion/lab'
import { MotionLab } from '../motion/MotionLab'
import { PageVeil } from '../motion/PageVeil'
import { apiRequest } from '../api/client'
import { useAuth } from '../features/auth/useAuth'
import { SettingsSheet } from '../features/settings/SettingsSheet'
import { AbacusIcon, ActivitiesIcon, BaguaIcon, BeltIcon, CalendarIcon, EncyclopediaIcon, SettingsIcon, StudentsIcon } from '../components/WushuIcons'
import { features } from '../config/features'
import { useScrollMemory } from './useScrollMemory'
import { noticesChangedEvent } from '../features/students/electivesApi'

// Menú de cinco por perfil con símbolos de inspiración wushu (ticket C3); el bagua en el centro.
type NavigationItem = { to: string; label: string; Icon: ComponentType<{ className?: string }> }
const navigationItems = {
  today: { to: '/', label: 'Hoy', Icon: BaguaIcon },
  home: { to: '/', label: 'Inicio', Icon: BaguaIcon },
  calendar: { to: '/calendario', label: 'Calendario', Icon: CalendarIcon },
  activities: { to: '/actividades', label: 'Actividades', Icon: ActivitiesIcon },
  encyclopedia: { to: '/enciclopedia', label: 'Enciclopedia', Icon: EncyclopediaIcon },
  performance: { to: '/mi-desempeno', label: 'Mi rendimiento', Icon: ActivitiesIcon },
  profile: { to: '/mi-ficha', label: 'Mi ficha', Icon: BeltIcon },
  students: { to: '/alumnos', label: 'Alumnos', Icon: StudentsIcon },
  management: { to: '/gestion', label: 'Gestión', Icon: AbacusIcon },
} satisfies Record<string, NavigationItem>

export function AppLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  useScrollMemory(mainRef)
  const [pendingConfirmations, setPendingConfirmations] = useState(0)
  const [pendingCancellationNotices, setPendingCancellationNotices] = useState(0)
  const [pendingEventNotices, setPendingEventNotices] = useState(0)
  const [pendingElectiveRequests, setPendingElectiveRequests] = useState(0)
  const [pendingPromotionNotices, setPendingPromotionNotices] = useState(0)
  const canConfirm = user?.role === 'USER' || user?.role === 'INSTRUCTOR'
  const isAdminUser = user?.role === 'ADMIN'
  const userId = user?.userId
  // Ajustes: en el móvil, la rueda de arriba a la derecha; en el ordenador, la tarjeta de abajo del menú.
  const [settingsOpen, setSettingsOpen] = useState(false)
  // Al reintentar tras un corte de conexión, la página se vuelve a montar y pide sus datos otra vez.
  const [contentKey, setContentKey] = useState(0)
  // Ordenador: el menú lateral se puede plegar a una barra de iconos para ganar ancho; se recuerda en
  // este navegador (si no se puede guardar, sale abierto).
  const [collapsed, setCollapsed] = useState(() => {
    try { return window.localStorage.getItem('wushu-menu-plegado') === '1' } catch { return false }
  })
  function toggleCollapsed() {
    setCollapsed((current) => {
      try { window.localStorage.setItem('wushu-menu-plegado', current ? '0' : '1') } catch { /* sin guardar */ }
      return !current
    })
  }
  const headerRef = useRef<HTMLElement>(null)
  const navRef = useRef<HTMLElement>(null)

  // Alturas de la cabecera y del menú del móvil (--app-header-h, --app-nav-h), para que las
  // pantallas de detalle quepan entre los dos sin taparlos.
  useEffect(() => {
    const header = headerRef.current
    const nav = navRef.current
    if (!header || !nav || typeof ResizeObserver === 'undefined') return
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--app-header-h', `${header.offsetHeight}px`)
      root.style.setProperty('--app-nav-h', `${nav.offsetHeight}px`)
    })
    observer.observe(header)
    observer.observe(nav)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (userId === undefined) return
    const controller = new AbortController()
    let latestRequest = 0
    async function refreshPendingConfirmations() {
      const requestId = ++latestRequest
      try {
        const [pending, cancellationNotices, promotionNotices, eventNotices, electiveRequests] = await Promise.all([
          canConfirm && features.performance ? apiRequest<{ id: number }[]>('/api/performance/confirmations/pending', { signal: controller.signal }) : [],
          canConfirm ? apiRequest<{ id_aviso: number }[]>('/api/calendar/cancellation-notifications', { signal: controller.signal }) : [],
          canConfirm ? apiRequest<{ id_aviso: string }[]>('/api/me/promotions', { signal: controller.signal }) : [],
          apiRequest<{ requests: unknown[]; responses: unknown[] }>('/api/calendar/event-notifications', { signal: controller.signal }),
          // Peticiones de optativas que esperan al admin (número en Gestión). Si fallan, no se muestra.
          isAdminUser ? apiRequest<unknown[]>('/api/database/electives/pending', { signal: controller.signal }).catch(() => []) : [],
        ])
        if (!controller.signal.aborted && requestId === latestRequest) {
          setPendingConfirmations(pending.length)
          setPendingCancellationNotices(cancellationNotices.length)
          setPendingPromotionNotices(promotionNotices.length)
          setPendingEventNotices(eventNotices.requests.length + eventNotices.responses.length)
          setPendingElectiveRequests(Array.isArray(electiveRequests) ? electiveRequests.length : 0)
        }
      } catch {
        return
      }
    }
    void refreshPendingConfirmations()
    const interval = window.setInterval(() => void refreshPendingConfirmations(), 30_000)
    const onFocus = () => { void refreshPendingConfirmations() }
    window.addEventListener('focus', onFocus)
    window.addEventListener(noticesChangedEvent, onFocus)
    return () => {
      controller.abort()
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener(noticesChangedEvent, onFocus)
    }
  }, [canConfirm, isAdminUser, userId, location.key])

  const hasPendingConfirmations = features.performance && canConfirm && pendingConfirmations > 0
  const pendingCalendarNotices = (canConfirm ? pendingCancellationNotices : 0) + pendingEventNotices
  const hasPendingCancellationNotices = pendingCalendarNotices > 0
  const hasPendingPromotionNotices = canConfirm && pendingPromotionNotices > 0
  // Mismo orden en el móvil (de izquierda a derecha) y en el ordenador (de arriba abajo, con el central
  // primero). El instructor tiene su ficha dentro de Alumnos («Tu ficha»).
  const role = user?.role
  const isInstructor = role === 'INSTRUCTOR'
  const centerItem: NavigationItem = role === 'ADMIN' ? navigationItems.home : navigationItems.today
  const items: NavigationItem[] = [
    ...(role === 'ADMIN'
      ? [navigationItems.calendar, navigationItems.activities, centerItem, navigationItems.management, navigationItems.encyclopedia]
      : isInstructor
        ? [navigationItems.calendar, navigationItems.activities, centerItem, navigationItems.students, navigationItems.encyclopedia]
        : [navigationItems.calendar, navigationItems.activities, centerItem, navigationItems.encyclopedia, navigationItems.profile]),
    ...(features.performance ? [navigationItems.performance] : []),
  ]

  const currentItem = items.find((item) => item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to))
    ?? (location.pathname.startsWith('/mi-ficha') ? navigationItems.profile : undefined)
  const noticeCount = (item: (typeof items)[number]) =>
    item === navigationItems.performance && hasPendingConfirmations ? pendingConfirmations
      : item === navigationItems.calendar && hasPendingCancellationNotices ? pendingCalendarNotices
        : (item === navigationItems.profile || (isInstructor && item === navigationItems.students)) && hasPendingPromotionNotices ? pendingPromotionNotices
          : item === navigationItems.management && isAdminUser ? pendingElectiveRequests
            : 0
  const noticeLabel = (item: (typeof items)[number], count: number) =>
    item === navigationItems.performance ? `${count} ${count === 1 ? 'actividad pendiente' : 'actividades pendientes'} de confirmar o rechazar`
      : item === navigationItems.calendar ? `${count} ${count === 1 ? 'aviso de calendario pendiente' : 'avisos de calendario pendientes'}`
        : item === navigationItems.management ? `${count} ${count === 1 ? 'petición de optativa pendiente' : 'peticiones de optativas pendientes'}`
        : `${count} ${count === 1 ? 'aviso de ascenso pendiente' : 'avisos de ascenso pendientes'}`

  // Móvil: cabecera fija arriba, menú fijo abajo y solo el contenido se desplaza, dentro de su propia
  // zona: la página entera nunca se desplaza, así iOS no puede «rebotarla» al llegar al final (con el
  // rebote, el menú subía y asomaba el fondo oscuro, como si el menú fuera más alto).
  // Ordenador (lg): la barra lateral de siempre y se desplaza la página. Es un único menú que cambia
  // de forma con CSS.
  return (
    <div className={`flex h-dvh flex-col overflow-hidden lg:grid lg:h-auto lg:min-h-dvh lg:overflow-visible ${collapsed ? 'lg:grid-cols-[5.5rem_minmax(0,1fr)]' : 'lg:grid-cols-[18.25rem_minmax(0,1fr)]'}`}>
      <aside
        ref={headerRef}
        className={`sticky top-0 z-30 flex min-w-0 shrink-0 flex-col bg-sidebar pt-[env(safe-area-inset-top)] text-cream lg:h-dvh lg:self-start lg:overflow-y-auto lg:py-7 ${collapsed ? 'lg:px-3' : 'lg:px-6'}`}
      >
        <div className={`flex items-center gap-3 px-4 pt-[max(0.625rem,calc(env(safe-area-inset-top)*0.35))] pb-2.5 lg:px-0 lg:pt-0 lg:pb-8 ${collapsed ? 'lg:flex-col' : ''}`}>
          <img className={`size-11 shrink-0 object-contain ${collapsed ? 'lg:size-11' : 'lg:size-14'}`} src={`${import.meta.env.BASE_URL}logo-instituto-wushu.png`} alt="Instituto de Wushu de Barcelona" />
          <div className={`min-w-0 flex-1 ${collapsed ? 'lg:hidden' : ''}`}>
            {/* En la pantalla principal (Hoy, o Inicio del admin), el nombre de la escuela en dos líneas,
                como en la barra lateral del ordenador; en el resto, el nombre de la sección. */}
            {!currentItem || currentItem === centerItem ? (
              <span className="block lg:hidden">
                <strong className="block truncate text-base leading-tight">Instituto de Wushu</strong>
                <span className="block truncate text-sm leading-tight text-cream-muted">de Barcelona</span>
              </span>
            ) : <strong className="block truncate text-base lg:hidden">{currentItem.label}</strong>}
            <strong className="hidden text-base lg:block">Instituto de Wushu</strong>
            <span className="hidden text-sm text-cream-muted lg:block">Barcelona</span>
          </div>
          <button
            className="grid size-11 shrink-0 place-items-center rounded-full text-cream transition-transform hover:text-white active:scale-90 lg:hidden"
            type="button"
            aria-label="Ajustes"
            aria-haspopup="dialog"
            onClick={() => setSettingsOpen(true)}
          >
            <SettingsIcon className="size-7" />
          </button>
          <button
            className="hidden size-9 shrink-0 place-items-center rounded-full text-xl font-bold text-cream-muted hover:bg-white/8 hover:text-white lg:grid"
            type="button"
            aria-label={collapsed ? 'Abrir menú' : 'Plegar menú'}
            aria-expanded={!collapsed}
            onClick={toggleCollapsed}
          >
            {collapsed ? '›' : '‹'}
          </button>
        </div>

        <nav
          ref={navRef}
          className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-[minmax(0,6rem)] grid-flow-col justify-center border-t border-white/10 bg-sidebar pb-[max(0.25rem,calc(env(safe-area-inset-bottom)-1.25rem))] lg:static lg:auto-cols-auto lg:auto-rows-min lg:grid-flow-row lg:justify-stretch lg:gap-2 lg:border-0 lg:bg-transparent lg:pb-0"
          aria-label="Navegación principal"
        >
          {items.map((item) => {
            const count = noticeCount(item)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group ${item === centerItem ? 'lg:order-first' : ''} relative flex min-h-13 min-w-0 flex-col items-center justify-center gap-0.5 max-lg:gap-1.5 px-0.5 py-1 text-[0.64rem] font-bold whitespace-nowrap transition-colors lg:min-h-14 lg:flex-row ${collapsed ? 'lg:justify-center lg:px-0' : 'lg:justify-start lg:gap-3 lg:px-3.5'} lg:rounded-panel lg:py-0 lg:text-base ${
                    item === centerItem ? 'max-lg:-mt-6' : ''} ${
                    // En el móvil, el dorado es solo «estás aquí»; un aviso es el punto rojo. En el
                    // ordenador, la fila con avisos va en dorado con su número.
                    count ? `${isActive ? 'text-white' : 'text-cream-muted hover:text-white'} lg:bg-gold lg:text-ink lg:hover:bg-gold/90`
                      : isActive ? 'text-white lg:bg-white/12' : 'text-cream-muted hover:text-white lg:hover:bg-white/8'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {/* Todos los botones se comportan igual: activo = relleno dorado con halo; inactivo =
                        fondo oscuro. El central (Hoy o Inicio) solo es más grande y va elevado. Al
                        pulsar, el icono se hunde un instante. */}
                    <span className={`grid size-7 place-items-center rounded-soft text-sm font-black transition-transform duration-100 group-active:scale-90 lg:size-9 lg:text-base ${
                      isActive
                        ? `bg-gold text-ink max-lg:outline-2 max-lg:outline-gold/45 ${item === centerItem ? 'max-lg:outline-offset-[6px]' : 'max-lg:outline-offset-2'}`
                        : `text-cream lg:bg-gold lg:text-ink ${item === centerItem ? 'max-lg:bg-[#382c28]' : 'bg-white/10'}`} ${
                      item === centerItem ? 'max-lg:mb-1.5 max-lg:size-14 max-lg:rounded-full max-lg:shadow-[0_6px_16px_rgb(0_0_0/35%)]' : ''}`} aria-hidden="true">
                      <item.Icon className={item === centerItem ? 'size-[70%] max-lg:size-[80%]' : 'size-[64%]'} />
                    </span>
                    <span className={collapsed ? 'lg:sr-only' : undefined}>{item.label}</span>
                    {count ? (
                      <>
                        <span className="absolute top-1 left-1/2 ml-2.5 size-2.5 rounded-full bg-red ring-2 ring-sidebar lg:hidden" aria-hidden="true" />
                        <span className={`ml-auto hidden size-7 shrink-0 place-items-center rounded-full bg-red-dark text-xs font-bold text-white lg:grid ${collapsed ? 'lg:absolute lg:-top-1 lg:right-0 lg:size-6' : ''}`} aria-label={noticeLabel(item, count)}>
                          {count > 99 ? '99+' : count}
                        </span>
                      </>
                    ) : null}
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Ordenador: avisar de un fallo, discreto, encima de la tarjeta de cuenta. */}
        <a
          className={`mt-auto mb-2 hidden items-center gap-2 rounded-panel px-3.5 py-2 text-sm font-bold text-cream-muted no-underline hover:bg-white/8 hover:text-white lg:flex ${collapsed ? 'justify-center px-0' : ''}`}
          href={bugReportUrl()}
          target="_blank"
          rel="noreferrer"
          title="Avisar de un fallo"
        >
          <BugIcon className="size-5 shrink-0" />
          <span className={collapsed ? 'sr-only' : undefined}>Avisar de un fallo</span>
        </a>
        {/* Ordenador: abajo del menú, quién eres (nombre y tipo de cuenta) y, al tocarlo, Ajustes. */}
        <button
          className={`hidden rounded-panel border border-white/10 py-3 text-left text-cream transition-colors hover:bg-white/8 lg:flex ${collapsed ? 'flex-col items-center gap-1.5 px-1' : 'items-center gap-3 px-3.5'}`}
          type="button"
          aria-haspopup="dialog"
          onClick={() => setSettingsOpen(true)}
        >
          <span className={collapsed ? 'contents' : 'min-w-0 flex-1'}>
            <strong className={collapsed ? 'sr-only' : 'block truncate text-sm'}>{user?.displayName}</strong>
            <RoleBadge role={user?.role} className={collapsed ? 'order-last px-1.5! text-[0.6rem]!' : 'mt-1'} />
          </span>
          <SettingsIcon className="size-6 shrink-0" />
          <span className="sr-only">Ajustes</span>
        </button>

        {settingsOpen ? <SettingsSheet name={user?.displayName ?? ''} role={user?.role} onClose={() => setSettingsOpen(false)} onLogout={logout} /> : null}
      </aside>

      <main ref={mainRef} data-scroll-container className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain p-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-[calc(5rem+env(safe-area-inset-bottom))] lg:overflow-visible lg:p-9">
        <Outlet key={contentKey} context={{
          onPendingConfirmationsChange: setPendingConfirmations,
          onPendingCancellationNoticesChange: setPendingCancellationNotices,
          onPendingEventNoticesChange: setPendingEventNotices,
          onPendingPromotionNoticesChange: setPendingPromotionNotices,
        }} />
      </main>
      {labEnabled ? <><PageVeil target={mainRef} onRetry={() => setContentKey((count) => count + 1)} /><MotionLab /></> : null}
    </div>
  )
}
