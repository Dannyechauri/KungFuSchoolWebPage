import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { apiRequest } from '../api/client'
import { useAuth } from '../features/auth/useAuth'
import { PasswordChangeForm } from '../features/auth/PasswordChangeForm'
import { hasOwnProfile } from '../features/auth/permissions'
import { version } from '../../package.json'
import { features } from '../config/features'
import { useScrollMemory } from './useScrollMemory'

// Iconos en chino tradicional (como el escudo): 今 hoy (今日), 館 escuela (武館), 曆 calendario (日曆),
// 功 mérito (功夫), 我 lo mío (我的), 錄 registro. Para el ticket C: 徒 alumnos (徒弟), 管 gestión (管理).
const navigationItems = {
  today: { to: '/', label: 'Hoy', icon: '今' },
  home: { to: '/', label: 'Inicio', icon: '館' },
  calendar: { to: '/calendario', label: 'Calendario', icon: '曆' },
  performance: { to: '/mi-desempeno', label: 'Mi rendimiento', icon: '功' },
  profile: { to: '/mi-ficha', label: 'Mi ficha', icon: '我' },
  data: { to: '/datos', label: 'Datos', icon: '錄' },
  students: { to: '/alumnos', label: 'Alumnos', icon: '徒' },
  management: { to: '/gestion', label: 'Gestión', icon: '管' },
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  useScrollMemory()
  const [pendingConfirmations, setPendingConfirmations] = useState(0)
  const [pendingCancellationNotices, setPendingCancellationNotices] = useState(0)
  const [pendingEventNotices, setPendingEventNotices] = useState(0)
  const [pendingPromotionNotices, setPendingPromotionNotices] = useState(0)
  const canConfirm = user?.role === 'USER' || user?.role === 'INSTRUCTOR'
  const userId = user?.userId
  // En el móvil, las opciones de la cuenta se abren en un panel desde el botón con las iniciales.
  const [accountOpen, setAccountOpen] = useState(false)
  const accountButtonRef = useRef<HTMLButtonElement>(null)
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
        const [pending, cancellationNotices, promotionNotices, eventNotices] = await Promise.all([
          canConfirm && features.performance ? apiRequest<{ id: number }[]>('/api/performance/confirmations/pending', { signal: controller.signal }) : [],
          canConfirm ? apiRequest<{ id_aviso: number }[]>('/api/calendar/cancellation-notifications', { signal: controller.signal }) : [],
          canConfirm ? apiRequest<{ id_aviso: string }[]>('/api/me/promotions', { signal: controller.signal }) : [],
          apiRequest<{ requests: unknown[]; responses: unknown[] }>('/api/calendar/event-notifications', { signal: controller.signal }),
        ])
        if (!controller.signal.aborted && requestId === latestRequest) {
          setPendingConfirmations(pending.length)
          setPendingCancellationNotices(cancellationNotices.length)
          setPendingPromotionNotices(promotionNotices.length)
          setPendingEventNotices(eventNotices.requests.length + eventNotices.responses.length)
        }
      } catch {
        return
      }
    }
    void refreshPendingConfirmations()
    const interval = window.setInterval(() => void refreshPendingConfirmations(), 30_000)
    const onFocus = () => { void refreshPendingConfirmations() }
    window.addEventListener('focus', onFocus)
    return () => {
      controller.abort()
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [canConfirm, userId, location.key])

  const hasPendingConfirmations = features.performance && canConfirm && pendingConfirmations > 0
  const pendingCalendarNotices = (canConfirm ? pendingCancellationNotices : 0) + pendingEventNotices
  const hasPendingCancellationNotices = pendingCalendarNotices > 0
  const hasPendingPromotionNotices = canConfirm && pendingPromotionNotices > 0
  // Orden de la barra lateral (ordenador). En el móvil el menú tiene 3 opciones con la central
  // («Hoy» o, para el admin, «Inicio») más grande: Calendario · central · la tercera.
  const centerItem = user?.role === 'ADMIN' ? navigationItems.home : navigationItems.today
  const isInstructor = user?.role === 'INSTRUCTOR'
  const items = [
    centerItem,
    navigationItems.calendar,
    ...(hasOwnProfile(user?.role) ? [navigationItems.profile] : []),
    ...(features.performance ? [navigationItems.performance] : []),
    // «Datos» sale del menú (ticket C1): el instructor tiene «Alumnos» y el admin «Gestión»,
    // desde donde se llega al modo avanzado (las tablas).
    ...(isInstructor ? [navigationItems.students] : []),
    ...(user?.role === 'ADMIN' ? [navigationItems.management] : []),
  ]
  // El instructor tiene su ficha en el botón de las iniciales cuando está en el móvil.
  const hiddenOnMobile = (item: (typeof items)[number]) => isInstructor && item === navigationItems.profile
  const mobileOrder = (item: (typeof items)[number]) =>
    item === navigationItems.calendar ? 'order-1' : item === centerItem ? 'order-2' : 'order-3'

  const currentItem = items.find((item) => item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to))
  const initials = (user?.displayName ?? '')
    .split(/\s+/u).filter(Boolean).slice(0, 2).map((word) => word[0]?.toLocaleUpperCase('es-ES')).join('') || '·'
  const noticeCount = (item: (typeof items)[number]) =>
    item === navigationItems.performance && hasPendingConfirmations ? pendingConfirmations
      : item === navigationItems.calendar && hasPendingCancellationNotices ? pendingCalendarNotices
        : item === navigationItems.profile && hasPendingPromotionNotices ? pendingPromotionNotices
          : 0
  const noticeLabel = (item: (typeof items)[number], count: number) =>
    item === navigationItems.performance ? `${count} ${count === 1 ? 'actividad pendiente' : 'actividades pendientes'} de confirmar o rechazar`
      : item === navigationItems.calendar ? `${count} ${count === 1 ? 'aviso de calendario pendiente' : 'avisos de calendario pendientes'}`
        : `${count} ${count === 1 ? 'aviso de ascenso pendiente' : 'avisos de ascenso pendientes'}`

  function closeAccount(returnFocus = false) {
    setAccountOpen(false)
    if (returnFocus) accountButtonRef.current?.focus()
  }

  // Móvil: cabecera fija arriba, menú fijo abajo y solo el contenido se desplaza.
  // Ordenador (lg): la barra lateral de siempre. Es un único menú que cambia de forma con CSS.
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[18.25rem_minmax(0,1fr)]">
      <aside
        ref={headerRef}
        className="sticky top-0 z-30 flex min-w-0 flex-col bg-sidebar pt-[env(safe-area-inset-top)] text-cream lg:h-dvh lg:self-start lg:overflow-y-auto lg:px-6 lg:py-7"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && accountOpen) closeAccount(true)
        }}
      >
        <div className="flex items-center gap-3 px-4 pt-[max(0.625rem,calc(env(safe-area-inset-top)*0.35))] pb-2.5 lg:px-0 lg:pt-0 lg:pb-8">
          <img className="size-11 shrink-0 object-contain lg:size-14" src={`${import.meta.env.BASE_URL}logo-instituto-wushu.png`} alt="Instituto de Wushu de Barcelona" />
          <div className="min-w-0 flex-1">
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
            ref={accountButtonRef}
            className="relative grid size-10 shrink-0 place-items-center rounded-full bg-gold text-sm font-black text-ink lg:hidden"
            type="button"
            aria-label="Cuenta"
            aria-expanded={accountOpen}
            aria-controls="account-panel"
            onClick={() => setAccountOpen((open) => !open)}
          >
            {initials}
            {isInstructor && hasPendingPromotionNotices ? <span className="absolute top-0 right-0 size-2.5 rounded-full bg-red ring-2 ring-sidebar" aria-label="Tienes un aviso en tu ficha" /> : null}
          </button>
        </div>

        <nav
          ref={navRef}
          className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-[minmax(0,7.5rem)] grid-flow-col justify-center border-t border-white/10 bg-sidebar pb-[max(0.25rem,calc(env(safe-area-inset-bottom)-1.25rem))] lg:static lg:auto-cols-auto lg:auto-rows-min lg:grid-flow-row lg:justify-stretch lg:gap-2 lg:border-0 lg:bg-transparent lg:pb-0"
          aria-label="Navegación principal"
        >
          {items.map((item) => {
            const count = noticeCount(item)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setAccountOpen(false)}
                className={({ isActive }) =>
                  `group ${mobileOrder(item)} ${hiddenOnMobile(item) ? 'max-lg:hidden' : ''} relative flex min-h-13 flex-col items-center justify-center gap-0.5 max-lg:gap-1.5 px-1 py-1 text-[0.68rem] font-bold transition-colors lg:order-none lg:min-h-14 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-panel lg:px-3.5 lg:py-0 lg:text-base ${
                    item === centerItem ? 'max-lg:-mt-6' : ''} ${
                    count ? 'text-gold lg:bg-gold lg:text-ink lg:hover:bg-gold/90'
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
                      isActive || count
                        ? `bg-gold text-ink max-lg:outline-2 max-lg:outline-gold/45 ${item === centerItem ? 'max-lg:outline-offset-[6px]' : 'max-lg:outline-offset-2'}`
                        : `text-cream lg:bg-gold lg:text-ink ${item === centerItem ? 'max-lg:bg-[#382c28]' : 'bg-white/10'}`} ${
                      item === centerItem ? 'max-lg:mb-1.5 max-lg:size-14 max-lg:rounded-full max-lg:text-2xl max-lg:shadow-[0_6px_16px_rgb(0_0_0/35%)] max-lg:ring-4 max-lg:ring-sidebar' : ''}`} aria-hidden="true">
                      {item.icon}
                    </span>
                    {item.label}
                    {count ? (
                      <>
                        <span className="absolute top-1 left-1/2 ml-2.5 size-2.5 rounded-full bg-red ring-2 ring-sidebar lg:hidden" aria-hidden="true" />
                        <span className="ml-auto hidden size-7 shrink-0 place-items-center rounded-full bg-red-dark text-xs font-bold text-white lg:grid" aria-label={noticeLabel(item, count)}>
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

        {accountOpen ? <div className="fixed inset-0 z-40 bg-black/45 lg:hidden" aria-hidden="true" onClick={() => closeAccount()} /> : null}
        <div
          id="account-panel"
          className={`${accountOpen ? 'fixed' : 'hidden'} inset-x-0 bottom-0 z-50 rounded-t-panel border-t border-white/15 bg-sidebar px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-sm text-cream-muted lg:static lg:mt-4 lg:block lg:rounded-panel lg:border lg:bg-white/6 lg:p-4`}
        >
          <strong className="block break-words text-cream">{user?.displayName}</strong>
          {isInstructor ? (
            <NavLink
              to="/mi-ficha"
              onClick={() => setAccountOpen(false)}
              className="mt-3 flex min-h-11 items-center gap-3 rounded-soft bg-white/8 px-3 font-bold text-cream lg:hidden"
            >
              <span className="grid size-7 place-items-center rounded-soft bg-gold text-sm font-black text-ink" aria-hidden="true">{navigationItems.profile.icon}</span>
              Mi ficha
              {hasPendingPromotionNotices ? <span className="ml-auto size-2.5 rounded-full bg-red" aria-label="Tienes un aviso en tu ficha" /> : null}
            </NavLink>
          ) : null}
          <PasswordChangeForm onPasswordChanged={logout} />
          <button className="mt-2 min-h-11 text-sm font-bold text-cream-muted hover:text-white lg:min-h-0" type="button" onClick={() => void logout()}>
            Cerrar sesión
          </button>
          <p className="m-0 mt-3 border-t border-white/15 pt-3 lg:hidden">v{version}</p>
        </div>

        <div className="mt-auto hidden pt-4 lg:block">
          <p className="m-0 rounded-panel border border-white/15 bg-white/6 p-4 text-sm text-cream-muted">
            v{version}
          </p>
        </div>
      </aside>

      <main className="min-w-0 p-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-[calc(5rem+env(safe-area-inset-bottom))] lg:p-9">
        <Outlet context={{
          onPendingConfirmationsChange: setPendingConfirmations,
          onPendingCancellationNoticesChange: setPendingCancellationNotices,
          onPendingEventNoticesChange: setPendingEventNotices,
          onPendingPromotionNoticesChange: setPendingPromotionNotices,
        }} />
      </main>
    </div>
  )
}
