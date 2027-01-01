import { useState, type FormEvent } from 'react'
import { SelectField } from '../../components/SelectField'
import { Sheet } from '../../components/Sheet'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { getInstructorLoad, instructorLoadText, key, updateStudent, type GradeRow, type StudentPatch, type StudentRow, type StyleRow } from '../students/studentsApi'

const inputClass = 'min-h-11 w-full rounded-soft border border-line bg-white px-3 text-ink'
const labelClass = 'grid min-w-0 gap-1.5 text-sm font-bold text-muted'
const day = (value: string | null | undefined) => (value ? value.slice(0, 10) : '')

/**
 * «Editar datos» de un alumno (solo admin, ticket C2). Estilo y grado van juntos: al cambiar el
 * estilo solo se ofrecen sus grados. Nunca se borra: «Dar de baja» lo pasa a Antiguos.
 */
export function StudentDataSheet({ student, styles, grades, onClose, onSaved }: {
  student: StudentRow
  styles: StyleRow[]
  grades: GradeRow[]
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [styleId, setStyleId] = useState(key(student.id_estilo_principal))
  const [gradeId, setGradeId] = useState(key(student.id_grado))
  // Quien tiene un estilo es wushu: al ponérselo se marca solo, y aún se puede desmarcar.
  const [wushu, setWushu] = useState(student.es_wushu !== false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const styleGrades = grades
    .filter((grade) => key(grade.id_estilo) === styleId)
    .sort((a, b) => (a.orden_grado ?? 0) - (b.orden_grado ?? 0))

  async function send(patch: StudentPatch, message: string) {
    setSaving(true)
    setError(null)
    try {
      await updateStudent(key(student.id_alumno), patch)
      onSaved(message)
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
      setSaving(false)
    }
  }

  // Si es instructor, el aviso de baja dice lo que quedará «sin instructor».
  const [leaveLoad, setLeaveLoad] = useState<string | null>(null)
  async function askLeave() {
    setError(null)
    if (student.es_instructor) {
      try {
        setLeaveLoad(instructorLoadText(await getInstructorLoad(key(student.id_alumno))))
      } catch {
        setLeaveLoad(null)
      }
    }
    setConfirmLeave(true)
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const next: StudentPatch = {
      nombre: String(data.get('nombre')).trim(),
      correo_electronico: String(data.get('correo') ?? '').trim() || null,
      fecha_nacimiento: String(data.get('nacimiento') ?? '') || null,
      fecha_ingreso: String(data.get('ingreso') ?? ''),
      id_estilo_principal: styleId || null,
      id_grado: gradeId || null,
      es_wushu: wushu,
    }
    // Solo se envía lo que ha cambiado (p. ej. el correo, que el backend comprueba que no esté repetido).
    const before: StudentPatch = {
      nombre: student.nombre,
      correo_electronico: student.correo_electronico ?? null,
      fecha_nacimiento: day(student.fecha_nacimiento) || null,
      fecha_ingreso: day(student.fecha_ingreso),
      id_estilo_principal: key(student.id_estilo_principal) || null,
      id_grado: key(student.id_grado) || null,
      es_wushu: student.es_wushu !== false,
    }
    const patch = Object.fromEntries(Object.entries(next).filter(([field, value]) => before[field as keyof StudentPatch] !== value)) as StudentPatch
    if (!Object.keys(patch).length) { onClose(); return }
    void send(patch, 'Datos guardados.')
  }

  return (
    <Sheet
      title="Editar datos"
      onClose={onClose}
      footer={(
        <>
          <button className="min-h-12 rounded-full bg-red text-base font-bold text-white disabled:opacity-50" type="submit" form="student-data-form" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
          {student.activo ? (
            confirmLeave ? (
              <div className="grid gap-2 rounded-soft bg-red/10 p-3" role="group" aria-label="Confirmar la baja">
                <p className="m-0 text-sm text-ink"><strong>{student.nombre}</strong> no podrá entrar en la app y saldrá de las clases a las que estaba apuntado.{leaveLoad ? ` Como instructor tiene ${leaveLoad}: quedarán sin instructor hasta que asignes a otro (lo verás en Gestión).` : ''} Se puede reactivar cuando quieras.</p>
                <div className="flex flex-wrap gap-2">
                  <button className="min-h-10 rounded-full bg-red px-4 text-sm font-bold text-white disabled:opacity-50" type="button" disabled={saving} onClick={() => void send({ activo: false }, `${student.nombre} está de baja.`)}>Sí, dar de baja</button>
                  <button className="min-h-10 rounded-full px-4 text-sm font-bold text-muted" type="button" onClick={() => setConfirmLeave(false)}>Cancelar</button>
                </div>
              </div>
            ) : <button className="min-h-10 text-sm font-bold text-red-dark" type="button" disabled={saving} onClick={() => void askLeave()}>Dar de baja</button>
          ) : <button className="min-h-10 text-sm font-bold text-red-dark" type="button" disabled={saving} onClick={() => void send({ activo: true }, `${student.nombre} vuelve a estar activo.`)}>Reactivar</button>}
        </>
      )}
    >
      <form id="student-data-form" className="grid gap-3" onSubmit={save}>
        <label className={labelClass}>Nombre<input className={inputClass} name="nombre" defaultValue={student.nombre} maxLength={100} required /></label>
        <label className={labelClass}>Correo<input className={inputClass} name="correo" type="email" defaultValue={student.correo_electronico ?? ''} maxLength={150} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className={labelClass}>Nacimiento<input className={inputClass} name="nacimiento" type="date" defaultValue={day(student.fecha_nacimiento)} /></label>
          <label className={labelClass}>En la escuela desde<input className={inputClass} name="ingreso" type="date" defaultValue={day(student.fecha_ingreso)} required /></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className={labelClass}>Estilo
            <SelectField value={styleId} onChange={(event) => { setStyleId(event.currentTarget.value); setGradeId(''); if (event.currentTarget.value) setWushu(true) }}>
              <option value="">Sin estilo</option>
              {[...styles].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((style) => <option key={key(style.id_estilo)} value={key(style.id_estilo)}>{style.nombre}</option>)}
            </SelectField>
          </label>
          <label className={labelClass}>Grado
            <SelectField value={gradeId} onChange={(event) => setGradeId(event.currentTarget.value)} disabled={!styleId}>
              <option value="">Sin grado</option>
              {styleGrades.map((grade) => <option key={key(grade.id_grado)} value={key(grade.id_grado)}>{grade.nombre}</option>)}
            </SelectField>
          </label>
        </div>
        {styleId && !styleGrades.length ? <p className="m-0 text-xs text-muted">Este estilo todavía no tiene grados.</p> : null}
        <label className="flex min-h-11 items-start gap-3 rounded-soft border border-line bg-white p-3 text-sm text-ink">
          <input className="mt-0.5 size-5 shrink-0 accent-red" type="checkbox" name="wushu" checked={wushu} onChange={(event) => setWushu(event.currentTarget.checked)} />
          <span>
            <strong className="block">Wushu</strong>
            <span className="text-muted">Practica artes marciales chinas, con o sin cinturones: ve los cursos de wushu y su currículum marcial. Si se desmarca, su cinturón y sus formas se conservan pero no se le muestran, y sale de las clases futuras que deje de ver.</span>
          </span>
        </label>
        {gradeId !== key(student.id_grado) && gradeId ? <p className="m-0 rounded-soft bg-gold/15 p-2.5 text-xs text-ink">Si es un ascenso (un grado más alto del mismo estilo), el alumno verá «¡Enhorabuena!» al entrar en la app.</p> : null}
        {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      </form>
    </Sheet>
  )
}
