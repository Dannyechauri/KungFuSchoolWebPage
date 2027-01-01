# Traducción al catalán

La app está escrita en castellano. El catalán sale del diccionario [`ca.ts`](./ca.ts).

## Cómo revisarlo
- **`catalan`:** cada línea es `"texto en castellano": "traducció"`. Si una traducción no te convence, cambia solo el texto de la derecha.
- **`catalanPatterns`:** frases con datos. `{0}`, `{1}`… son los datos (un nombre, un número, una fecha) y tienen que seguir apareciendo en la traducción, aunque sea en otro orden.
- **Si falta una frase**, la app la muestra en castellano. Para añadirla, copia el texto exacto en castellano y pon su traducción.
- **Cinturones, estilos, formas y cursos** no van en este diccionario: el admin escribe su nombre en catalán al lado del castellano (en Gestión › Cursos o en Modo avanzado). Si está vacío, se ve el castellano. No se traducen salas, personas ni descripciones.

## Cómo funciona
- Por defecto, la app usa el idioma del móvil: si está en catalán, sale en catalán.
- En **Ajustes › Idioma**, o abajo en la pantalla de entrada, se puede elegir.
- Las fechas y horas salen con el formato del idioma.

## Si añades textos a la app
- Pon su traducción en `ca.ts`. Los mensajes de error del servidor también se traducen aquí.
- Si la frase se monta juntando trozos, añade un ejemplo en `frases-montadas.test.ts`.
- `{0:hora}` y `{0:num}` son huecos que solo admiten una hora o un número. Úsalos en frases cortas, para que no encajen por error con un texto de la escuela.
