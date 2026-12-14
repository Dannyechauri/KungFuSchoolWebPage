import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { Markdown, MarkdownField, markdownToPlain } from './Markdown'

afterEach(cleanup)

describe('Markdown', () => {
  it('pinta negrita, cursiva, listas, títulos y enlaces seguros', () => {
    const { container } = render(<Markdown text={'# Qué traer\n\nTrae **agua** y *toalla*.\nNos vemos.\n\n- Kimono\n- Zapatillas\n\n1. Calentar\n2. Formas\n\nMás info: [web](https://example.com) o https://example.org/a.'} />)
    expect(screen.getByText('Qué traer').tagName).toBe('P')
    expect(screen.getByText('agua').tagName).toBe('STRONG')
    expect(screen.getByText('toalla').tagName).toBe('EM')
    expect(container.querySelectorAll('ul li')).toHaveLength(2)
    expect(container.querySelectorAll('ol li')).toHaveLength(2)
    expect(container.querySelector('br')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'web' }).getAttribute('href')).toBe('https://example.com')
    expect(screen.getByRole('link', { name: 'https://example.org/a' }).getAttribute('target')).toBe('_blank')
  })

  it('no ejecuta HTML ni enlaces que no sean web', () => {
    const { container } = render(<Markdown text={'<img src=x onerror=alert(1)> [x](javascript:alert(1))'} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>')
  })

  it('resumen sin marcas y vista previa al editar', async () => {
    expect(markdownToPlain('**Hola** *mundo*\n- [web](https://a.b)')).toBe('Hola mundo web')
    render(<form><MarkdownField name="descripcion" label="Descripción" defaultValue="**fuerte**" maxLength={255} /></form>)
    await userEvent.click(screen.getByRole('button', { name: 'Vista previa' }))
    expect(screen.getByText('fuerte').tagName).toBe('STRONG')
    expect((document.querySelector('textarea[name="descripcion"]') as HTMLTextAreaElement).value).toBe('**fuerte**')
  })
})
