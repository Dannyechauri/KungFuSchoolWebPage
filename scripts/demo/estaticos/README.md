# Demo · Instituto de Wushu de Barcelona

Demo estática de la app web, **con datos inventados** y sin servidor: https://manday13.github.io/wushu-demo/

- En la entrada, elige un perfil en el desplegable y entra: «Alumna wushu», «Alumno no wushu», «Instructor» o «Admin». El correo y la contraseña ya están puestos; vale cualquiera.
- Para cambiar de perfil, cierra sesión (Ajustes, la rueda de arriba) y elige otro.
- Se puede tocar todo. Al recargar la página, o al cambiar de idioma, vuelve a empezar.
- Las fechas de las clases se mueven solas para que siempre haya clases esta semana.

## Qué probar de la v1.1

1. **Optativas.** Entra como alumna wushu → Mi ficha → «Indicar», elige una forma y pídela. Cierra sesión, entra como admin → Gestión y acéptala. Vuelve a entrar como alumna: su currículum está completo.
2. **Eximir de una forma.** Como admin → Gestión → Alumnos → Iris Soler. Toca la obligatoria que le falta → «Eximir de esta forma» y elige una que ya sabe: queda lista para examen.
3. **Quién ve cada clase.** Compara el calendario de la alumna wushu con el del alumno no wushu.
4. **Clases sin instructor.** Como admin → Gestión → «Clases sin instructor».
5. **Català.** En la entrada o en Ajustes. Lo que escribe la escuela se traduce en Gestión → Traducciones.
6. **Tema oscuro**, en Ajustes. Y las animaciones de carga, una por sección, al moverte por el menú.

## Diferencias con la app real

- Los formularios (pedir cuenta, contraseña olvidada, avisar de un fallo, enviar captura) llevan a páginas de ejemplo.
- Apuntarse a las clases está activado; en la app real se activará con la v1.1.
- Algunos cambios, como crear una clase nueva, se aceptan pero no se guardan.

Generada con `npm run build:demo` desde el repositorio de la web.
