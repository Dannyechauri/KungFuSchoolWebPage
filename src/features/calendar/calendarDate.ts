import { currentLocale } from '../../i18n/i18n'
const madridTimeZone = 'Europe/Madrid'

export function dateFromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(Date.UTC(year!, month! - 1, day!))
}

export function dateKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

export function madridNowParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: madridTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
    dateTime: `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}:${values.second}`,
  }
}

export function startOfWeek(date: Date) {
  const result = new Date(date)
  const offset = (result.getUTCDay() + 6) % 7
  result.setUTCDate(result.getUTCDate() - offset)
  return result
}

export function startOfMonth(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
}

export function addDays(date: Date, amount: number) {
  const result = new Date(date)
  result.setUTCDate(result.getUTCDate() + amount)
  return result
}

export function addMonths(date: Date, amount: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1))
}

export function addDaysToKey(key: string, amount: number) {
  return dateKey(addDays(dateFromKey(key), amount))
}

export function weekDateKeys(weekStart: Date) {
  return Array.from({ length: 7 }, (_, index) => dateKey(addDays(weekStart, index)))
}

export function monthDateKeys(month: Date) {
  const first = startOfMonth(month)
  const firstCell = addDays(first, -((first.getUTCDay() + 6) % 7))
  return Array.from({ length: 42 }, (_, index) => dateKey(addDays(firstCell, index)))
}

export function formatCalendarDate(key: string, options: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat(currentLocale(), { timeZone: 'UTC', ...options }).format(dateFromKey(key))
}

export function formatTime(value: string) {
  return value.slice(11, 16)
}

export function minutesOfDateTime(value: string) {
  return Number(value.slice(11, 13)) * 60 + Number(value.slice(14, 16))
}

export function eventOverlapsDay(event: { fecha_hora: string; fecha_hora_fin: string }, day: string) {
  const dayStart = `${day}T00:00:00`
  const dayEnd = `${addDaysToKey(day, 1)}T00:00:00`
  return event.fecha_hora < dayEnd && event.fecha_hora_fin > dayStart
}
// Año Nuevo chino (inicio del año del zodiaco) de 2024 a 2035. Fuera de la tabla se aproxima al 4 de febrero.
const chineseNewYear: Record<number, string> = {
  2024: '2024-02-10', 2025: '2025-01-29', 2026: '2026-02-17', 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13',
  2030: '2030-02-03', 2031: '2031-01-23', 2032: '2032-02-11', 2033: '2033-01-31', 2034: '2034-02-19', 2035: '2035-02-08',
}
const zodiacAnimals = ['Rata', 'Buey', 'Tigre', 'Conejo', 'Dragón', 'Serpiente', 'Caballo', 'Cabra', 'Mono', 'Gallo', 'Perro', 'Cerdo']

/** Animal del año chino para una fecha AAAA-MM-DD (el año chino cambia en su Año Nuevo, no el 1 de enero). */
export function chineseZodiac(key: string) {
  const year = Number(key.slice(0, 4))
  const start = chineseNewYear[year] ?? `${year}-02-04`
  const chineseYear = key >= start ? year : year - 1
  return zodiacAnimals[(((chineseYear - 2020) % 12) + 12) % 12]!
}
