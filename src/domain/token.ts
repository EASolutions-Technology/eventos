const ALFABETO = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/** 32 caracteres base62 sem viés: descarta bytes >= 248 (248 = 62 * 4). */
export function novoToken(): string {
  let saida = ''
  while (saida.length < 32) {
    const bytes = crypto.getRandomValues(new Uint8Array(48))
    for (const b of bytes) {
      if (b < 248 && saida.length < 32) saida += ALFABETO[b % 62]
    }
  }
  return saida
}
