const LIMITE = 300 * 1024

/**
 * Reduz a foto até a dataURL caber em 300 KB. `desenhar(largura, qualidade)` devolve a dataURL
 * (no navegador, via canvas); aqui fica só a lógica de tentativas.
 */
export async function reduzirFoto(
  larguraOriginal: number,
  desenhar: (largura: number, qualidade: number) => Promise<string>,
): Promise<string> {
  let largura = Math.min(larguraOriginal, 1200)
  for (let rodada = 0; rodada < 6; rodada++) {
    for (const qualidade of [0.85, 0.75, 0.65, 0.55, 0.45]) {
      const url = await desenhar(Math.round(largura), qualidade)
      if (url.length <= LIMITE) return url
    }
    largura *= 0.8
  }
  throw new Error('Não foi possível reduzir a foto. Escolha outra imagem.')
}
