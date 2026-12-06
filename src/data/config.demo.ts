// Demonstração: configurações do evento em memória.
import type { CamposEvento, CamposPix } from './config'

let atual: Partial<CamposEvento> & { igrejaData?: string } = {
  mensagem: 'Vai ser um dia para estar junto de quem a gente gosta.',
  fotoDataUrl: null,
  dataLimite: null,
  igrejaData: '2028-10-28T11:00:00-03:00',
}
let pix: CamposPix = { pixChave: '', pixNome: '' }
const espera = () => new Promise((r) => setTimeout(r, 250))

export const lerEvento = async () => {
  await espera()
  return atual
}
export const salvarEvento = async (c: CamposEvento): Promise<void> => {
  await espera()
  atual = { ...atual, ...c }
}
export const lerPix = async () => {
  await espera()
  return pix
}
export const salvarPix = async (c: CamposPix): Promise<void> => {
  await espera()
  pix = c.pixChave.trim() ? { pixChave: c.pixChave.trim(), pixNome: c.pixNome.trim() } : { pixChave: '', pixNome: '' }
}
