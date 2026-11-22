import { configure } from '@testing-library/react'

// findBy*/waitFor esperan hasta 5 s en lugar de 1 s antes de dar la prueba por fallida.
configure({ asyncUtilTimeout: 5_000 })
