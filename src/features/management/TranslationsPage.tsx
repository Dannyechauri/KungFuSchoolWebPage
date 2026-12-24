import { useEffect, useMemo, useState } from 'react'
import { BackLink } from '../../components/BackLink'
import { PanelCard } from '../../components/PanelCard'
import { loadSchoolTexts } from '../../i18n/schoolTexts'
import { Loading } from '../../motion/Loading'
import { calendarErrorMessage } from '../calendar/calendarErrors'
import { getSchoolTexts, saveSchoolTexts, type SchoolText } from './translationsApi'

const sections: [SchoolText['section'], string][] = [
  ['cinturones', 'Cinturones'], ['estilos', 'Estilos'], ['formas', 'Formas'], ['cursos', 'Cursos'], ['salas', 'Salas'], ['clases', 'Notas de las clases'],
]
const fieldLabels: Record<SchoolText['field'], string> = { nombre: 'Nombre', tema: 'Tema', descripcion: 'Descripción' }
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/**
 * Gestión › Traducciones: lo que escribe la escuela, con su versión en catalán al lado. Se cambian varias y
 * se guardan juntas. Sin traducción se ve el castellano. Para otro idioma basta con cambiar `language`.
 */
export function TranslationsPage({ language = 'ca' }: { language?: string }) {
  const [texts, setTexts] = useState<SchoolText[] | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [onlyPending, setOnlyPending] = useState(true)
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    getSchoolTexts(language)
      .then((loaded) => {
        if (!active) return
        setTexts(loaded)
        if (!loaded.some((item) => item.text === null)) setOnlyPending(false)
      })
      .catch((loadError: unknown) => { if (active) setError(calendarErrorMessage(loadError)) })
    return () => { active = false }
  }, [language, version])

  const pending = texts?.filter((item) => item.text === null).length ?? 0
  const changes = useMemo(() => (texts ?? [])
    .filter((item) => drafts[item.original] !== undefined && drafts[item.original]!.trim() !== (item.text ?? ''))
    .map((item) => ({ original: item.original, text: drafts[item.original]!.trim() || null })), [texts, drafts])
  const term = normalize(query.trim())
  const shown = (texts ?? []).filter((item) => (!onlyPending || item.text === null || drafts[item.original] !== undefined)
    && (!term || normalize(`${item.original} ${item.text ?? ''}`).includes(term)))

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await saveSchoolTexts(language, changes)
      setNotice(changes.length === 1 ? '1 traducción guardada.' : `${changes.length} traducciones guardadas.`)
      setDrafts({})
      setVersion((current) => current + 1)
      void loadSchoolTexts()
    } catch (saveError) {
      setError(calendarErrorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  const chip = (active: boolean) => `min-h-10 rounded-full border px-4 text-sm font-bold ${active ? 'border-ink bg-ink text-cream' : 'border-line bg-white text-ink'}`
  return (
    <section className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 pb-20 lg:mx-0 lg:max-w-5xl">
      <BackLink to="/gestion" label="Volver a Gestión" />
      <div>
        <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Traducciones al catalán</h1>
        <p className="m-0 mt-1 text-sm text-muted">Lo que escribe la escuela. Lo que no tenga traducción se ve en castellano. Si cambias el texto original, tendrás que traducirlo otra vez.</p>
      </div>
      {notice ? <p className="m-0 rounded-soft bg-green-100 p-3 text-sm font-bold text-green-800" role="status">{notice}</p> : null}
      {error ? <p className="m-0 rounded-soft bg-red/10 p-3 text-sm font-bold text-red-dark" role="alert">{error}</p> : null}
      {!texts && !error ? <Loading className="m-0 text-sm text-muted">Cargando traducciones…</Loading> : null}
      {texts ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button className={chip(onlyPending)} type="button" aria-pressed={onlyPending} onClick={() => setOnlyPending(true)}>Por traducir · {pending}</button>
            <button className={chip(!onlyPending)} type="button" aria-pressed={!onlyPending} onClick={() => setOnlyPending(false)}>Todas · {texts.length}</button>
            <input className="min-h-11 min-w-0 flex-1 basis-48 rounded-full border border-line bg-white px-4 text-ink" type="search" aria-label="Buscar traducción" placeholder="Buscar en los dos idiomas" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          {!shown.length ? <p className="m-0 text-sm text-muted">{onlyPending && !term ? 'Todo está traducido.' : 'No hay nada con ese texto.'}</p> : null}
          {sections.map(([section, title]) => {
            const items = shown.filter((item) => item.section === section)
            if (!items.length) return null
            return (
              <PanelCard key={section} className="px-4 pt-4 pb-1">
                <h2 className="m-0 text-xs font-black uppercase tracking-[0.1em] text-red-dark">{title} · {items.length}</h2>
                <ul className="m-0 list-none divide-y divide-line p-0" aria-label={title}>
                  {items.map((item) => {
                    const value = drafts[item.original] ?? item.text ?? ''
                    const changed = changes.some((change) => change.original === item.original)
                    return (
                      <li key={item.original} className="grid gap-2 py-3 lg:grid-cols-2 lg:items-start lg:gap-5">
                        <div className="min-w-0">
                          <small className="block text-xs text-muted">{fieldLabels[item.field]}</small>
                          <span className="block text-sm break-words whitespace-pre-wrap text-ink" translate="no">{item.original}</span>
                        </div>
                        <div className="grid gap-1">
                          <textarea
                            className={`field-sizing-content min-h-11 w-full resize-y rounded-soft border bg-white px-3 py-2 text-base text-ink ${changed ? 'border-gold ring-2 ring-gold/40' : 'border-line'}`}
                            lang={language}
                            rows={item.original.length > 60 ? 3 : 1}
                            maxLength={4000}
                            aria-label={`En catalán: ${item.original}`}
                            placeholder="Sin traducir"
                            value={value}
                            onChange={(event) => { setNotice(null); setDrafts((current) => ({ ...current, [item.original]: event.target.value })) }}
                          />
                          {!value ? <button className="min-h-9 w-fit text-xs font-bold text-red-dark" type="button" aria-label={`Es igual en catalán: ${item.original}`} onClick={() => setDrafts((current) => ({ ...current, [item.original]: item.original }))}>Es igual en catalán</button> : null}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </PanelCard>
            )
          })}
        </>
      ) : null}
      {/* En el móvil, por encima del botón «Atrás». */}
      {changes.length ? (
        <div className="sticky bottom-20 z-10 flex flex-wrap items-center gap-2 rounded-panel lg:bottom-3 border border-line bg-paper p-3 shadow-xl">
          <button className="min-h-11 flex-1 rounded-full bg-red px-5 text-sm font-bold text-white disabled:opacity-50" type="button" disabled={saving} onClick={() => void save()}>{saving ? 'Guardando…' : changes.length === 1 ? 'Guardar 1 cambio' : `Guardar ${changes.length} cambios`}</button>
          <button className="min-h-11 rounded-full px-4 text-sm font-bold text-muted" type="button" disabled={saving} onClick={() => setDrafts({})}>Descartar</button>
        </div>
      ) : null}
    </section>
  )
}
