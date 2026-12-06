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
export const tokenValido = (t: string): boolean => /^[0-9A-Za-z]{32}$/.test(t)
