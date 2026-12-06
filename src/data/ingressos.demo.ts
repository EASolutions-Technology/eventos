// Demonstração da portaria: dados em memória. QR de teste: AT1:DEMOINGRESSODEMOINGRESSODEMOING0
import { INGRESSO_DEMO, inscreverDemo, pessoasDemo, TOKEN_DEMO } from './convidado.demo'
import { avaliar, confirmadosDe } from '../domain/entrada'
import { montarPortaria, type ItemPortaria } from '../domain/portaria'

let entraram = 0
const espera = () => new Promise((r) => setTimeout(r, 250))

export function ouvirPortaria(cb: (itens: ItemPortaria[], aoVivo: boolean) => void): () => void {
  const emitir = () =>
    cb(
      montarPortaria(
        [{ token: TOKEN_DEMO, codigo: 'F001', nome: 'Família Exemplo', ingressoId: INGRESSO_DEMO, ativa: true }],
        pessoasDemo().map((p) => ({ ...p, token: TOKEN_DEMO })),
        { [INGRESSO_DEMO]: { token: TOKEN_DEMO, nomeFamilia: 'Família Exemplo', mesa: 'Mesa 4', entraram } },
      ),
      true,
    )
  const parar = inscreverDemo(emitir)
  window.addEventListener('demo-ingresso', emitir)
  setTimeout(emitir, 150)
  return () => { parar(); window.removeEventListener('demo-ingresso', emitir) }
}

export async function registrarEntrada(_id: string, quantos: number) {
  await espera()
  const { restam } = avaliar(confirmadosDe(pessoasDemo()), entraram)
  if (!Number.isInteger(quantos) || quantos < 1 || quantos > restam) return { ok: false, restam }
  entraram += quantos
  window.dispatchEvent(new Event('demo-ingresso'))
  return { ok: true, restam: restam - quantos }
}
export async function corrigirEntrada(_id: string, valor: number): Promise<void> {
  entraram = valor
  window.dispatchEvent(new Event('demo-ingresso'))
}
