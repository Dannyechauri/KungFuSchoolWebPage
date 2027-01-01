import { TableHead, tableColumns, tableRowClass } from '../../components/ResponsiveTable'
import { useEffect, useState, type FormEvent } from 'react'
import { ApiRequestError } from '../../api/client'
import { BackLink } from '../../components/BackLink'
import { PanelCard } from '../../components/PanelCard'
import { Sheet } from '../../components/Sheet'
import { createCalendarRoom, entityKey, getCalendarRooms, updateCalendarRoom, type CalendarRoom } from '../calendar/calendarApi'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { Loading } from '../../motion/Loading'

/** Al desactivar, un 409 significa que la sala aún tiene clases futuras. */
function toggleError(error: unknown, fallback: string) {
  if (error instanceof ApiRequestError && error.status === 409) return 'Mueve o cancela las clases futuras de esta sala antes de desactivarla.'
  return error instanceof Error ? error.message : fallback
}

/** Hoja para crear una sala o cambiarle el nombre. */
function RoomSheet({ room, onClose, onSaved }: { room: CalendarRoom | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(room?.nombre ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (room) await updateCalendarRoom(room.id_sala, { nombre: name.trim() })
      else await createCalendarRoom(name.trim())
      onSaved()
    } catch (saveError) {
      setError(saveError instanceof ApiRequestError && saveError.status === 409 ? 'Ya existe una sala con ese nombre.' : (saveError instanceof Error ? saveError.message : 'No se pudo guardar la sala.'))
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={room ? 'Cambiar nombre' : 'Nueva sala'}
      onClose={onClose}
      footer={<button className="min-h-12 rounded-full bg-red text-base font-bold text-white disabled:opacity-50" type="submit" form="room-form" disabled={saving || !name.trim()}>{saving ? 'Guardando…' : room ? 'Guardar' : 'Crear sala'}</button>}
    >
      <form id="room-form" className="grid gap-3" onSubmit={(event) => void save(event)}>
        <label className="grid gap-1.5 text-sm font-bold text-muted">Nombre de la sala
          <input className="min-h-11 w-full rounded-soft border border-line bg-white px-3 text-ink" value={name} onChange={(event) => setName(event.currentTarget.value)} maxLength={100} required />
        </label>
        {error ? <p className="m-0 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      </form>
    </Sheet>
  )
}

/** Gestión › Salas (ticket C2): activar o desactivar con un toque y cambiar el nombre. */
const ROOM_COLUMNS = 'minmax(12rem,1fr) minmax(0,2fr) auto'

export function RoomsPage() {
  const [rooms, setRooms] = useState<CalendarRoom[] | null>(null)
  const [editing, setEditing] = useState<CalendarRoom | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    getCalendarRooms()
      .then((loaded) => { if (active) setRooms(loaded) })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [reload])

  async function toggle(room: CalendarRoom) {
    setBusy(entityKey(room.id_sala))
    setError(null)
    try {
      await updateCalendarRoom(room.id_sala, { activo: !room.activo })
      setReload((value) => value + 1)
    } catch (failure) {
      setError(toggleError(failure, 'No se pudo actualizar la sala.'))
    } finally {
      setBusy(null)
    }
  }

  const sorted = [...(rooms ?? [])].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'))

  return (
    <section className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 pb-20 lg:mx-0 lg:max-w-4xl lg:pb-0">
      <BackLink to="/gestion" label="Volver a Gestión" />
      <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Salas</h1>
      <p className="m-0 text-sm text-muted">Una sala desactivada no sale al programar clases. Para desactivarla, antes hay que mover o cancelar sus clases futuras.</p>

      {error ? <p className="m-0 rounded-soft bg-red/10 p-3 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      {rooms === null && !error ? <Loading className="m-0 text-sm text-muted">Cargando salas…</Loading> : null}

      {rooms !== null ? (
        <PanelCard className="px-4 py-1">
          {sorted.length === 0 ? <p className="m-0 py-3 text-sm text-muted">Todavía no hay salas.</p> : (<>
            <TableHead className="pt-3" columns={['Sala', 'Estado', 'Activa']} template={ROOM_COLUMNS} />
            <ul className="m-0 list-none divide-y divide-line p-0" aria-label="Lista de salas">
              {sorted.map((room) => {
                const id = entityKey(room.id_sala)
                return (
                  <li key={id} className={`flex min-h-14 items-center gap-3 py-2 ${tableRowClass}`} style={tableColumns(ROOM_COLUMNS)}>
                    <button className="min-w-0 flex-1 text-left lg:col-span-2 lg:grid lg:grid-cols-subgrid lg:items-center" type="button" onClick={() => setEditing(room)} aria-label={`Cambiar nombre de ${room.nombre}`}>
                      <strong className={`block truncate text-sm ${room.activo ? 'text-ink' : 'text-muted'}`}>{room.nombre}</strong>
                      <small className="block text-xs text-muted">{room.activo ? 'Activa' : 'Desactivada'}</small>
                    </button>
                    <button
                      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${room.activo ? 'bg-green-700' : 'bg-line'}`}
                      type="button"
                      role="switch"
                      aria-checked={room.activo}
                      aria-label={`${room.nombre} activa`}
                      disabled={busy !== null}
                      onClick={() => void toggle(room)}
                    >
                      <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${room.activo ? 'right-1' : 'left-1'}`} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </>)}
        </PanelCard>
      ) : null}

      <button className="min-h-11 justify-self-start rounded-full bg-red px-5 text-sm font-bold text-white" type="button" onClick={() => setEditing('new')}>+ Nueva sala</button>

      {editing ? (
        <RoomSheet
          room={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); setReload((value) => value + 1) }}
        />
      ) : null}
    </section>
  )
}
