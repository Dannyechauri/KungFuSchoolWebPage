import { useCallback, useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router'
import { apiRequest } from '../api/client'
import { getMyExam } from '../features/students/studentsApi'
import { PanelCard } from '../components/PanelCard'
import { Sheet } from '../components/Sheet'
import { features } from '../config/features'
import { BeltMark } from '../features/students/BeltMark'
import { groupByStyle } from '../features/students/groupByStyle'
import { ElectivePicker } from '../features/students/ElectivePicker'
import {
  currentSlot,
  freeSlots,
  acknowledgeCurriculumNotice,
  getCurriculumNotice,
  getMyElectiveCandidates,
  getMyElectives,
  pastSlotsWithElectives,
  requestElective,
  type ElectiveSlot,
} from '../features/students/electivesApi'
import { currentLocale } from '../i18n/i18n'

type Profile = {
  student: {
    id: number
    name: string
    email: string | null
    birthDate: string | null
    joinedOn: string
    active: boolean
    isInstructor: boolean
    /** Sigue el sistema de cinturones. Si no llega (backend anterior), se considera que sí. */
    wushu?: boolean
    mainStyle: { id: number; name: string } | null
  }
  grade: { id: number; name: string; beltColor: string; order: number; requiredForms: number; style: { id: number; name: string } | null } | null
  knownForms: {
    id: number
    name: string
    description: string | null
    style: string
    learnedOn: string
    /** Cinturón al que pertenece la forma (null si no está en ningún currículo). */
    belt?: { id: number; name: string; order: number; beltColor: string | null; kind: 'obligatoria' | 'optativa' | 'opcional' } | null
  }[]
  gradeForms: GradeForm[]
  instructor: { id: number; specialty: string | null; hiredOn: string | null; active: boolean; styles: string[] } | null
}

function initials(name: string) {
  return name.trim().split(/\s+/u).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase('es') ?? '').join('')
}

type GradeForm = {
  id: number
  name: string
  description: string | null
  style: string
  optional: boolean
  /** Optativa del alumno en este grado (llega también como opcional, por compatibilidad con Android). */
  elective?: boolean
  known: boolean
  learning: { percent: number; updatedOn: string } | null
}

type ProfileForm = Omit<GradeForm, 'optional'> & {
  optional: boolean | null
  learnedOn: string | null
}

type PromotionNotification = {
  id_aviso: string
  grado_anterior: string
  grado_nuevo: string
}

type Medal = 'GOLD' | 'SILVER' | 'BRONZE'

type Achievement = {
  month: string
  category: 'overall' | 'attendance' | 'stretching' | 'strength' | 'cardio' | 'forms'
  medal: Medal
  points: number
}

const categoryLabels: Record<Achievement['category'], string> = {
  overall: 'Absoluto',
  attendance: 'Asistencia',
  stretching: 'Estiramiento',
  strength: 'Entrenamiento de fuerza',
  cardio: 'Cardio',
  forms: 'Cantidad de formas',
}

const medals: { key: Medal; label: string; className: string }[] = [
  { key: 'GOLD', label: 'Oro', className: 'bg-[#e0a800] text-ink' },
  { key: 'SILVER', label: 'Plata', className: 'bg-[#aeb4bb] text-ink' },
  { key: 'BRONZE', label: 'Bronce', className: 'bg-[#b8743a] text-white' },
]

const dateFormatter = new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'long', year: 'numeric' })
const monthFormatter = new Intl.DateTimeFormat(currentLocale(), { month: 'long', year: 'numeric' })

function formatMonth(value: string) {
  const [year, month] = value.split('-').map(Number)
  return monthFormatter.format(new Date(year!, month! - 1, 1))
}

function formatDate(value: string | null) {
  if (!value) return 'Sin indicar'
  const [year, month, day] = value.split('-').map(Number)
  return dateFormatter.format(new Date(year!, month! - 1, day!))
}

function DataItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-black tracking-[0.08em] text-muted uppercase">{label}</dt>
      <dd className="m-0 mt-1 font-bold text-ink">{value}</dd>
    </div>
  )
}

