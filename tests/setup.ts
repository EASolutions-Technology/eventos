import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// Com a suíte inteira rodando em paralelo, telas carregadas sob demanda (lazy) passam de 1s.
configure({ asyncUtilTimeout: 4000 })
