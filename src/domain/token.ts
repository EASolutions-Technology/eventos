const ALFABETO = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/** `n` caracteres base62 sem viés: descarta bytes >= 248 (248 = 62 * 4). */
export function aleatorioBase62(n: number): string {
  let saida = ''
  while (saida.length < n) {
    const bytes = crypto.getRandomValues(new Uint8Array(48))
    for (const b of bytes) {
      if (b < 248 && saida.length < n) saida += ALFABETO[b % 62]
    }
  }
  return saida
}

export const novoToken = (): string => aleatorioBase62(32)
/** Código de uma pessoa pedida pelo convidado: nunca colide com os C0001 da planilha. */
export const novoCodigoPessoa = (): string => 'P' + aleatorioBase62(20)
/** Evento do casamento original: seus links não têm prefixo (já foram enviados, então continuam valendo). */
export const EVENTO_PADRAO = 'casamento'
/** Id de evento: minúsculas, números e hífen, de 3 a 40 caracteres. Vai dentro de caminhos do Firestore. */
export const ID_EVENTO = /^[a-z0-9][a-z0-9-]{2,39}$/
/** Token de família: 32 caracteres, com prefixo "evento." para eventos que não são o casamento original. */
export const TOKEN_RE = /^(?:[a-z0-9][a-z0-9-]{2,39}\.)?[0-9A-Za-z]{32}$/

export const tokenValido = (t: string): boolean => TOKEN_RE.test(t)

/** Token de uma família nova do evento (o casamento original continua sem prefixo). */
export const novoTokenDoEvento = (evento: string): string => (evento === EVENTO_PADRAO ? novoToken() : `${evento}.${novoToken()}`)

/** Evento a que pertence um token. Sem prefixo, é o casamento original. */
export function eventoDoToken(token: string): string {
  const i = token.indexOf('.')
  return i < 0 ? EVENTO_PADRAO : token.slice(0, i)
}
