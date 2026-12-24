import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router'
import type { CalendarNavigationState } from '../features/calendar/calendarNavigation'
import { apiRequest } from '../api/client'
import { features } from '../config/features'
import { PanelCard } from '../components/PanelCard'
import { useAuth } from '../features/auth/useAuth'
import {
  acknowledgeCancellationNotification,
  acknowledgeEventResponse,
  entityKey,
  getCalendarEvents,
  getEventNotifications,
  getEventParticipants,
  getPendingCancellationNotifications,
  joinCalendarEvent,
  leaveCalendarEvent,
  respondToEventRequest,
  type CalendarEvent,
  type CancellationNotification,
  type EventParticipant,
  type EventRequest,
  type EventResponseNotice,
} from '../features/calendar/calendarApi'
import { calendarErrorMessage } from '../features/calendar/calendarErrors'
import { eventColor, eventInstructor, eventTimeRange, isMultiDay, joinQuestion, leaveQuestion } from '../features/calendar/calendarDisplay'
import { ConfirmChoice } from '../components/ConfirmChoice'
import { EventSummary } from '../features/calendar/EventSummary'
import { InstallPrompt } from '../features/install/InstallPrompt'
import { canManageCalendar } from '../features/auth/permissions'
import { addDaysToKey } from '../features/calendar/calendarDate'
import { formatCalendarDate, madridNowParts } from '../features/calendar/calendarDate'
import { SchoolNumbers } from '../features/management/SchoolNumbers'
import { getMyExam } from '../features/students/studentsApi'
import { currentLocale } from '../i18n/i18n'
import { Loading } from '../motion/Loading'

type PromotionNotice = { id_aviso: string; grado_anterior: string; grado_nuevo: string }
type Birthday = { id: number; name: string }
type LayoutContext = {
  onPendingCancellationNoticesChange?: (count: number) => void
  onPendingEventNoticesChange?: (count: number) => void
  onPendingPromotionNoticesChange?: (count: number) => void
} | undefined

/** Días que se miran hacia delante y clases que se listan como «próximas». */
const daysAhead = 7
const maxUpcoming = 5

const dayFormatter = new Intl.DateTimeFormat(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long' })
const shortDay = new Intl.DateTimeFormat(currentLocale(), { weekday: 'short' })
const weekdayAndDay = new Intl.DateTimeFormat(currentLocale(), { weekday: 'long', day: 'numeric' })
const timeFormatter = new Intl.DateTimeFormat(currentLocale(), { hour: '2-digit', minute: '2-digit' })

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function localDateTime(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function dayLabel(date: Date, now: Date) {
  if (sameDay(date, now)) return 'hoy'
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (sameDay(date, tomorrow)) return 'mañana'
  return weekdayAndDay.format(date).replace(',', '')
}

/** «de hoy», «de mañana», «del jueves 24»: para decir de qué día es una clase dentro de una frase. */
function ofDay(label: string) {
  return label === 'hoy' || label === 'mañana' ? `de ${label}` : `del ${label}`
}

function timeRange(event: CalendarEvent) {
  return `${timeFormatter.format(new Date(event.fecha_hora))} – ${timeFormatter.format(new Date(event.fecha_hora_fin))}`
}

function attendeeText(event: CalendarEvent) {
  if (!event.asistentes) return event.completo ? 'Completa' : null
  const count = event.asistentes.alumnos
  const base = `${count} ${count === 1 ? 'apuntado' : 'apuntados'}`
  return event.limite_participantes ? `${base} de ${event.limite_participantes}` : base
}

type ConnectedSpecial = { sessions: CalendarEvent[]; from: string; to: string }

/** Cursos especiales que ocupan más de un día: un bloque largo o sesiones del mismo curso en días seguidos. */
function connectedSpecials(events: CalendarEvent[]): ConnectedSpecial[] {
  const byCourse = new Map<string, CalendarEvent[]>()
  for (const event of events) {
    if (event.tipo_curso !== 'CURSO_ESPECIAL') continue
    const key = entityKey(event.id_curso)
    byCourse.set(key, [...(byCourse.get(key) ?? []), event])
  }
  const result: ConnectedSpecial[] = []
  for (const sessions of byCourse.values()) {
    let group: ConnectedSpecial | null = null
    for (const session of [...sessions].sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora))) {
      const start = session.fecha_hora.slice(0, 10)
      const end = session.fecha_hora_fin.slice(0, 10)
      if (group && start <= addDaysToKey(group.to, 1)) {
        group.sessions.push(session)
        if (end > group.to) group.to = end
      } else {
        if (group) result.push(group)
        group = { sessions: [session], from: start, to: end }
      }
    }
    if (group) result.push(group)
  }
  return result.filter((group) => group.from !== group.to).sort((a, b) => a.from.localeCompare(b.from))
}

