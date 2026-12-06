import * as real from './convidado.firebase'
import * as demo from './convidado.demo'

export type { EstadoFamilia } from './convidado.firebase'

// `vite --mode demo` usa dados em memória, sem Firebase (veja .env.demo).
const m = import.meta.env.VITE_DEMO === '1' ? demo : real
export const ouvirConvidado = m.ouvirConvidado
export const ouvirConfigPublica = m.ouvirConfigPublica as typeof real.ouvirConfigPublica
export const responder = m.responder
export const corrigirNome = m.corrigirNome
export const pedirPessoa = m.pedirPessoa
export const corrigirIdade = m.corrigirIdade
