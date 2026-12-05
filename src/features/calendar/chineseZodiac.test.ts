import { describe, expect, it } from 'vitest'
import { chineseZodiac } from './calendarDate'

describe('chineseZodiac', () => {
  it('cambia de animal en el Año Nuevo chino, no el 1 de enero', () => {
    expect(chineseZodiac('2026-01-15')).toBe('Serpiente')
    expect(chineseZodiac('2026-02-16')).toBe('Serpiente')
    expect(chineseZodiac('2026-02-17')).toBe('Caballo')
    expect(chineseZodiac('2026-12-07')).toBe('Caballo')
    expect(chineseZodiac('2027-02-05')).toBe('Caballo')
    expect(chineseZodiac('2027-02-06')).toBe('Cabra')
  })
})
