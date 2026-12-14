# Instituto de Wu-shu de Barcelona

Aplicación interna para maestros, instructores y administradores. Construiremos sus pantallas paso a paso.

El front incluye inicio de sesión, resumen de la escuela y una agenda de clases. El entorno local prepara una base PostgreSQL de demostración y arranca el backend Node junto con el front.

## Stack

- React 19 y TypeScript: componentes y tipos.
- Vite 8: servidor de desarrollo y compilación.
- React Router 7: navegación del navegador, preparada con `BrowserRouter`.
- Tailwind CSS 4: estilos mediante clases, integrado con el plugin oficial de Vite.
- Oxlint: revisión estática del código, incluido en la plantilla oficial de Vite utilizada.

React Router se mantiene en la versión 7 elegida para esta base. Actualizar Node no implica actualizar las librerías del front.

## Entorno común para macOS y Windows

Las versiones de referencia son **Node.js 24.21.0 LTS** y **npm 11.19.0** tanto para el front como para el backend. Se registran en `.node-version` y `packageManager` de cada repositorio. `engines` admite Node desde 24.21.0 hasta antes de 25, y npm desde 11.19.0 hasta antes de 12.

`engines` declara las versiones compatibles y `.npmrc` hace que una instalación con versiones incompatibles se detenga con `EBADENGINE`. `.node-version` y `packageManager` documentan el entorno; no instalan ni seleccionan por sí solos Node o npm.

