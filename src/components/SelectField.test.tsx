import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { SelectField } from './SelectField'

afterEach(cleanup)

function Filter() {
  const [value, setValue] = useState('')
  return (
    <SelectField aria-label="Sala" value={value} onChange={(event) => setValue(event.target.value)} onClear={() => setValue('')}>
      <option value="">Todas las salas</option>
      <option value="1">Sala principal</option>
    </SelectField>
  )
}

describe('SelectField', () => {
  it('con un filtro elegido sale la ✕, que lo quita; sin filtro no sale', async () => {
    render(<Filter />)
    expect(screen.queryByRole('button', { name: 'Quitar filtro de sala' })).toBeNull()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sala' }), '1')
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtro de sala' }))
    expect((screen.getByRole('combobox', { name: 'Sala' }) as HTMLSelectElement).value).toBe('')
    expect(screen.queryByRole('button', { name: 'Quitar filtro de sala' })).toBeNull()
  })
})
