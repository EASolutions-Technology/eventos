import type { Presente } from './tipos'

export const QUANTIDADE_MAX = 100
export const VALOR_MAX = 1_000_000

/** Números das vagas livres (0 até quantidade-1). Item sempre tem 1 vaga. */
export function vagasLivres(presente: Pick<Presente, 'tipo' | 'quantidade'>, ocupadas: number[]): number[] {
  const total = presente.tipo === 'item' ? 1 : presente.quantidade
  const usadas = new Set(ocupadas)
  return Array.from({ length: total }, (_, n) => n).filter((n) => !usadas.has(n))
}

/** Só aceita links https://. Devolve undefined para qualquer outra coisa (javascript:, http:, vazio). */
export function linkSeguro(link: string | undefined): string | undefined {
  if (!link) return undefined
  const t = link.trim()
  if (t.length > 500 || !/^https:\/\/\S+$/.test(t)) return undefined
  try {
    return new URL(t).protocol === 'https:' ? t : undefined
  } catch {
    return undefined
  }
}

const dominioDe = (host: string, dominio: string) => host === dominio || host.endsWith(`.${dominio}`)

/** Foto do anúncio: https e do Mercado Livre (mlstatic.com), como as regras do banco exigem. */
export function imagemSegura(imagem: string | undefined): string | undefined {
  if (!imagem) return undefined
  const t = imagem.trim()
  if (t.length > 500 || !/^https:\/\/[^\s"<>]+$/.test(t)) return undefined
  try {
    const u = new URL(t)
    return u.protocol === 'https:' && dominioDe(u.hostname, 'mlstatic.com') ? t : undefined
  } catch {
    return undefined
  }
}

const LOJAS_MERCADO_LIVRE = ['mercadolivre.com.br', 'mercadolibre.com', 'mercadolibre.com.ar', 'meli.la']

/** Rótulo do botão da loja. Compara o host por igualdade ou sufixo, nunca por "contém". */
export function rotuloLoja(link: string | undefined): string {
  try {
    const host = new URL(link ?? '').hostname.toLowerCase()
    return LOJAS_MERCADO_LIVRE.some((d) => dominioDe(host, d)) || /(^|\.)mercadolibre\.com(\.[a-z]{2})?$/.test(host)
      ? 'Ver no Mercado Livre'
      : 'Ver na loja'
  } catch {
    return 'Ver na loja'
  }
}

/** Endereço da loja para mostrar ao lado do botão ("mercadolivre.com.br"); undefined se o link não é seguro. */
export function lojaDe(link: string | undefined): string | undefined {
  const seguro = linkSeguro(link)
  return seguro ? new URL(seguro).hostname.toLowerCase().replace(/^www\./, '') : undefined
}

/** Lê um valor digitado em reais: "1.234,56", "R$ 150", "99.90". Vazio dá undefined; inválido dá NaN. */
export function lerValor(texto: string): number | undefined {
  const t = texto.replace(/R\$/gi, '').replace(/\s/g, '')
  if (t === '') return undefined
  let normal: string
  if (t.includes(',')) normal = t.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) normal = t.replace(/\./g, '') // "1.234" é milhar
  else normal = t
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return NaN // até 2 casas decimais
  return Number(normal)
}

export interface DadosPresente {
  titulo: string
  tipo: 'item' | 'cota'
  quantidade: number
  /** Preço de referência do produto inteiro, em reais. */
  valor?: number
  /** Preço de uma cota (só para cota). */
  valorCota?: number
  link?: string
  /** Endereço da foto (https, mlstatic.com). */
  imagem?: string
}

export function validarPresente(d: DadosPresente, opcoes: { novo?: boolean } = {}): string[] {
  const erros: string[] = []
  if (!d.titulo.trim() || d.titulo.trim().length > 120) erros.push('Informe o nome do presente (até 120 caracteres).')
  if (!Number.isInteger(d.quantidade) || d.quantidade < 1 || d.quantidade > QUANTIDADE_MAX) erros.push(`A quantidade deve ser de 1 a ${QUANTIDADE_MAX}.`)
  if (d.tipo === 'item' && d.quantidade !== 1) erros.push('Um item tem quantidade 1. Para várias unidades, use cotas.')
  if (d.valor !== undefined && !(d.valor > 0 && d.valor <= VALOR_MAX)) erros.push(`O valor deve ser maior que zero e até R$ ${VALOR_MAX.toLocaleString('pt-BR')}.`)
  if (d.tipo === 'cota' && d.valorCota !== undefined && !(d.valorCota > 0 && d.valorCota <= VALOR_MAX)) erros.push('O valor da cota deve ser maior que zero.')
  if (d.link && !linkSeguro(d.link)) erros.push('O link da loja deve começar com https://')
  if (d.imagem && !imagemSegura(d.imagem)) erros.push('O endereço da imagem deve ser https:// e do Mercado Livre (mlstatic.com).')
  if (opcoes.novo) {
    if (!d.imagem) erros.push('Informe o endereço da imagem do anúncio (botão direito na foto > Copiar endereço da imagem).')
    if (!d.link) erros.push('Informe o link do anúncio para o convidado comprar.')
    if (d.valor === undefined) erros.push('Informe o valor de referência em reais.')
  }
  return erros
}

export const MODOS_PRESENTES = ['reserva', 'sugestoes'] as const
export type ModoPresentes = (typeof MODOS_PRESENTES)[number]

/** Sem modo gravado vale 'reserva' (eventos antigos, incluindo o casamento). */
export const modoDe = (modo: string | undefined): ModoPresentes => (modo === 'sugestoes' ? 'sugestoes' : 'reserva')

export const NUMERACAO_MAX = 60

/** Numeração da aniversariante (roupa, calçado, brinquedos): texto livre, até 60 caracteres cada. */
export function validarNumeracao(c: { roupa: string; calcado: string; brinquedos: string }): string[] {
  const erros: string[] = []
  const nomes: [string, string][] = [['roupa', c.roupa], ['calçado', c.calcado], ['brinquedos', c.brinquedos]]
  for (const [nome, valor] of nomes) {
    if (valor.trim().length > NUMERACAO_MAX) erros.push(`A numeração de ${nome} pode ter no máximo ${NUMERACAO_MAX} caracteres.`)
  }
  return erros
}
