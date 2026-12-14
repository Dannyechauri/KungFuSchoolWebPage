import { PanelCard } from '../components/PanelCard'
import { BaguaIcon, BreathIcon, HeartIcon, SwordIcon, TeacherIcon, TreeIcon } from '../components/WushuIcons'

const oldSite = 'https://institutodewushu.com/index.php'

// Portada mínima (ticket C3): las secciones llevan, de momento, a la web de la escuela.
// El contenido propio llegará con el ticket H.
const sections = [
  { icon: <BaguaIcon />, title: 'Estilos de la escuela', detail: 'Externos, internos y complementarios', href: `${oldSite}/estilos/` },
  { icon: <TeacherIcon />, title: 'Grandes maestros', detail: 'Los maestros que dieron forma al wushu', href: `${oldSite}/wushu/grandes-maestros/` },
  { icon: <TreeIcon />, title: 'Árbol genealógico', detail: 'De quién viene lo que aprendemos', href: `${oldSite}/wushu/arbol-genealogico/` },
  { icon: <SwordIcon />, title: 'Armas del wushu', detail: 'Espada, sable, lanza, bastón…', href: `${oldSite}/material-deportivo/` },
  { icon: <HeartIcon />, title: 'Valores de la escuela', detail: 'Respeto, disciplina y constancia', href: `${oldSite}/valores-de-la-escuela/` },
  { icon: <BreathIcon />, title: 'Qi Gong', detail: 'Respiración, energía y salud', href: `${oldSite}/clases-qi-gong/` },
]

export function EncyclopediaPage() {
  return (
    <section className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 lg:mx-0">
      <div>
        <h1 className="m-0 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Enciclopedia</h1>
        <p className="m-0 mt-1 text-sm text-muted">Lo esencial del wushu y de la escuela. De momento, cada apartado abre la web del Instituto.</p>
      </div>
      <PanelCard className="px-4 py-1">
        <ul className="m-0 list-none divide-y divide-line p-0" aria-label="Apartados de la enciclopedia">
          {sections.map((section) => (
            <li key={section.href}>
              <a className="flex min-h-16 items-center gap-3 py-2.5 text-ink no-underline" href={section.href} target="_blank" rel="noreferrer">
                <span className="grid size-10 shrink-0 place-items-center rounded-soft bg-canvas text-red [&>svg]:size-6" aria-hidden="true">{section.icon}</span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-base">{section.title}</strong>
                  <small className="block truncate text-sm text-muted">{section.detail}</small>
                </span>
                <span className="text-xl leading-none text-muted" aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      </PanelCard>
    </section>
  )
}
