import { reduzirFoto } from '../../domain/foto'

/** Desenha a foto num canvas e devolve a dataURL JPEG, reduzida para caber no documento. */
export async function lerFoto(file: File): Promise<string> {
  let img: ImageBitmap
  try {
    img = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Formato não suportado. Use JPG ou PNG.')
  }
  return reduzirFoto(img.width, async (largura, qualidade) => {
    const c = document.createElement('canvas')
    c.width = largura
    c.height = Math.round((img.height * largura) / img.width)
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', qualidade)
  })
}
