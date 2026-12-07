/**
 * Tipo do evento. Casamento é o evento original do portal; documento sem tipo
 * (dados antigos) também é tratado como casamento, para não mudar a tela dele.
 */
export const ehCasamento = (tipo?: string): boolean => !tipo || tipo === 'casamento'

const ROTULOS: Record<string, string> = {
  casamento: 'Casamento',
  aniversario: 'Aniversário',
  outro: 'Evento',
}

export const rotuloDoTipo = (tipo?: string): string => ROTULOS[tipo ?? ''] ?? 'Evento'

/** Marca curta do cabeçalho do convite: "A & T" no casamento; iniciais do título nos outros eventos. */
export function marcaDoEvento(config: { tipo?: string; titulo?: string } | null): string {
  if (config && ehCasamento(config.tipo)) return 'A & T'
  const palavras = (config?.titulo ?? '').trim().split(/\s+/).filter(Boolean)
  if (palavras.length === 0) return 'Convite'
  return palavras
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
}
