import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { StudentFilePage } from './StudentFilePage'
import { StudentsPage } from './StudentsPage'

const wide = () => window.innerWidth >= 1024

/**
 * Alumnos (instructor) y Gestión › Alumnos (admin). En el ordenador, la lista a la izquierda y la
 * ficha del alumno elegido a la derecha, sin cambiar de pantalla (ticket B2). En el móvil, como
 * siempre: la lista o la ficha.
 */
export function StudentsWorkspace({ management = false }: { management?: boolean }) {
  const { studentId } = useParams()
  const [desktop, setDesktop] = useState(wide)
  const fileColumn = useRef<HTMLDivElement>(null)
  // Al elegir otro alumno, su ficha empieza arriba.
  useEffect(() => { fileColumn.current?.scrollTo?.({ top: 0 }) }, [studentId])
  useEffect(() => {
    const update = () => setDesktop(wide())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  if (!desktop) return studentId ? <StudentFilePage management={management} /> : <StudentsPage management={management} />
  // Cada columna con su propio scroll (la lista y la ficha), dentro del alto de la pantalla:
  // así se puede bajar por la ficha sin tener que llegar al final de la lista.
  return (
    <div className="grid h-[calc(100dvh-4.5rem)] gap-6 lg:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(20rem,26rem)_minmax(0,1fr)]">
      <div className="min-h-0 overflow-y-auto overscroll-contain pr-1">
        <StudentsPage management={management} selectedId={studentId} split />
      </div>
      <div ref={fileColumn} className="min-h-0 min-w-0 overflow-y-auto overscroll-contain pr-1">
        {studentId ? <div className="max-w-5xl"><StudentFilePage key={studentId} management={management} embedded /></div> : (
          <p className="m-0 mt-16 rounded-panel border border-dashed border-line p-8 text-center text-sm text-muted">Elige un alumno de la lista para ver su ficha.</p>
        )}
      </div>
    </div>
  )
}
