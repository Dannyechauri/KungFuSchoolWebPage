import { Fragment, useState, type ReactNode } from 'react'
import { useSchoolText } from '../i18n/schoolTexts'

// Markdown básico y seguro para las descripciones (clases y cursos): **negrita**, *cursiva*,
// listas con «-» o «1.», títulos con «#», enlaces [texto](https://…) y direcciones sueltas.
// Se pinta con elementos de React (nunca HTML a pelo), así que no se puede colar código.

const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\s\n][^*\n]*\*|_[^_\s\n][^_\n]*_|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<]+[^\s<.,;:!?)])/gu

function inline(text: string, keyBase: string): ReactNode[] {
  return text.split(INLINE).filter((part) => part !== '').map((part, index) => {
    const key = `${keyBase}-${index}`
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={key}>{part.slice(2, -2)}</strong>
    if ((part.startsWith('*') && part.endsWith('*') && part.length > 2) || (part.startsWith('_') && part.endsWith('_') && part.length > 2)) return <em key={key}>{part.slice(1, -1)}</em>
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/u.exec(part)
    if (link) return <a key={key} className="font-bold text-red-dark underline" href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>
    if (/^https?:\/\//u.test(part)) return <a key={key} className="font-bold break-all text-red-dark underline" href={part} target="_blank" rel="noreferrer">{part}</a>
    return <Fragment key={key}>{part}</Fragment>
  })
}

function withBreaks(lines: string[], keyBase: string) {
  return lines.flatMap((line, index) => [...(index ? [<br key={`${keyBase}-br${index}`} />] : []), ...inline(line, `${keyBase}-${index}`)])
}

export function Markdown({ text: original, className = '' }: { text: string; className?: string }) {
  // La descripción se traduce entera, antes de repartirla en párrafos y listas.
  const text = useSchoolText(original)
  const blocks = text.replace(/\r\n?/gu, '\n').split(/\n\s*\n/u).map((block) => block.split('\n').filter((line) => line.trim() !== '')).filter((lines) => lines.length)
  return (
    <div className={`grid gap-2 leading-6 text-ink ${className}`}>
      {blocks.map((lines, index) => {
        const key = `b${index}`
        const heading = /^(#{1,3})\s+(.*)$/u.exec(lines[0]!)
        if (heading && lines.length === 1) return <p key={key} className="m-0 mt-1 font-black text-ink">{inline(heading[2]!, key)}</p>
        if (lines.every((line) => /^\s*[-*]\s+/u.test(line))) {
          return <ul key={key} className="m-0 grid list-disc gap-0.5 pl-5">{lines.map((line, item) => <li key={item}>{inline(line.replace(/^\s*[-*]\s+/u, ''), `${key}-${item}`)}</li>)}</ul>
        }
        if (lines.every((line) => /^\s*\d+[.)]\s+/u.test(line))) {
          return <ol key={key} className="m-0 grid list-decimal gap-0.5 pl-5">{lines.map((line, item) => <li key={item}>{inline(line.replace(/^\s*\d+[.)]\s+/u, ''), `${key}-${item}`)}</li>)}</ol>
        }
        return <p key={key} className="m-0">{withBreaks(lines, key)}</p>
      })}
    </div>
  )
}

/** Texto sin las marcas de formato, para resúmenes de una línea. */
export function markdownToPlain(text: string) {
  return text
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gu, '$1')
    .replace(/\*\*([^*]+)\*\*/gu, '$1')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/gu, '$1$2')
    .replace(/_([^_\s][^_]*)_/gu, '$1')
    .replace(/^\s*(#{1,3}|[-*]|\d+[.)])\s+/gmu, '')
    .replace(/\s+/gu, ' ')
    .trim()
}

/** Cuadro de texto para descripciones con ayuda de formato y vista previa. */
export function MarkdownField({ name, label, defaultValue, maxLength, className = '', rows = 4 }: { name: string; label: string; defaultValue?: string; maxLength: number; className?: string; rows?: number }) {
  const [value, setValue] = useState(defaultValue ?? '')
  const [preview, setPreview] = useState(false)
  return (
    <span className="grid gap-1.5">
      {preview ? (
        <span className="block min-h-24 rounded-soft border border-line bg-white p-3 text-sm font-normal">
          {value.trim() ? <Markdown text={value} /> : <span className="text-muted">Nada que ver todavía.</span>}
        </span>
      ) : null}
      <textarea className={`${className} ${preview ? 'hidden' : ''}`} name={name} aria-label={label} value={value} onChange={(event) => setValue(event.currentTarget.value)} maxLength={maxLength} rows={rows} />
      <span className="flex flex-wrap items-center justify-between gap-2 text-xs font-normal text-muted">
        <span>Formato: **negrita**, *cursiva*, listas con «-», enlaces [texto](https://…)</span>
        <button className="font-bold text-red-dark underline" type="button" onClick={() => setPreview((current) => !current)}>{preview ? 'Editar' : 'Vista previa'}</button>
      </span>
    </span>
  )
}