En macOS con Homebrew, instalar `node@24` y seleccionar su carpeta `bin` en el `PATH` de la terminal. En Windows, instalar Node desde su [web oficial](https://nodejs.org/en/download), seleccionando la versión de referencia y la arquitectura del equipo. No se necesitan WSL ni Git Bash para ejecutar el front.

Después de instalar o cambiar Node, abrir una nueva terminal y verificar:

```text
node --version
npm --version
```

Si la terminal aún muestra la versión anterior, revisar `type -a node npm` en macOS o `where.exe node` y `where.exe npm` en Windows. También puede ser necesario cerrar y volver a abrir el editor para que sus terminales hereden el nuevo entorno.

## Arranque del entorno de desarrollo

Instalar las dependencias una vez en cada submódulo. Abrir una terminal en `KungFuSchoolWebPage` y ejecutar:

Los comandos son los mismos en macOS y Windows:

```text
npm ci
```

Repetir `npm ci` desde `KungFuBackendService/backend-service`. Después, desde `KungFuSchoolWebPage`, ejecutar `npm run dev`.

`npm ci` instala las versiones del `package-lock.json` sin actualizarlo. Ejecutarlo en la primera instalación y cuando cambie ese archivo; no hace falta reinstalar en cada arranque. Para añadir o actualizar una dependencia de forma deliberada se usa `npm install` y se revisan los cambios del lockfile.

Cada ordenador debe instalar sus propias dependencias. No copiar `node_modules/` entre macOS y Windows: algunas herramientas contienen binarios distintos para cada plataforma.

`npm run dev` prepara el entorno completo: comprueba que los puertos 8000 y 8080 estén libres, crea si hace falta la base PostgreSQL local `kungfu_school_dev`, arranca el backend Node, aplica las migraciones y carga datos de demostración completos solo la primera vez. Después arranca el front en http://127.0.0.1:8000/.

### Despliegue en Railway

El front se publica desde `main` como un servicio propio. Railway compila con `npm run build` en el paso de build; el servicio arranca con `npm run preview -- --host 0.0.0.0 --port $PORT` (sin volver a compilar) y usa `/` como comprobación de salud, así que la versión anterior sigue atendiendo hasta que la nueva responde.

El navegador habla siempre con el propio dominio del front: `vite preview` reenvía `/api` al backend por la red privada de Railway. Configura en el servicio del front:

- `API_PROXY_TARGET` con la dirección interna del backend, por ejemplo `http://<servicio-backend>.railway.internal:8080`.
- No definas `VITE_API_URL` en producción. La sesión usa una cookie `SameSite=Lax`; si el navegador llamara directamente a otro dominio (`*.up.railway.app` cuenta como sitios distintos), la cookie no se enviaría y el login no se mantendría.

El dominio público del servicio se acepta automáticamente (`RAILWAY_PUBLIC_DOMAIN`). Para servirlo con otro dominio, añádelo a `PREVIEW_ALLOWED_HOSTS`, separados por comas.

`VITE_API_URL` solo sirve para pruebas locales en las que el front y el backend compartan sitio. Es pública y se incorpora al bundle del navegador; no pongas credenciales ahí. Si se deja vacía, el front usa rutas relativas y el proxy local de Vite envía `/api` a `127.0.0.1:8080`.

Por defecto, la web (8000) y el backend (8080) solo aceptan conexiones desde el propio ordenador. El emulador de Android llega igualmente al backend con `http://10.0.2.2:8080`.

Para probar desde el móvil por la wifi, arranca con `npm run dev -- --lan`: el lanzador muestra la dirección que hay que abrir (`http://IP-del-ordenador:8000`; la app Android usaría `:8080`). Mientras está activo, cualquiera conectado a esa wifi puede abrir la web y el backend, con los datos de demostración. Úsalo solo en redes de confianza y ciérralo con Ctrl+C al terminar.

La base queda en el ordenador entre arranques, también los cambios que se hagan durante las pruebas. El lanzador únicamente acepta una base local y se niega a adoptar una base con ese nombre si no fue creada por él. No borra ni reinicializa datos.

Para borrar únicamente esta base local marcada por el proyecto y crearla de nuevo con los datos iniciales, detener primero el entorno con Ctrl+C y ejecutar el comando npm run dev:reset.

Este comando no puede eliminar una base con el mismo nombre que no haya sido creada por el lanzador.

Los datos iniciales incluyen un administrador, 50 alumnos, 10 instructores, 3 salas, 8 estilos, 70 formas, grados con sus formas requeridas, clases habituales con duración (incluidas clases simultáneas en salas distintas), cursos especiales de fin de semana y una actividad cancelada. La cuenta de demostración es `admin@wushu.test` con contraseña `WushuDemo2026!`; es exclusiva para esta base local y ficticia. Los 10 instructores son alumnos con `es_instructor`; alumnos e instructores entran con su correo y su nombre en minúsculas, sin acentos ni espacios (por ejemplo `chen.wei@wushu.test` / `chenwei`).

Hace falta instalar una vez PostgreSQL local además de Node. En macOS el usuario por defecto de PostgreSQL es el mismo usuario del sistema; en Windows es normalmente `postgres`. Si ese usuario tiene contraseña, copiar `.env.example` como `.env.dev.local` y completar `DEV_DB_USER` y `DEV_DB_PASSWORD`. Este archivo está ignorado por Git.

Para revisar únicamente la maquetación, sin arrancar PostgreSQL ni el backend:

```text
npm run dev:front
```

Este modo no permite iniciar sesión ni consultar o guardar datos. Para usar la aplicación de administración se necesita `npm run dev`.

El puerto es fijo: si está ocupado, el lanzador lo indicará en lugar de elegir otro.

Si PowerShell bloquea `npm.ps1`, usar el lanzador de Windows, sin cambiar las políticas de ejecución:

```powershell
npm.cmd ci
npm.cmd run dev
```

Ante `EBADENGINE`, comprobar las versiones indicadas por el error e instalar el entorno acordado. No omitir la comprobación con `--force`. Si el puerto 8000 está ocupado, cerrar el servidor anterior del proyecto o revisar qué aplicación lo utiliza.

## Criterios de compatibilidad

- Los scripts de npm deben funcionar en ambos sistemas. Evitar comandos exclusivos de Bash o PowerShell; si hace falta automatización adicional, escribirla en Node y comprobarla en ambos sistemas.
- `.gitattributes` normaliza los archivos de texto a LF y reserva CRLF para posibles lanzadores `.bat` o `.cmd`. No hace falta cambiar la configuración global de Git.
- Usar exactamente las mismas mayúsculas y minúsculas en los nombres de archivo y sus imports.
- Las credenciales de PostgreSQL usadas por el lanzador local se guardan en `.env.dev.local`. El lanzador entrega las variables al backend Node; no se guardan en el front ni en variables `VITE_*`. `VITE_API_URL` es la excepción: solo debe contener el origen público del backend.

## Primeros archivos

El recorrido de arranque es `index.html` → `src/main.tsx` → `src/App.tsx`.

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Documento HTML con el contenedor `root` y la entrada de JavaScript. |
| `src/main.tsx` | Monta React en `root` y envuelve la aplicación con `StrictMode` y `BrowserRouter`. |
| `src/App.tsx` | Componente raíz y rutas del front. |
| `src/index.css` | Importa Tailwind. Las clases se usan en `className` de los componentes. |
| `vite.config.ts` | Activa React y Tailwind y configura el servidor local. |
| `tsconfig*.json` | Configura TypeScript para la aplicación y las herramientas. |
| `.oxlintrc.json` | Configura el análisis estático y las reglas de React. |
| `package.json` | Declara dependencias y comandos. |
| `package-lock.json` | Fija las versiones instaladas para reproducir la instalación con `npm ci`. |
| `.node-version` y `.npmrc` | Documentan Node y activan la comprobación de versiones durante la instalación. |
| `.gitattributes` | Mantiene finales de línea consistentes entre sistemas. |

En Gestión → Grados y formas, cada forma del grado puede ser obligatoria, optativa u opcional. Las optativas y opcionales no se exigen para el examen ni se marcan automáticamente como sabidas al ascender. Las opcionales anteriores conservan su tipo; el backend debe aplicar la migración V49 antes de usar esta versión de la web.

## Comprobaciones

```bash
npm test
npm run lint
npm run build
```

`build` comprueba los tipos y genera `dist/`. Para revisar esa compilación localmente:

```bash
npm run preview
```

Las pruebas del backend están en su propio repositorio. Desde `KungFuBackendService/backend-service`, ejecutar `npm run typecheck`, `npm run lint` y `npm test`.

Las pruebas de interfaz de la prealfa cubren los permisos de navegación, la gestión de agenda del instructor (sin cursos ni salas, reservados al administrador) y el acceso de las cuentas `USER` al calendario en solo lectura. Alumnos e instructores tienen además «Mi ficha» (`/mi-ficha`), con sus datos, su grado, las formas que saben y las formas obligatorias y opcionales de su grado, donde marcan las que están aprendiendo y su porcentaje de avance (llegar al 100 % no la registra como sabida: eso lo hace la administración). En el detalle de cada actividad pueden apuntarse o quitarse (solo ese día o toda la serie en las clases habituales); los instructores eligen si participan como alumno o como instructor y ven la lista de participantes. El administrador fija en el formulario de sesiones y horarios el límite de plazas y si los alumnos ven el número de asistentes. Al seleccionar una actividad en el calendario, el administrador y los instructores pueden editarla ahí mismo («Editar sesión»), y en las clases habituales también todo su horario («Editar horario habitual»); el límite de plazas y la visibilidad de asistentes solo los cambia el administrador.

Las sesiones canceladas pueden editarse sin activarlas y restaurarse desde su detalle si la sala y el instructor están disponibles. El administrador puede eliminarlas definitivamente, incluidos sus asistentes, inscripciones y avisos, sin cancelar su serie; no se volverá a generar esa fecha.

En el calendario, un clic en una actividad expande o contrae su tarjeta y muestra u oculta la descripción de la sesión y del curso. Un clic fuera de la tarjeta también la contrae. Un doble clic abre la ventana de detalle, también si la tarjeta ya está expandida; el cierre con un solo clic espera brevemente para distinguir ambas acciones. Con teclado, Espacio alterna la descripción, Escape la contrae y Enter abre el detalle.

En celulares y tabletas, la navegación se recoge en el botón «Menú» para dejar el contenido al principio de la pantalla; se cierra al elegir una sección o pulsar Escape. Desde 1024 px se mantiene la barra lateral. Por debajo de 768 px, la semana se muestra como una agenda vertical ordenada por día y hora, con botones «Abrir actividad» para acceder al detalle sin doble toque. El mes muestra los días y el número de actividades; al tocar un día se abre su agenda. Los permisos, filtros y opciones de creación son los mismos que en escritorio.

«Añadir instructor» crea una ficha de alumno con la opción de instructor marcada. Si no se indica correo se genera uno ficticio `nombre@wushu.com`, añadiendo un número si ya existe. Los instructores anteriores sin alumno reciben una ficha y una contraseña aleatoria: un administrador debe establecerles una contraseña antes de que puedan iniciar sesión.

El entorno se ha comprobado localmente en macOS. La instalación y ejecución en Windows siguen pendientes de validación real.

### Primera prueba manual en Windows

Cuando terminemos la primera página, la probaremos en el PC de sobremesa Windows: instalación con `npm ci`, arranque con `npm run dev`, carga y recarga en el navegador, y las interacciones que tenga esa página. Que la compilación automática pase no sustituye esta prueba de uso.

`npm run dev` es la herramienta de desarrollo; `npm run preview` es también lo que sirve la web en Railway (ver «Despliegue en Railway»).

`node_modules/`, `dist/` y la configuración local `.env.local` están ignorados por Git. `npm run dev` entrega al backend las credenciales mediante variables privadas. Nunca deben añadirse secretos a variables `VITE_*`, porque son accesibles desde el navegador.