/**
 * «Hoy»: lo primero que ven alumnos e instructores al abrir la app (ticket A). El admin ve aquí su
 * «Inicio» (ticket C2): los números de la escuela y todas las clases, con cuántos vienen.
 */
export function TodayPage() {
  const { user } = useAuth()
  const layout = useOutletContext<LayoutContext>()
  const isInstructor = user?.role === 'INSTRUCTOR'
  const isAdmin = user?.role === 'ADMIN'
  const firstName = (user?.displayName ?? '').split(/\s+/u)[0] ?? ''
  const [now] = useState(() => new Date())

  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [cancellations, setCancellations] = useState<CancellationNotification[]>([])
  const [requests, setRequests] = useState<EventRequest[]>([])
  const [responses, setResponses] = useState<EventResponseNotice[]>([])
  const [promotions, setPromotions] = useState<PromotionNotice[]>([])
  const [birthdays, setBirthdays] = useState<Birthday[]>([])
  const [examGrade, setExamGrade] = useState<string | null>(null)
  const [examSeen, setExamSeen] = useState<string | null>(() => {
    try { return localStorage.getItem('wushu:examen-visto') } catch { return null }
  })
  function dismissExam(grade: string) {
    setExamSeen(grade)
    try { localStorage.setItem('wushu:examen-visto', grade) } catch { /* sin almacenamiento: solo se cierra ahora */ }
  }
  const [birthdayDismissedKey, setBirthdayDismissedKey] = useState<string | null>(() => {
    try { return localStorage.getItem('wushu:cumple-cerrado') } catch { return null }
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [askSeriesFor, setAskSeriesFor] = useState<string | null>(null)
  // Antes de apuntarse o de decir que no va, se pregunta (ticket R).
  const [confirmAction, setConfirmAction] = useState<{ key: string; kind: 'join' | 'leave' } | null>(null)
  const [participants, setParticipants] = useState<EventParticipant[] | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    const end = new Date(now)
    end.setDate(now.getDate() + daysAhead)
    end.setHours(23, 59, 0, 0)
    Promise.all([
      getCalendarEvents(localDateTime(start), localDateTime(end), null),
      // El admin no es alumno: no recibe avisos de cancelación ni de ascenso.
      isAdmin ? [] : getPendingCancellationNotifications(),
      isAdmin ? [] : apiRequest<PromotionNotice[]>('/api/me/promotions'),
      getEventNotifications(),
      apiRequest<Birthday[]>('/api/me/birthdays/today').catch(() => []),
      // El admin no tiene ficha de alumno; para el resto, el aviso de examen es un extra que puede fallar.
      isAdmin ? { nextGrade: null } : getMyExam().catch(() => ({ nextGrade: null })),
    ])
      .then(([loadedEvents, loadedCancellations, loadedPromotions, notices, loadedBirthdays, exam]) => {
        if (!active) return
        setEvents(loadedEvents)
        setCancellations(loadedCancellations)
        setPromotions(loadedPromotions)
        setRequests(notices?.requests ?? [])
        setResponses(notices?.responses ?? [])
        setBirthdays(loadedBirthdays)
        setExamGrade(exam.nextGrade)
        setError(null)
      })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [now, version, isAdmin])

  const instructorId = user?.instructorId ?? null
  const teaches = useCallback(
    (event: CalendarEvent) => isInstructor && instructorId !== null && Number(event.id_instructor) === Number(instructorId),
    [isInstructor, instructorId],
  )

  const visible = useMemo(() => events
    .filter((event) => event.activo && new Date(event.fecha_hora_fin) > now && (isAdmin || event.estado_instructor === 'ACEPTADO' || teaches(event)))
    .sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora)), [events, now, teaches, isAdmin])
  // Los cursos especiales de varios días van en su propia franja arriba, como uno solo: tanto si es
  // un bloque de sábado a domingo como si son sesiones del mismo curso en días seguidos.
  const longCourses = useMemo(() => connectedSpecials(visible), [visible])
  const upcoming = useMemo(() => {
    const inStrip = new Set(longCourses.flatMap((course) => course.sessions))
    return visible.filter((event) => !inStrip.has(event) && !isMultiDay(event))
  }, [visible, longCourses])

  // La clase grande de arriba: el instructor, la que da hoy; si no, la próxima a la que va;
  // si no va a ninguna, la próxima de la escuela a la que pueda apuntarse (no una restringida).
  // El admin no tiene tarjeta grande: ve todas las clases que quedan hoy en la escuela.
  const schoolToday = isAdmin ? upcoming.filter((event) => sameDay(new Date(event.fecha_hora), now)) : []
  // Al apuntarse o desapuntarse se actualiza sola.
  const hero = isAdmin ? undefined : upcoming.find((event) => teaches(event) && sameDay(new Date(event.fecha_hora), now))
    // Cuenta también un curso especial de varios días, que si no solo saldría en su franja.
    ?? visible.find((event) => features.participation && event.mi_participacion)
    ?? upcoming.find((event) => !event.restringida)

  // Si la tarjeta grande ya es ese curso entero (un solo bloque), su franja no lo repite.
  const strips = longCourses.filter((course) => !(course.sessions.length === 1 && course.sessions[0] === hero))

  const rest = upcoming.filter((event) => event !== hero && !schoolToday.includes(event)).slice(0, maxUpcoming)

  const navigate = useNavigate()
  // Tocar una clase abre su detalle sin salir de Hoy (así el menú sigue marcando Hoy): en el ordenador,
  // en un panel a la derecha; en el móvil, encima, entre la cabecera y el menú, con «‹ Atrás».
  // Tocar el menú (aunque sea Hoy otra vez) lo cierra, como en el calendario.
  const [wide, setWide] = useState(() => window.innerWidth >= 1024)
  useEffect(() => {
    const update = () => setWide(window.innerWidth >= 1024)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  const location = useLocation()
  const [opened, setOpened] = useState<{ event: CalendarEvent; at: string } | null>(null)
  const detail = opened && opened.at === location.key ? opened.event : null
  const setDetail = (event: CalendarEvent | null) => setOpened(event ? { event, at: location.key } : null)
  const shownDetail = detail ? events.find((event) => entityKey(event.id_curso_agendado) === entityKey(detail.id_curso_agendado)) ?? detail : null
  useEffect(() => {
    if (!shownDetail) return
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setDetail(null) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [shownDetail])
  function openInCalendar(event: CalendarEvent) {
    // Una clase restringida solo enseña título y hora: no tiene detalle que abrir.
    if (event.restringida) return
    navigate('/calendario', { state: { openEvent: event, returnTo: '/' } satisfies CalendarNavigationState })
  }
  function openDetail(event: CalendarEvent) {
    if (event.restringida) return
    setDetail(event)
  }

  async function act(key: string, action: () => Promise<unknown>) {
    setBusy(key)
    setActionError(null)
    setConfirmAction(null)
    try {
      await action()
      setAskSeriesFor(null)
      setParticipants(null)
      setVersion((current) => current + 1)
    } catch (actionFailure) {
      setActionError(calendarErrorMessage(actionFailure))
    } finally {
      setBusy(null)
    }
  }

  function join(event: CalendarEvent, scope: 'occurrence' | 'series') {
    void act(`join-${entityKey(event.id_curso_agendado)}`, () => joinCalendarEvent(event.id_curso_agendado, scope, 'ALUMNO'))
  }

  function startJoin(event: CalendarEvent) {
    // La primera vez que alguien se apunta a una clase de una serie, se le pregunta si quiere toda la serie.
    if (event.id_horario_recurrente !== null && !event.serie_conocida) {
      setAskSeriesFor(entityKey(event.id_curso_agendado))
      return
    }
    setConfirmAction({ key: entityKey(event.id_curso_agendado), kind: 'join' })
  }

  async function dismissCancellation(notice: CancellationNotification) {
    await act(`cancel-${entityKey(notice.id_aviso)}`, () => acknowledgeCancellationNotification(notice.id_aviso))
    layout?.onPendingCancellationNoticesChange?.(Math.max(0, cancellations.length - 1))
  }

  async function dismissPromotion(notice: PromotionNotice) {
    await act(`promo-${notice.id_aviso}`, () => apiRequest(`/api/me/promotions/${notice.id_aviso}/acknowledge`, { method: 'POST' }))
    layout?.onPendingPromotionNoticesChange?.(Math.max(0, promotions.length - 1))
  }

  async function answerRequest(request: EventRequest, decision: 'ACEPTADO' | 'RECHAZADO') {
    await act(`req-${entityKey(request.id_curso_agendado)}`, () => respondToEventRequest(request.id_curso_agendado, decision))
    layout?.onPendingEventNoticesChange?.(Math.max(0, requests.length + responses.length - 1))
  }

  async function dismissResponse(notice: EventResponseNotice) {
    await act(`resp-${entityKey(notice.id_aviso)}`, () => acknowledgeEventResponse(notice.id_aviso))
    layout?.onPendingEventNoticesChange?.(Math.max(0, requests.length + responses.length - 1))
  }

  async function toggleParticipants(event: CalendarEvent) {
    if (participants) { setParticipants(null); return }
    setBusy('participants')
    try {
      setParticipants(await getEventParticipants(event.id_curso_agendado))
    } catch (loadError) {
      setActionError(calendarErrorMessage(loadError))
    } finally {
      setBusy(null)
    }
  }

  function attendance(event: CalendarEvent, compact: boolean) {
    // Apuntarse está oculto en la v1 (features.participation): ni botones ni contadores.
    if (!features.participation || event.restringida) return null
    const key = entityKey(event.id_curso_agendado)
    const button = compact ? 'min-h-9 px-3 text-xs' : 'min-h-10 px-4 text-sm'
    if (teaches(event)) return null
    if (isAdmin) {
      const count = event.asistentes?.alumnos ?? 0
      return <span className="rounded-full bg-ink/8 px-2.5 py-0.5 text-xs font-bold text-ink tabular-nums" aria-label={`${count} ${count === 1 ? 'apuntado' : 'apuntados'}`}>{count}</span>
    }
    if (askSeriesFor === key) {
      return (
        <div className="grid w-full gap-2 rounded-soft bg-gold/15 p-3" role="group" aria-label="Elegir a qué clases te apuntas">
          <p className="m-0 text-sm font-bold text-ink">Es una clase que se repite cada semana. ¿A qué te apuntas?</p>
          <div className="flex flex-wrap gap-2">
            <button className={`${button} rounded-full bg-red font-bold text-white disabled:opacity-50`} type="button" disabled={busy !== null} onClick={() => join(event, 'occurrence')}>Solo a esta clase</button>
            <button className={`${button} rounded-full border border-red font-bold text-red-dark disabled:opacity-50`} type="button" disabled={busy !== null} onClick={() => join(event, 'series')}>A todas las de la serie</button>
            <button className={`${button} font-bold text-muted`} type="button" onClick={() => setAskSeriesFor(null)}>Cancelar</button>
          </div>
        </div>
      )
    }
    if (confirmAction?.key === key) {
      const leaving = confirmAction.kind === 'leave'
      return (
        <ConfirmChoice
          question={leaving ? leaveQuestion(event) : joinQuestion(event)}
          confirmLabel={leaving ? 'No voy' : 'Sí, me apunto'}
          tone={leaving ? 'leave' : 'join'}
          compact={compact}
          busy={busy !== null}
          onConfirm={() => (leaving
            ? void act(`leave-${key}`, () => leaveCalendarEvent(event.id_curso_agendado, 'occurrence'))
            : join(event, 'occurrence'))}
          onCancel={() => setConfirmAction(null)}
        />
      )
    }
    if (event.mi_participacion) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">✓ Vas</span>
          {!compact ? (
            <button className={`${button} rounded-full border border-line font-bold text-muted disabled:opacity-50`} type="button" disabled={busy !== null} onClick={() => setConfirmAction({ key, kind: 'leave' })}>
              No puedo ir
            </button>
          ) : null}
        </div>
      )
    }
    if (event.completo) return <span className="rounded-full bg-line px-3 py-1 text-xs font-bold text-muted">Completa</span>
    return (
      <button className={`${button} rounded-full bg-red font-bold text-white disabled:opacity-50`} type="button" disabled={busy !== null} onClick={() => startJoin(event)}>
        {busy === `join-${key}` ? 'Apuntando…' : 'Apuntarme'}
      </button>
    )
  }

  // El aviso cerrado se recuerda por día y personas: si mañana cumple otra persona, vuelve a salir.
  const birthdayKey = `${localDateTime(now).slice(0, 10)}:${birthdays.map((birthday) => birthday.id).join(',')}`
  const birthdayDismissed = birthdayDismissedKey === birthdayKey
  function dismissBirthday() {
    setBirthdayDismissedKey(birthdayKey)
    try { localStorage.setItem('wushu:cumple-cerrado', birthdayKey) } catch { /* sin almacenamiento: solo se cierra ahora */ }
  }

  function heroLabel(event: CalendarEvent, day: string) {
    const special = event.tipo_curso === 'CURSO_ESPECIAL'
    if (teaches(event)) return `${special ? 'Das el curso especial' : 'Das clase'} ${day}`
    if (features.participation && event.mi_participacion) return `${special ? 'Tu curso especial' : 'Tu próxima clase'} · ${day}`
    return `${special ? 'Curso especial' : 'Próxima clase'} · ${day}`
  }

  const notices = cancellations.length + promotions.length + (isInstructor ? requests.length : 0) + responses.length

  return (
    // En el ordenador, Hoy no se mueve ni cambia de ancho al abrir una clase: el detalle aparece en
    // el hueco libre de la derecha (sin salirse de la pantalla).
    <div className={shownDetail && wide ? 'grid grid-cols-[minmax(0,42rem)_minmax(22rem,1fr)] items-start gap-6' : undefined}>
    {/* minmax(0,1fr): un título largo (p. ej. un curso especial) no puede ensanchar la columna más que la pantalla. */}
    <section className={`grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 ${shownDetail && wide ? 'min-w-0' : ''}`}>
      <InstallPrompt />
      {/* Cumpleaños, arriba del todo; se cierra con la ✕ y no vuelve a salir ese día en este dispositivo. */}
      {birthdays.length && !birthdayDismissed ? (
        <PanelCard className="flex items-center gap-3 border-gold/60! bg-gold/15! p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold text-lg" aria-hidden="true">🎂</span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red">Cumpleaños</p>
            <p className="m-0 mt-0.5 text-sm text-ink">
              Hoy {birthdays.length === 1 ? 'cumple' : 'cumplen'} <strong>{birthdays.map((birthday) => birthday.name).join(', ')}</strong>. ¡{birthdays.length === 1 ? 'Felicítale' : 'Felicítales'} en clase!
            </p>
          </div>
          <button className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5" type="button" onClick={dismissBirthday} aria-label="Cerrar aviso de cumpleaños">
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </PanelCard>
      ) : null}

      <div>
        <h1 className="m-0 text-3xl font-bold tracking-tight text-ink">Hola{firstName ? `, ${firstName}` : ''}</h1>
        <p className="m-0 mt-1 text-muted first-letter:uppercase">{dayFormatter.format(now)}</p>
      </div>

      {isAdmin ? <SchoolNumbers now={now} /> : null}

      {error ? (
        <PanelCard className="p-4">
          <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p>
          <button className="mt-2 text-sm font-bold underline" type="button" onClick={() => { setLoading(true); setVersion((current) => current + 1) }}>Reintentar</button>
        </PanelCard>
      ) : null}
      {actionError ? <p className="m-0 rounded-soft bg-red/10 p-3 text-sm font-bold text-red-dark" role="alert">{actionError}</p> : null}
      {loading ? <Loading className="m-0 text-sm text-muted">Cargando tu día…</Loading> : null}

      {/* Aviso de examen: una frase y «Entendido». Se recuerda en este móvil por grado; sigue en Mi ficha. */}
      {examGrade && examSeen !== examGrade ? (
        <div className="flex items-center gap-3 rounded-panel border border-gold/50 bg-gold/15 p-4" role="status">
          <p className="m-0 min-w-0 flex-1 text-sm font-bold text-ink">¡Listo para el examen de {examGrade}!</p>
          <button className="min-h-10 shrink-0 rounded-full bg-red px-4 text-sm font-bold text-white" type="button" onClick={() => dismissExam(examGrade)}>Entendido</button>
        </div>
      ) : null}

      {notices ? (
        <div className="grid gap-3" aria-label="Avisos">
          {isInstructor ? requests.map((request) => (
            <div key={`req-${entityKey(request.id_curso_agendado)}`} className="grid gap-2 rounded-panel bg-gold/20 p-4">
              <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red">Te han asignado una clase</p>
              <p className="m-0 text-sm text-ink"><strong>{request.curso_nombre}</strong>{` · ${dayLabel(new Date(request.fecha_hora), now)} a las ${timeFormatter.format(new Date(request.fecha_hora))}`}{request.sala_nombre ? ` · ${request.sala_nombre}` : ''}</p>
              <div className="flex flex-wrap gap-2">
                <button className="min-h-10 rounded-full bg-red px-4 text-sm font-bold text-white disabled:opacity-50" type="button" disabled={busy !== null} onClick={() => void answerRequest(request, 'ACEPTADO')}>Aceptar</button>
                <button className="min-h-10 rounded-full border border-line px-4 text-sm font-bold text-muted disabled:opacity-50" type="button" disabled={busy !== null} onClick={() => void answerRequest(request, 'RECHAZADO')}>Rechazar</button>
              </div>
            </div>
          )) : null}
          {promotions.map((notice) => (
            <div key={`promo-${notice.id_aviso}`} className="grid gap-2 rounded-panel bg-gold/20 p-4">
              <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red">¡Enhorabuena!</p>
              <p className="m-0 text-sm text-ink">Has pasado de <strong>{notice.grado_anterior}</strong> a <strong>{notice.grado_nuevo}</strong>.</p>
              <button className="min-h-10 w-fit rounded-full border border-line px-4 text-sm font-bold text-muted disabled:opacity-50" type="button" disabled={busy !== null} onClick={() => void dismissPromotion(notice)}>Entendido</button>
            </div>
          ))}
          {cancellations.map((notice) => (
            <div key={`cancel-${entityKey(notice.id_aviso)}`} className="grid gap-2 rounded-panel bg-gold/20 p-4">
              <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red">Clase cancelada</p>
              <p className="m-0 text-sm text-ink">Se ha cancelado <strong>{notice.curso_nombre}</strong>{` ${ofDay(dayLabel(new Date(notice.fecha_hora), now))} a las ${timeFormatter.format(new Date(notice.fecha_hora))}.`}</p>
              <button className="min-h-10 w-fit rounded-full border border-line px-4 text-sm font-bold text-muted disabled:opacity-50" type="button" disabled={busy !== null} onClick={() => void dismissCancellation(notice)}>Entendido</button>
            </div>
          ))}
          {responses.map((notice) => (
            <div key={`resp-${entityKey(notice.id_aviso)}`} className="grid gap-2 rounded-panel bg-gold/20 p-4">
              <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red">{notice.decision === 'ACEPTADO' ? 'Clase aceptada' : 'Clase rechazada'}</p>
              <p className="m-0 text-sm text-ink"><strong>{notice.instructor_nombre}</strong> ha {notice.decision === 'ACEPTADO' ? 'aceptado' : 'rechazado'} <strong>{notice.curso_nombre}</strong>{` ${ofDay(dayLabel(new Date(notice.fecha_hora), now))}.`}</p>
              <button className="min-h-10 w-fit rounded-full border border-line px-4 text-sm font-bold text-muted disabled:opacity-50" type="button" disabled={busy !== null} onClick={() => void dismissResponse(notice)}>Entendido</button>
            </div>
          ))}
        </div>
      ) : null}

      {!loading && hero ? (
        // Si lo próximo es un curso especial, la tarjeta va en verde suave y lo dice.
        // Con «key», al cambiar de clase la tarjeta entra con suavidad en lugar de saltar.
        <article key={entityKey(hero.id_curso_agendado)} className={`appear relative grid min-w-0 gap-1.5 overflow-hidden rounded-panel border p-5 pl-6 shadow-sm ${hero.tipo_curso === 'CURSO_ESPECIAL' ? `${eventColor(hero).surface} ${eventColor(hero).border}` : 'border-line bg-paper/85'}`}>
          <span className={`absolute inset-y-0 left-0 w-1.5 ${eventColor(hero).marker}`} aria-hidden="true" />
          <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red">
            {heroLabel(hero, dayLabel(new Date(hero.fecha_hora), now))}
          </p>
          <button className="grid gap-1.5 text-left" type="button" onClick={() => openDetail(hero)} aria-label={`Ver ${hero.curso_nombre}`}>
            <span className="text-3xl font-bold tracking-tight text-ink tabular-nums">{timeRange(hero)}</span>
            <span className="flex items-center justify-between gap-2 text-lg font-bold text-ink">{hero.curso_nombre}<span className="text-2xl leading-none text-muted" aria-hidden="true">›</span></span>
            <span className="text-sm text-muted">{[hero.sala_nombre, teaches(hero) ? null : eventInstructor(hero)].filter(Boolean).join(' · ')}{features.participation && attendeeText(hero) ? ` · ${attendeeText(hero)}` : null}</span>
          </button>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {attendance(hero, false)}
            {features.participation && teaches(hero) ? (
              <button className="min-h-10 rounded-full border border-line px-4 text-sm font-bold text-muted disabled:opacity-50" type="button" aria-expanded={participants !== null} disabled={busy === 'participants'} onClick={() => void toggleParticipants(hero)}>
                {participants ? 'Ocultar lista' : 'Ver quién viene'}
              </button>
            ) : null}
          </div>
          {features.participation && teaches(hero) && participants ? (
            participants.length ? (
              <ul className="m-0 mt-2 grid list-none gap-1 p-0 text-sm text-ink">
                {participants.map((person) => <li key={entityKey(person.id_alumno)}>{person.nombre}{person.rol === 'INSTRUCTOR' ? ' · instructor' : ''}</li>)}
              </ul>
            ) : <p className="m-0 mt-2 text-sm text-muted">Todavía no se ha apuntado nadie.</p>
          ) : null}
        </article>
      ) : null}

      {!loading && !error && isAdmin ? (
        <PanelCard className="p-5">
          <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red">Hoy en la escuela</p>
          {schoolToday.length ? (
            <ul className="m-0 mt-2 grid list-none divide-y divide-line p-0" aria-label="Clases de hoy">
              {schoolToday.map((event) => (
                <li key={entityKey(event.id_curso_agendado)} className={`grid grid-cols-[0.25rem_3rem_minmax(0,1fr)_auto] items-center gap-x-3 py-3 ${event.tipo_curso === 'CURSO_ESPECIAL' ? `-mx-2 rounded-soft px-2 ${eventColor(event).surface}` : ''}`}>
                  <span className={`h-9 w-1 rounded-full ${eventColor(event).marker}`} aria-hidden="true" />
                  <span className="text-sm font-bold text-ink tabular-nums">{timeFormatter.format(new Date(event.fecha_hora))}</span>
                  <button className="min-w-0 text-left" type="button" data-blocked={event.restringida || undefined} onClick={() => openDetail(event)} aria-label={`Ver ${event.curso_nombre}`}>
                    <strong className="block truncate text-sm text-ink">{event.curso_nombre}</strong>
                    <small className="block truncate text-xs text-muted">{event.restringida ? '' : [event.tipo_curso === 'CURSO_ESPECIAL' ? 'Curso especial' : event.sala_nombre, eventInstructor(event)].filter(Boolean).join(' · ')}</small>
                  </button>
                  <span className="justify-self-end">{attendance(event, true)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="m-0 mt-2 text-sm text-muted">No quedan clases hoy.</p>}
        </PanelCard>
      ) : null}

      {!loading && !error && !isAdmin && !hero && !rest.length ? (
        <PanelCard className="p-5">
          <p className="m-0 text-sm text-muted">No hay clases en los próximos {daysAhead} días.</p>
          <Link className="mt-2 inline-block text-sm font-bold text-red" to="/calendario">Ver el calendario</Link>
        </PanelCard>
      ) : null}

      {!loading && strips.length ? (
        <section className="grid grid-cols-[minmax(0,1fr)] gap-2" aria-label="Cursos especiales">
          {strips.map(({ sessions, from: fromDay, to: toDay }) => {
            const event = sessions[0]!
            const color = eventColor(event)
            const from = formatCalendarDate(fromDay, { weekday: 'short', day: 'numeric' })
            const to = formatCalendarDate(toDay, { weekday: 'short', day: 'numeric', month: 'short' })
            return (
              <button key={entityKey(event.id_curso_agendado)} className={`flex min-h-12 items-center gap-3 rounded-soft border px-4 py-2 text-left ${color.surface} ${color.border} ${color.text}`} type="button" onClick={() => openDetail(event)} aria-label={`Ver ${event.curso_nombre}`}>
                <span className={`size-2.5 shrink-0 rounded-full ${color.marker}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm">{event.curso_nombre}</strong>
                  <small className="block text-xs">Curso especial · {from} – {to}{features.participation && sessions.some((session) => session.mi_participacion) ? ' · ✓ Vas' : ''}</small>
                </span>
                <span className="text-xl leading-none" aria-hidden="true">›</span>
              </button>
            )
          })}
        </section>
      ) : null}

      {!loading && rest.length ? (
        <PanelCard className="p-5">
          <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red">Próximos días</p>
          <ul className="m-0 mt-2 grid list-none divide-y divide-line p-0">
            {rest.map((event) => {
              const date = new Date(event.fecha_hora)
              return (
                <li key={entityKey(event.id_curso_agendado)} className={`grid grid-cols-[0.25rem_2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 py-3 ${event.tipo_curso === 'CURSO_ESPECIAL' ? `-mx-2 rounded-soft px-2 ${eventColor(event).surface}` : ''}`}>
                  <span className={`h-9 w-1 rounded-full ${eventColor(event).marker}`} aria-hidden="true" />
                  <span className="text-center text-xs font-black uppercase leading-tight text-muted">
                    {shortDay.format(date).replace('.', '')}
                    <b className="block text-lg text-ink">{date.getDate()}</b>
                  </span>
                  <button className="min-w-0 text-left" type="button" data-blocked={event.restringida || undefined} onClick={() => openDetail(event)} aria-label={`Ver ${event.curso_nombre}`}>
                    <strong className="block truncate text-sm text-ink">{event.curso_nombre}</strong>
                    <small className="block text-xs text-muted">
                      {timeFormatter.format(date)}{teaches(event) ? ' · das clase' : event.restringida ? '' : ` · ${eventInstructor(event)}`}{teaches(event) && attendeeText(event) ? ` · ${attendeeText(event)}` : ''}
                    </small>
                  </button>
                  {askSeriesFor === entityKey(event.id_curso_agendado) || confirmAction?.key === entityKey(event.id_curso_agendado) ? (
                    <div className="col-span-4 mt-2">{attendance(event, true)}</div>
                  ) : <span className="justify-self-end">{attendance(event, true)}</span>}
                </li>
              )
            })}
          </ul>
          <Link className="mt-1 inline-block text-sm font-bold text-red" to="/calendario">Ver todo el calendario</Link>
        </PanelCard>
      ) : null}

    </section>
        {shownDetail ? (
          <aside className={wide ? 'sticky top-6 min-w-0 self-start' : 'fixed inset-x-0 top-[var(--app-header-h,4rem)] bottom-[var(--app-nav-h,4.5rem)] z-20 overflow-y-auto overscroll-contain bg-canvas'} role="dialog" aria-labelledby="today-event-title">
            {wide ? null : (
              <button className="fixed right-4 bottom-[calc(var(--app-nav-h,4.5rem)+1rem)] z-10 flex min-h-12 items-center gap-1.5 rounded-full bg-sidebar pr-5 pl-3.5 font-bold text-cream shadow-lg shadow-ink/30" type="button" onClick={() => setDetail(null)}>
                <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                Atrás
              </button>
            )}
            <PanelCard className={wide ? 'max-h-[calc(100dvh-3rem)] overflow-y-auto p-5 shadow-xl' : 'rounded-none! border-0! bg-transparent! p-4 pb-24 shadow-none!'}>
              <span className={`block h-1.5 rounded-full ${eventColor(shownDetail).marker} ${shownDetail.activo ? '' : 'opacity-40'}`} aria-hidden="true" />
              <div className="mt-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 id="today-event-title" className="m-0 text-2xl font-bold text-ink">{shownDetail.curso_nombre}</h2>
                  <p className="m-0 mt-1 font-bold text-red-dark first-letter:uppercase">{formatCalendarDate(shownDetail.fecha_hora.slice(0, 10), { weekday: 'long', day: 'numeric', month: 'short' })} · {eventTimeRange(shownDetail)}</p>
                </div>
                {wide ? <button className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-white text-lg font-bold text-red-dark" type="button" onClick={() => setDetail(null)} aria-label="Cerrar">×</button> : null}
              </div>
              <div className="mt-5 grid gap-3 text-sm">
                <EventSummary event={shownDetail} now={madridNowParts().dateTime} onChanged={() => setVersion((current) => current + 1)} />
                {canManageCalendar(user?.role) && shownDetail.puede_modificar ? <button className="justify-self-start text-sm font-bold text-red-dark underline" type="button" onClick={() => openInCalendar(shownDetail)}>Editar en el calendario</button> : null}
              </div>
            </PanelCard>
          </aside>
        ) : null}
    </div>
  )
}
