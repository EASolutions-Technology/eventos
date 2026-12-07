import { ehCasamento } from './tipoEvento'
import { TOKEN_RE } from './token'

export const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Link da família. O token fica depois do # e não chega aos logs do servidor. */
export function linkFamilia(base: string, token: string): string {
  if (!TOKEN_RE.test(token)) throw new Error('Token de família inválido.')
  const limpa = base.replace(/#.*$/, '').replace(/\/+$/, '')
  return `${limpa}/#/c/${token}`
}

/** Token do convite a partir do link completo ou só do código; null se não houver um token válido. */
export function extrairToken(texto: string): string | null {
  const t = texto.trim()
  if (TOKEN_RE.test(t)) return t
  return /#\/c\/((?:[a-z0-9][a-z0-9-]{2,39}\.)?[0-9A-Za-z]{32})(?![0-9A-Za-z])/.exec(t)?.[1] ?? null
}

/** Telefone brasileiro só com dígitos e DDI 55; null se não for um número válido. */
function normalizarTelefone(telefone: string | undefined): string | null {
  if (!telefone) return null
  let d = telefone.replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  d = d.replace(/^0+/, '')
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2)
  if (d.length !== 10 && d.length !== 11) return null
  const ddd = Number(d.slice(0, 2))
  if (ddd < 11 || ddd % 10 === 0) return null
  if (d.length === 10) {
    if (/[6-9]/.test(d[2])) d = d.slice(0, 2) + '9' + d.slice(2) // celular antigo
    else if (!/[2-5]/.test(d[2])) return null // fixo
  } else if (d[2] !== '9') return null
  return `55${d}`
}

/** Abre o WhatsApp com a mensagem pronta. O texto nunca leva o telefone. */
export function linkWhatsApp(telefone: string | undefined, texto: string): string {
  const numero = normalizarTelefone(telefone)
  return `https://wa.me/${numero ?? ''}?text=${encodeURIComponent(texto)}`
}

/** Sem evento informado, a mensagem é a do casamento original (como antes). Outros eventos citam o próprio título. */
export function montarMensagem(nomeFamilia: string, link: string, evento?: { tipo?: string; titulo?: string }): string {
  const convite =
    !evento || ehCasamento(evento.tipo)
      ? 'o convite do casamento de Alisson e Thais'
      : evento.titulo?.trim()
        ? `o convite de ${evento.titulo.trim()}`
        : 'o convite do evento'
  return `Olá, ${nomeFamilia}! Aqui está ${convite}. Confirme a presença de vocês por este link: ${link}`
}

const colador = new Intl.Collator('pt-BR', { sensitivity: 'base' })

export const ordenarPorNome = <T extends { nome: string }>(itens: T[]): T[] =>
  [...itens].sort((a, b) => colador.compare(a.nome, b.nome))

export function filtrarFamilias<T extends { nome: string }>(itens: T[], busca: string): T[] {
  const q = semAcento(busca.trim())
  return q ? itens.filter((i) => semAcento(i.nome).includes(q)) : itens
}
