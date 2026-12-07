// Versão de demonstração (npm run dev -- --mode demo): modo e numeração ficam só em memória.
import type { ModoPresentes } from '../domain/presentes'

/** Configuração de presentes do evento atual: modo ('reserva' ou 'sugestoes') e numeração da aniversariante. */
export interface CamposPresentesEvento {
  modo: ModoPresentes
  numeracaoRoupa: string
  numeracaoCalcado: string
  numeracaoBrinquedos: string
}

let campos: CamposPresentesEvento = { modo: 'reserva', numeracaoRoupa: '', numeracaoCalcado: '', numeracaoBrinquedos: '' }

export async function lerPresentesEvento(): Promise<CamposPresentesEvento> {
  return { ...campos }
}

export async function salvarPresentesEvento(c: CamposPresentesEvento): Promise<void> {
  campos = {
    modo: c.modo,
    numeracaoRoupa: c.numeracaoRoupa.trim(),
    numeracaoCalcado: c.numeracaoCalcado.trim(),
    numeracaoBrinquedos: c.numeracaoBrinquedos.trim(),
  }
}
