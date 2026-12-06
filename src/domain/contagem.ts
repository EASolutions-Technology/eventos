const FUSO = 'America/Sao_Paulo'

export interface Alvo {
  data: string // AAAA-MM-DD
  hora?: string
}

export interface Contagem {
  passou: boolean
  hoje: boolean
  dias: number
}

/** Data de calendário (AAAA-MM-DD) de um instante, no fuso de São Paulo. */
export function dataEmSaoPaulo(instante: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instante)
}

const diaNumero = (aaaammdd: string): number => {
  const [a, m, d] = aaaammdd.split('-').map(Number)
  return Date.UTC(a, m - 1, d) / 86_400_000
}

/** Dias de calendário que faltam até o alvo. A hora não muda a contagem. */
export function faltam(alvo: Alvo, agora: Date): Contagem {
  const dias = diaNumero(alvo.data) - diaNumero(dataEmSaoPaulo(agora))
  return { passou: dias < 0, hoje: dias === 0, dias: Math.max(dias, 0) }
}