/** Una forma del grado: nombre y estado en una línea; el avance se cambia desplegando la fila. */
function GradeFormItem({ form, gradeStyle, onChanged, onViewDescription }: { form: ProfileForm; gradeStyle?: string; onChanged: (message: string) => void; onViewDescription?: () => void }) {
  const [percent, setPercent] = useState(form.learning?.percent ?? 0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(request: () => Promise<unknown>, message: string) {
    setSaving(true)
    setError(null)
    try {
      await request()
      onChanged(message)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo guardar el avance.')
    } finally {
      setSaving(false)
    }
  }

  const saveProgress = (value: number) => run(
    () => apiRequest(`/api/me/forms/${form.id}/progress`, { method: 'PUT', body: JSON.stringify({ percent: value }) }),
    `Avance de ${form.name} guardado: ${value}%.`,
  )
  const stopLearning = () => run(
    () => apiRequest(`/api/me/forms/${form.id}/progress`, { method: 'DELETE' }),
    `Has dejado de marcar ${form.name} como en aprendizaje.`,
  )

  // Al 100 % la forma está lista para el examen; pasa a «Sabida» cuando la escuela te sube de grado.
  const full = !form.known && form.learning?.percent === 100
  const status = form.known ? 'Sabida' : form.learning ? `${form.learning.percent}%` : 'Pendiente'
  const statusClass = form.known ? 'bg-gold text-ink' : full ? 'bg-gold/25 text-ink' : form.learning ? 'bg-red/10 text-red-dark' : 'text-muted'

  return (
    <li className="grid gap-2 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <button
            className="m-0 block cursor-pointer text-left text-ink hover:opacity-70 transition-opacity"
            type="button"
            onClick={() => onViewDescription?.()}
          >
            <strong className="block text-ink">{form.name}</strong>
          </button>
          {/* El estilo solo si no es el de tu grado. */}
          {form.style !== gradeStyle || (form.optional && !form.elective) ? <span className="block text-xs text-muted">{[form.style !== gradeStyle ? form.style : null, form.optional && !form.elective ? 'opcional' : null].filter(Boolean).join(' · ')}</span> : null}
        </div>
        {form.known || form.learning ? (
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${statusClass}`}>{status}</span>
        ) : (
          <button className="min-h-9 shrink-0 rounded-full border border-line bg-white px-3 text-xs font-bold text-red-dark disabled:opacity-50" type="button" disabled={saving} onClick={() => void saveProgress(0)}>
            Empezar a aprenderla
          </button>
        )}
      </div>

      {form.learning && !form.known ? (
        <>
          <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={`Avance en ${form.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={form.learning.percent}>
            <div className={`h-full rounded-full ${full ? 'bg-gold' : 'bg-red'}`} style={{ width: `${form.learning.percent}%` }} />
          </div>
          <details className="text-sm">
            <summary className="w-fit cursor-pointer list-none text-xs font-bold text-red-dark">Cambiar mi avance ›</summary>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <input
                aria-label={`Porcentaje de avance en ${form.name}`}
                className="w-40 accent-red"
                type="range"
                min={0}
                max={100}
                step={5}
                value={percent}
                disabled={saving}
                onChange={(event) => setPercent(Number(event.target.value))}
              />
              <span className="w-10 font-bold tabular-nums text-ink">{percent}%</span>
              <button className="min-h-9 rounded-full bg-red px-4 text-xs font-bold text-white disabled:opacity-50" type="button" disabled={saving || percent === form.learning.percent} onClick={() => void saveProgress(percent)}>
                Guardar avance
              </button>
              <button className="text-xs font-bold text-muted underline disabled:opacity-50" type="button" disabled={saving} onClick={() => void stopLearning()}>
                Dejar de aprender
              </button>
            </div>
          </details>
        </>
      ) : null}
      {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
    </li>
  )
}

/** Sección plegable de Mi ficha (formas sabidas, mis datos). */
function Fold({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-line first:border-t-0">
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-3 font-bold text-ink">
        <span>{title}</span>
        <span className="flex items-center gap-2 text-sm text-muted">
          {meta}
          <span className="transition-transform group-open:rotate-90" aria-hidden="true">›</span>
        </span>
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  )
}

function MedalBadge({ medal }: { medal: Medal }) {
  const { label, className } = medals.find((item) => item.key === medal)!
  return <span className={`inline-block min-w-16 rounded-full px-3 py-1 text-center text-xs font-black uppercase tracking-[0.06em] ${className}`}>{label}</span>
}

function AchievementsDialog({ onClose }: { onClose: () => void }) {
  const [achievements, setAchievements] = useState<Achievement[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    apiRequest<Achievement[]>('/api/me/achievements')
      .then((loaded) => { if (active) setAchievements(loaded) })
      .catch((requestError: unknown) => { if (active) setError(requestError instanceof Error ? requestError.message : 'No se pudieron cargar tus logros.') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  const months = useMemo(() => {
    const groups = new Map<string, Achievement[]>()
    for (const achievement of achievements ?? []) groups.set(achievement.month, [...(groups.get(achievement.month) ?? []), achievement])
    return [...groups.entries()]
  }, [achievements])

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-ink/75 p-4" role="presentation" onClick={onClose}>
      <div className="w-full max-w-2xl" role="dialog" aria-modal="true" aria-labelledby="achievements-title" onClick={(event) => event.stopPropagation()}>
        <PanelCard className="max-h-[85vh] overflow-y-auto border-t-4 border-gold p-6 shadow-2xl md:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Ranking mensual</p>
              <h2 id="achievements-title" className="mt-2 text-3xl font-bold text-ink">Logros</h2>
            </div>
            <button className="rounded-soft border border-line px-3 py-1.5 text-sm font-bold text-ink" type="button" autoFocus onClick={onClose}>Cerrar</button>
          </div>

          {error ? <p className="mt-5 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
          {!error && !achievements ? <p className="mt-5 text-muted">Cargando tus logros…</p> : null}
          {achievements ? (
            <>
              <dl className="mt-5 grid grid-cols-3 gap-3">
                {medals.map(({ key, label }) => (
                  <div key={key} className="rounded-soft border border-line p-3 text-center">
                    <dt className="text-xs font-black uppercase tracking-[0.08em] text-muted">{label}</dt>
                    <dd className="m-0 mt-1 text-3xl font-bold text-ink" aria-label={`${label}: ${achievements.filter((item) => item.medal === key).length}`}>
                      {achievements.filter((item) => item.medal === key).length}
                    </dd>
                  </div>
                ))}
              </dl>
              {months.length === 0 ? (
                <p className="mt-5 text-sm text-muted">Todavía no tienes medallas. Se otorgan al terminar cada mes a quienes logran más puntos en cada categoría.</p>
              ) : months.map(([month, items]) => (
                <section key={month} className="mt-6">
                  <h3 className="m-0 text-sm font-black uppercase tracking-[0.08em] text-red-dark">{formatMonth(month)}</h3>
                  <ul className="mt-1 grid divide-y divide-line">
                    {items.map((item) => (
                      <li key={item.category} className="flex items-center justify-between gap-3 py-3">
                        <div>
                          <strong className="block text-base text-ink">{categoryLabels[item.category]}</strong>
                          <span className="text-sm text-muted">{item.points} {item.points === 1 ? 'punto' : 'puntos'}</span>
                        </div>
                        <MedalBadge medal={item.medal} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </>
          ) : null}
        </PanelCard>
      </div>
    </div>
  )
}

export function ProfilePage() {
  const onPromotionNotificationsChange = useOutletContext<{ onPendingPromotionNoticesChange: (count: number) => void } | undefined>()?.onPendingPromotionNoticesChange
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const [promotionNotifications, setPromotionNotifications] = useState<PromotionNotification[]>([])
  const [promotionError, setPromotionError] = useState<string | null>(null)
  const [acknowledgingPromotionId, setAcknowledgingPromotionId] = useState<string | null>(null)
  const [achievementsOpen, setAchievementsOpen] = useState(false)
  const closeAchievements = useCallback(() => setAchievementsOpen(false), [])
  const [examGrade, setExamGrade] = useState<string | null>(null)
  const [slots, setSlots] = useState<ElectiveSlot[]>([])
  const [electivePicker, setElectivePicker] = useState<ElectiveSlot | null>(null)
  const [curriculumComplete, setCurriculumComplete] = useState(false)
  const [selectedForm, setSelectedForm] = useState<Profile['knownForms'][number] | null>(null)
  const [selectedLearningForm, setSelectedLearningForm] = useState<ProfileForm | null>(null)
  const handleFormChanged = (message: string) => { setNotice(message); setReloadKey((key) => key + 1) }

  useEffect(() => {
    let active = true
    apiRequest<PromotionNotification[]>('/api/me/promotions')
      .then((loaded) => {
        if (!active) return
        setPromotionNotifications(loaded)
        onPromotionNotificationsChange?.(loaded.length)
        setPromotionError(null)
      })
      .catch((error: unknown) => {
        if (active) setPromotionError(error instanceof Error ? error.message : 'No se pudieron cargar las felicitaciones pendientes.')
      })
    return () => { active = false }
  }, [onPromotionNotificationsChange])

  useEffect(() => {
    let active = true
    apiRequest<Profile>('/api/me/profile')
      .then((loaded) => { if (active) { setProfile(loaded); setLoadError(null) } })
      .catch((error: unknown) => { if (active) setLoadError(error instanceof Error ? error.message : 'No se pudo cargar tu ficha.') })
    // El aviso de examen es un extra: si falla, la ficha se ve igual.
    getMyExam().then((exam) => { if (active) setExamGrade(exam.nextGrade) }).catch(() => undefined)
    // Las optativas tampoco impiden ver la ficha (y no existen para quien no sigue los cinturones).
    getMyElectives().then((loaded) => { if (active) setSlots(Array.isArray(loaded) ? loaded : []) }).catch(() => { if (active) setSlots([]) })
    getCurriculumNotice().then((loaded) => { if (active) setCurriculumComplete(loaded?.complete === true) }).catch(() => undefined)
    return () => { active = false }
  }, [reloadKey])

  const gradeFormItems = useMemo<ProfileForm[]>(() => {
    const learnedDates = new Map((profile?.knownForms ?? []).map((form) => [form.id, form.learnedOn]))
    return (profile?.gradeForms ?? []).map((form) => ({ ...form, learnedOn: learnedDates.get(form.id) ?? null }))
  }, [profile])

  if (loadError) {
    return (
      <section className="max-w-6xl">
        <h1 className="m-0 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Mi ficha</h1>
        <div className="mt-8 rounded-soft bg-red/10 p-4" role="alert">
          <p className="m-0 text-sm font-bold text-red-dark">{loadError}</p>
          <button className="mt-2 text-sm font-bold underline" type="button" onClick={() => { setLoadError(null); setReloadKey((key) => key + 1) }}>Reintentar</button>
        </div>
      </section>
    )
  }

  if (!profile) return <p className="text-muted">Cargando tu ficha…</p>

  const { student, grade, gradeForms, instructor } = profile
  // El currículum marcial (cinturón y formas) es solo para usuarios wushu; el resto ve sus datos.
  const wushu = student.wushu !== false
  const requiredGradeForms = gradeForms.filter((form) => !form.optional)
  const knownRequired = requiredGradeForms.filter((form) => form.known).length
  // Optativas: los bloques solo aparecen si algún cinturón pide alguna; si no, la ficha se ve como siempre.
  const current = currentSlot(slots)
  const currentRequired = current?.required ?? 0
  const electiveItems = gradeFormItems.filter((form) => form.elective)
  // Cinturones superados con huecos sin indicar, y peticiones que esperan a la escuela. Las aceptadas
  // ya están en el currículum marcial y no se repiten aquí.
  const pastSlots = pastSlotsWithElectives(slots)
  const pendingSlots = pastSlots.filter((slot) => freeSlots(slot) > 0)
  // Cinturones superados con algo por completar (huecos o peticiones esperando), con su recuento.
  const incompleteSlots = pastSlots.filter((slot) => freeSlots(slot) > 0 || slot.electives.some((elective) => elective.status === 'PENDIENTE'))
  const missing = pendingSlots.reduce((total, slot) => total + freeSlots(slot), 0)
  const showBlocks = currentRequired > 0 || electiveItems.length > 0
  const formBlocks = [
    { title: 'Obligatorias', meta: requiredGradeForms.length ? `${knownRequired} de ${requiredGradeForms.length}` : '', items: gradeFormItems.filter((form) => !form.optional), empty: null },
    { title: 'Optativas', meta: `${electiveItems.length} de ${currentRequired}`, items: electiveItems, empty: 'La escuela te asignará tus optativas.' },
    { title: 'Opcionales', meta: '', items: gradeFormItems.filter((form) => form.optional && !form.elective), empty: null },
  ]

  const personalData = (
    <>
      <dl className="m-0 grid gap-4 sm:grid-cols-2">
        <DataItem label="Correo electrónico" value={student.email ?? 'Sin indicar'} />
        <DataItem label="Fecha de nacimiento" value={formatDate(student.birthDate)} />
        <DataItem label="Alumno desde" value={formatDate(student.joinedOn)} />
        {wushu ? <DataItem label="Estilo principal" value={student.mainStyle?.name ?? 'Sin asignar'} /> : null}
        {instructor ? <DataItem label="Instructor desde" value={formatDate(instructor.hiredOn)} /> : null}
        {instructor ? <DataItem label="Estilos que enseña" value={instructor.styles.length ? instructor.styles.join(', ') : 'Sin asignar'} /> : null}
        {instructor?.specialty ? <DataItem label="Especialidad" value={instructor.specialty} /> : null}
      </dl>
      <p className="m-0 mt-4 text-sm text-muted">Si algún dato no es correcto, avisa a la administración.</p>
    </>
  )

  async function acknowledgePromotion(notification: PromotionNotification) {
    setAcknowledgingPromotionId(notification.id_aviso)
    try {
      await apiRequest(`/api/me/promotions/${notification.id_aviso}/acknowledge`, { method: 'POST' })
      const remaining = promotionNotifications.filter((item) => item.id_aviso !== notification.id_aviso)
      setPromotionNotifications(remaining)
      onPromotionNotificationsChange?.(remaining.length)
      setPromotionError(null)
    } catch (error: unknown) {
      setPromotionError(error instanceof Error ? error.message : 'No se pudo confirmar la recepción.')
    } finally {
      setAcknowledgingPromotionId(null)
    }
  }

  return (
    <section className="mx-auto max-w-2xl lg:mx-0">
      {promotionNotifications[0] ? (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-ink/75 p-4" role="presentation">
          <div className="w-full max-w-xl" role="dialog" aria-modal="true" aria-labelledby="promotion-title">
            <PanelCard className="border-t-4 border-gold p-6 shadow-2xl md:p-8">
              <p className="m-0 text-xs font-black uppercase tracking-[0.12em] text-red-dark">Nuevo grado</p>
              <h2 id="promotion-title" className="mt-3 text-3xl font-bold text-ink">¡Felicidades, {student.name}!</h2>
              <p className="mt-4 text-base leading-7 text-muted">
                Has ascendido de <strong className="text-ink">{promotionNotifications[0].grado_anterior}</strong> a <strong className="text-ink">{promotionNotifications[0].grado_nuevo}</strong>. ¡Enhorabuena por este logro!
              </p>
              {promotionError ? <p className="mt-4 text-sm font-bold text-red-dark" role="alert">{promotionError}</p> : null}
              <button
                className="mt-6 min-h-11 rounded-full bg-red px-5 text-sm font-bold text-white hover:bg-red-dark disabled:opacity-60"
                type="button"
                autoFocus
                disabled={acknowledgingPromotionId === promotionNotifications[0].id_aviso}
                onClick={() => void acknowledgePromotion(promotionNotifications[0]!)}
              >
                {acknowledgingPromotionId === promotionNotifications[0].id_aviso ? 'Confirmando…' : 'Confirmar recepción'}
              </button>
            </PanelCard>
          </div>
        </div>
      ) : null}
      {features.performance && achievementsOpen ? <AchievementsDialog onClose={closeAchievements} /> : null}
      <h1 className="sr-only">Mi ficha</h1>

      {/* 1. Quién eres y tu grado, en una tarjeta pequeña. */}
      <PanelCard className="flex items-center gap-4 p-4">
        {!wushu ? (
          // Sin currículum marcial: un círculo claro con las iniciales, para que no parezca un cinturón.
          <span className="grid size-14 shrink-0 place-items-center rounded-full border-4 border-line bg-white text-lg font-bold text-muted" aria-hidden="true">{initials(student.name)}</span>
        ) : grade ? <BeltMark color={grade.beltColor} className="size-14 ring-4 ring-line" /> : <span className="size-14 shrink-0 rounded-full border-4 border-line bg-sidebar" aria-hidden="true" />}
        <div className="min-w-0 flex-1">
          <h2 className="m-0 break-words text-xl font-bold text-ink">{student.name}</h2>
          {wushu ? (
            <p className="m-0 mt-0.5 font-semibold text-red-dark">
              {grade ? grade.name : 'Sin grado asignado'}{grade?.style ? ` · ${grade.style.name}` : ''}
            </p>
          ) : null}
          <p className="m-0 mt-0.5 text-sm text-muted">
            {student.isInstructor ? 'Alumno e instructor' : 'Alumno'} desde {formatMonth(student.joinedOn.slice(0, 7))}
          </p>
        </div>
        {features.performance ? <button className="min-h-11 shrink-0 rounded-full bg-gold px-4 text-sm font-bold text-ink hover:brightness-95" type="button" onClick={() => setAchievementsOpen(true)}>Logros</button> : null}
      </PanelCard>

      {examGrade ? (
        <section className="mt-4 grid gap-1 rounded-soft border border-gold/50 bg-gold/15 p-4" aria-label="Listo para examen">
          <p className="m-0 text-base font-bold text-ink">¡Listo para el examen de {examGrade}!</p>
          <p className="m-0 text-sm text-muted">Cuando lo apruebes, tus formas pasarán a «Sabida».</p>
        </section>
      ) : null}

      {!wushu ? (
        <PanelCard className="mt-4 p-4">
          <h2 className="m-0 mb-3 text-lg font-bold text-ink">Mis datos</h2>
          {personalData}
        </PanelCard>
      ) : null}

      {/* 2. Pendiente: optativas de cinturones anteriores por indicar. Es provisional (para quien entra
          con un cinturón alto) y solo aparece mientras falte algo según el esquema de su estilo. */}
      {wushu && incompleteSlots.length ? (
        <section className="mt-4 grid gap-2 rounded-soft border border-gold/50 bg-gold/15 p-4" aria-labelledby="pending-electives-title">
          <h2 id="pending-electives-title" className="m-0 text-base font-bold text-ink">{missing === 1 ? 'Te falta 1 optativa por indicar' : missing ? `Te faltan ${missing} optativas por indicar` : 'La escuela está revisando tus optativas'}</h2>
          <p className="m-0 text-sm text-muted">Para completar tu currículum marcial, indica qué optativas hiciste en cada cinturón anterior. La escuela lo revisará.</p>
          <ul className="m-0 grid list-none gap-2 p-0" aria-label="Cinturones por completar">
            {incompleteSlots.map((slot) => {
              const indicated = slot.electives.length
              return (
                <li key={slot.gradeId} className="grid gap-1 rounded-soft bg-white/70 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <BeltMark color={slot.beltColor} className="size-3 shrink-0 ring-1 ring-ink/15" />
                      <strong className="text-sm text-ink">{slot.name}</strong>
                      <span className="text-xs font-bold text-muted">{indicated} de {slot.required} {slot.required === 1 ? 'indicada' : 'indicadas'}</span>
                    </span>
                    {freeSlots(slot) > 0 ? (
                      <button className="min-h-9 rounded-full border border-gold bg-white px-3.5 text-xs font-bold text-ink" type="button" aria-label={`Indicar optativa de ${slot.name}`} onClick={() => { setNotice(null); setElectivePicker(slot) }}>Indicar</button>
                    ) : null}
                  </div>
                  {slot.electives.filter((elective) => elective.status === 'PENDIENTE').map((elective) => (
                    <span key={elective.formId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="min-w-0"><strong className="text-ink">{elective.name}</strong> <span className="text-xs text-muted">{elective.style}</span></span>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-red-dark">Pendiente de revisar</span>
                    </span>
                  ))}
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {/* Último aviso cuando la escuela ha aceptado todo: se ve una vez y desaparece con «Entendido». */}
      {wushu && !incompleteSlots.length && curriculumComplete ? (
        <section className="mt-4 grid gap-2 rounded-soft border border-gold/50 bg-gold/15 p-4" aria-labelledby="curriculum-complete-title">
          <h2 id="curriculum-complete-title" className="m-0 text-base font-bold text-ink">¡Tu currículum marcial está completo!</h2>
          <p className="m-0 text-sm text-muted">La escuela ha aceptado todas tus optativas de cinturones anteriores. Las tienes en «Mi currículum marcial».</p>
          <button className="min-h-10 w-fit rounded-full bg-red px-4 text-sm font-bold text-white" type="button" onClick={() => { setCurriculumComplete(false); void acknowledgeCurriculumNotice().catch(() => undefined) }}>Entendido</button>
        </section>
      ) : null}

      {/* 3. Lo que estás aprendiendo ahora, a la vista, con tu avance. */}
      {wushu ? <PanelCard className="mt-4 px-4 pt-4 pb-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="m-0 text-lg font-bold text-ink">Lo que estás aprendiendo</h2>
          {requiredGradeForms.length > 0 ? <span className="text-sm font-bold text-muted">{knownRequired} de {requiredGradeForms.length} obligatorias</span> : null}
        </div>
        {requiredGradeForms.length > 0 ? (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round((knownRequired / requiredGradeForms.length) * 100)}%` }} />
          </div>
        ) : null}
        {notice ? <p className="m-0 mt-3 rounded-soft bg-gold/30 px-3 py-2 text-sm font-bold text-ink" role="status">{notice}</p> : null}
        {gradeForms.length === 0
          ? <p className="m-0 py-3 text-sm text-muted">Tu grado todavía no tiene formas asignadas.</p>
          : (
            showBlocks ? formBlocks.map((block) => (block.items.length || block.empty) && !(block.title === 'Optativas' && currentRequired === 0 && !block.items.length) ? (
              <div key={block.title}>
                <h3 className="m-0 mt-3 text-xs font-black uppercase tracking-[0.1em] text-red-dark">{block.title}{block.meta ? ` · ${block.meta}` : ''}</h3>
                {block.items.length ? (
                  <ul className="m-0 grid list-none divide-y divide-line p-0" aria-label={block.title}>
                    {block.items.map((form) => <GradeFormItem key={`${form.id}-${form.learning?.percent ?? 'none'}`} form={form} gradeStyle={grade?.style?.name} onChanged={handleFormChanged} onViewDescription={() => setSelectedLearningForm(form)} />)}
                  </ul>
                ) : <p className="m-0 py-2 text-sm text-muted">{block.empty}</p>}
              </div>
            ) : null) : (
              <ul className="m-0 mt-1 grid list-none divide-y divide-line p-0">
                {gradeFormItems.map((form) => <GradeFormItem key={`${form.id}-${form.learning?.percent ?? 'none'}`} form={form} gradeStyle={grade?.style?.name} onChanged={handleFormChanged} onViewDescription={() => setSelectedLearningForm(form)} />)}
              </ul>
            )
          )}
      </PanelCard> : null}

      {/* 4. Mi currículum marcial: todo lo que sabes, por estilos (el tuyo primero), en el orden en que
          lo aprendiste y con el cinturón de cada forma. */}
      {wushu ? (
        <PanelCard className="mt-4 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="m-0 text-lg font-bold text-ink">Mi currículum marcial</h2>
            <span className="text-sm font-bold text-muted">{profile.knownForms.length} {profile.knownForms.length === 1 ? 'forma' : 'formas'}</span>
          </div>
          {profile.knownForms.length === 0 ? <p className="m-0 mt-2 text-sm text-muted">Todavía no hay formas registradas como sabidas.</p> : (
            groupByStyle(profile.knownForms, (form) => form.style, grade?.style?.name).map(([styleName, forms]) => (
              <section key={styleName} className="mt-4" aria-label={`Currículum de ${styleName}`}>
                <h3 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-red-dark">{styleName} · {forms.length}</h3>
                <ol className="m-0 mt-1 list-none divide-y divide-line p-0 text-sm">
                  {forms.map((form) => (
                    <li key={form.id} className="flex items-center gap-3 py-2">
                      <BeltMark color={form.belt?.beltColor} className="size-3 shrink-0 ring-1 ring-ink/15" />
                      <button
                        onClick={() => setSelectedForm(form)}
                        className="min-w-0 flex-1 cursor-pointer text-left hover:opacity-70 transition-opacity"
                      >
                        <strong className="block text-ink">{form.name}</strong>
                        {form.belt ? <span className="block text-xs text-muted">{form.belt.name} · {form.belt.kind}</span> : null}
                      </button>
                      <time className="shrink-0 text-xs text-muted" dateTime={form.learnedOn}>{formatDate(form.learnedOn)}</time>
                    </li>
                  ))}
                </ol>
              </section>
            ))
          )}
        </PanelCard>
      ) : null}

      {wushu ? (
        <PanelCard className="mt-4 px-4">
          <Fold title="Mis datos">
            {personalData}
          </Fold>
        </PanelCard>
      ) : null}

      {electivePicker ? (
        <ElectivePicker
          title={`Optativa de ${electivePicker.name}`}
          intro="Elige la forma que hiciste como optativa en este cinturón. La escuela revisará tu petición."
          actionLabel="Pedir"
          confirmQuestion={(formName) => `¿Indicar ${formName} como la optativa que hiciste en ${electivePicker.name}? La escuela lo revisará.`}
          knownLabel="Ya las sabes"
          preferredStyle={grade?.style?.name}
          loadCandidates={() => getMyElectiveCandidates(electivePicker.gradeId)}
          onClose={() => setElectivePicker(null)}
          onPick={async (formId) => {
            await requestElective(electivePicker.gradeId, formId)
            setElectivePicker(null)
            handleFormChanged(`Petición enviada. La escuela revisará tu optativa de ${electivePicker.name}.`)
          }}
        />
      ) : null}

      {selectedForm ? (
        <Sheet
          title={selectedForm.name}
          onClose={() => setSelectedForm(null)}
        >
          <div className="grid gap-4">
            <div className="grid gap-2">
              <div className="flex items-center gap-2">
                <BeltMark color={selectedForm.belt?.beltColor} className="size-4 ring-1 ring-ink/15" />
                <span className="text-sm font-bold text-muted">{selectedForm.style}</span>
              </div>
              {selectedForm.belt ? (
                <p className="m-0 text-sm text-muted">{selectedForm.belt.name} · {selectedForm.belt.kind}</p>
              ) : null}
            </div>
            {selectedForm.description ? (
              <div className="grid gap-2">
                <h3 className="m-0 text-sm font-bold text-ink">Descripción</h3>
                <p className="m-0 text-sm text-ink whitespace-pre-wrap">{selectedForm.description}</p>
              </div>
            ) : (
              <p className="m-0 text-sm text-muted">No hay descripción disponible.</p>
            )}
            <div className="text-xs text-muted">
              Aprendida el {formatDate(selectedForm.learnedOn)}
            </div>
          </div>
        </Sheet>
      ) : null}

      {selectedLearningForm ? (
        <Sheet
          title={selectedLearningForm.name}
          onClose={() => setSelectedLearningForm(null)}
        >
          <div className="grid gap-4">
            <div className="grid gap-2">
              <span className="text-sm font-bold text-muted">{selectedLearningForm.style}</span>
              {selectedLearningForm.optional ? (
                <p className="m-0 text-xs text-muted">Opcional</p>
              ) : null}
            </div>
            {selectedLearningForm.description ? (
              <div className="grid gap-2">
                <h3 className="m-0 text-sm font-bold text-ink">Descripción</h3>
                <p className="m-0 text-sm text-ink whitespace-pre-wrap">{selectedLearningForm.description}</p>
              </div>
            ) : (
              <p className="m-0 text-sm text-muted">No hay descripción disponible.</p>
            )}
            {selectedLearningForm.learning ? (
              <div className="text-xs text-muted">
                Avance: {selectedLearningForm.learning.percent}%
              </div>
            ) : null}
          </div>
        </Sheet>
      ) : null}
    </section>
  )
}
