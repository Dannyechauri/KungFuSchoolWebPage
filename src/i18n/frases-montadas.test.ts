import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { setActiveLanguage, t } from './i18n'

// Frases que la app monta juntando trozos (un recuento, un día, el nombre de un curso). Que cada trozo esté
// traducido no asegura que la frase entera lo esté: aquí va un ejemplo real de cada una. Si añades una
// frase de este tipo, añade también su ejemplo.
const samples = [
  '3 traducciones guardadas.',
  'Guardar 3 cambios',
  '4 por traducir',
  'Mostrar contraseña',
  'Ocultar contraseña actual',
  'Quitar filtro de sala',
  '2 actividades pendientes de confirmar o rechazar',
  '1 actividad pendiente de confirmar o rechazar',
  '3 avisos de calendario pendientes',
  '1 aviso de calendario pendiente',
  '2 peticiones de optativas pendientes',
  '1 aviso de ascenso pendiente',
  'Oro: 3',
  'Das clase hoy',
  'Das clase dijous 24',
  'Das el curso especial mañana',
  'Tu curso especial · dissabte 26',
  'Tu próxima clase · hoy',
  'Curso especial · dissabte 26',
  'Curso especial · Chen Wei',
  'Próxima clase · hoy',
  '· 3 apuntados',
  '· 1 apuntado',
  '· 3 apuntados de 12',
  '· Completa',
  '· das clase',
  '¿Cancelar «Formas y técnica» en Sala Tatami? La actividad quedará visible como cancelada.',
  '✓ Apuntado · 4 asistentes · Completo',
  '4/12 asistentes',
  'Crear actividad el 24 de desembre',
  'Crear actividad el 24 de desembre a las 18:30',
  '24 de desembre, 3 actividades',
  '24 de desembre, 1 actividad',
  '3 alumnos apuntados · sin límite',
  '1 alumno apuntado · sin límite',
  '4 de 12 plazas ocupadas',
  'Te has apuntado a 3 fechas de la serie.',
  'Te has apuntado a 3 fechas de la serie. Sin plaza: 7 gen., 14 gen.',
  'Te has apuntado como alumno.',
  '· todos los dilluns',
  'Se repite cada dilluns',
  'Ver Taiji, 09:30–11:00',
  'dilluns, 14 de desembre: 4 clases',
  'dissabte, 26 de desembre: 1 clase',
  'diumenge, 27 de desembre: sin clases',
  'dimarts, 29 de desembre: 3 clases, vas a alguna',
  '¿Marc Soler ya sabe Lian Bu Quan?',
  'Lian Bu Quan ya está en el currículum de Marc Soler.',
  '¿Quitar Lian Bu Quan de las opcionales de Marc Soler?',
  'Lian Bu Quan ya no es opcional de Marc Soler.',
  'Añadir 2 formas',
  '2 formas añadidas a Cinturón Verde.',
  '1 forma añadida a Cinturón Verde.',
  '2 formas añadidas a su currículum.',
  '1 forma añadida para aprender.',
  '12 activos · 2 antiguos · datos, grado y formas',
  '12 activos · datos, grado y formas',
  '5 activos · estilos que enseñan',
  '5 habituales · 3 especiales',
  '4 estilos · 70 formas',
  'Shaolin del Norte · su estilo',
  'Sin estilo · su estilo',
  'Marta, Pau y 3 más',
  '¿Te apuntas a Taiji, dijous 24 a las 18:30?',
  '¿Te apuntas a Taiji, todos los dilluns a las 18:30?',
  '¿Seguro que no vas a Taiji el dijous 24?',
  '¿Dejas Taiji de todos los dilluns desde el dilluns 28?',
  '¿Desactivar a Marta Serra como instructor? Tiene 6 clases futuras y 2 horarios habituales: quedarán sin instructor hasta que asignes a otro (lo verás en Gestión).',
  '¿Aceptar Lanza como optativa de Marc Soler en Cinturón Verde? Quedará como sabida en su currículum.',
  'Te faltan 2 optativas por indicar',
  'Listo para examen · Cinturón naranja',
  '¡Listo para el examen de Cinturón Azul!',
  'Aprendida el 24 des. 2026',
  'Alumno desde setembre del 2024',
  'Elegir optativa de Cinturón Amarillo',
  'Pedida el 14/12/2026',
  'Marc Soler está de baja.',
  '¡Ascenso registrado! Marc Soler ya es Cinturón naranja.',
  'Ha aprobado: subir a Cinturón Azul',
  'Lanza aceptada para Marc Soler.',
  'Petición de Marc Soler rechazada: el hueco queda libre.',
  '¿Cancelar «Formas y técnica»? La actividad quedará visible como cancelada.',
  'Mostrar a los alumnos cuántos asisten',
  'Mostrar asistentes',
]
const castilian = /(?:^|[^\p{L}])(?:los|las|con|por|hoy|mañana|clases?|alumnos?|más|sus?|sin|hasta|desde|formas|horarios?|fechas?|quedará|también)(?=$|[^\p{L}])/iu

describe('frases montadas, en catalán', () => {
  beforeAll(() => setActiveLanguage('ca'))
  afterAll(() => setActiveLanguage('es'))

  it.each(samples)('%s', (sample) => {
    const translated = t(sample)
    expect(translated).not.toBe(sample)
    // Los nombres de la escuela se quedan como están.
    expect(translated.replace('Formas y técnica', '')).not.toMatch(castilian)
  })
})
