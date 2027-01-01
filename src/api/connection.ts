// Cuándo fue la última vez que el servidor contestó y la última que no hubo manera de llegar a él (sin
// cobertura, wifi caído, servidor parado). Lo apunta apiRequest; lo miran las pantallas de carga.
let lastAnswer = 0
let lastFailure = 0

export function noteAnswer() { lastAnswer = performance.now() }
export function noteFailure() { lastFailure = performance.now() }

/** Si desde ese momento ha fallado la conexión y no ha vuelto a contestar nadie. */
export const connectionLostSince = (start: number) => lastFailure >= start && lastFailure > lastAnswer
