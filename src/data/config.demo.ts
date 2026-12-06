// Demonstração: configurações do evento em memória.
import type { CamposEvento } from './config'

let atual: Partial<CamposEvento> & { igrejaData?: string } = {
  mensagem: 'Vai ser um dia para estar junto de quem a gente gosta.',
  fotoDataUrl: null,
  pixChave: '',
  pixNome: '',
  dataLimite: null,
  igrejaData: '2028-10-28T11:00:00-03:00',
}
const espera = () => new Promise((r) => setTimeout(r, 250))

export const lerEvento = async () => {
  await espera()
  return atual
}
export const salvarEvento = async (c: CamposEvento): Promise<void> => {
  await espera()
  atual = { ...atual, ...c }
}
