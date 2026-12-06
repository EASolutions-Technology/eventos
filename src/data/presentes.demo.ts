// Demonstração: presentes e reservas em memória. Só dados inventados.
import { FalhaSalvar } from '../domain/erros'
import { normalizarNome } from '../domain/nome'
import { TOKEN_DEMO } from './convidado.demo'
import type { PresenteComVagas, ReservaLida } from './presentes'
import type { DadosPresente } from '../domain/presentes'

let presentes: PresenteComVagas[] = [
  { id: 'p1', titulo: 'Liquidificador', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [], link: 'https://exemplo.com/liquidificador' },
  { id: 'p2', titulo: 'Cota da lua de mel', tipo: 'cota', quantidade: 5, valorCota: 150, ativo: true, ocupadas: [0, 1] },
  { id: 'p3', titulo: 'Jogo de taças', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [0] },
  { id: 'p4', titulo: 'Cafeteira (guardado)', tipo: 'item', quantidade: 1, ativo: false, ocupadas: [] },
]
let reservas: ReservaLida[] = [
  { id: 'p3_0', token: TOKEN_DEMO, presenteId: 'p3', vaga: 0, nomeConvidado: 'Ana Exemplo', pago: false },
]
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())
const inscrever = (emitir: () => void) => {
  ouvintes.add(emitir)
  setTimeout(emitir, 150)
  return () => { ouvintes.delete(emitir) }
}
const espera = () => new Promise((r) => setTimeout(r, 250))

export const ouvirPresentes = (o: { todos: boolean }, cb: (l: PresenteComVagas[]) => void) =>
  inscrever(() => cb(presentes.filter((p) => o.todos || p.ativo)))
export const ouvirReservasDaFamilia = (token: string, cb: (r: ReservaLida[]) => void) =>
  inscrever(() => cb(reservas.filter((r) => r.token === token)))
export const ouvirReservasAdmin = (cb: (r: ReservaLida[]) => void) => inscrever(() => cb(reservas))

export async function reservar(token: string, presenteId: string, nome: string): Promise<'ok' | 'esgotado'> {
  const n = normalizarNome(nome)
  if (n === null) throw new Error('Nome inválido.')
  await espera()
  const p = presentes.find((x) => x.id === presenteId)
  if (!p || !p.ativo) throw new Error('Presente indisponível.')
  const total = p.tipo === 'item' ? 1 : p.quantidade
  const livre = Array.from({ length: total }, (_, i) => i).find((i) => !p.ocupadas.includes(i))
  if (livre === undefined) return 'esgotado'
  if (token !== TOKEN_DEMO) throw new FalhaSalvar('invalido')
  presentes = presentes.map((x) => (x.id === presenteId ? { ...x, ocupadas: [...x.ocupadas, livre] } : x))
  reservas = [...reservas, { id: `${presenteId}_${livre}`, token, presenteId, vaga: livre, nomeConvidado: n, pago: false }]
  avisar()
  return 'ok'
}

export async function salvarPresente(d: DadosPresente, id?: string): Promise<void> {
  await espera()
  if (id) presentes = presentes.map((p) => (p.id === id ? { ...p, ...d } : p))
  else presentes = [...presentes, { ...d, id: `p${Date.now()}`, ativo: true, ocupadas: [] }]
  avisar()
}
export async function definirAtivo(id: string, ativo: boolean): Promise<void> {
  presentes = presentes.map((p) => (p.id === id ? { ...p, ativo } : p))
  avisar()
}
export async function marcarPago(_t: string, reservaId: string, pago: boolean): Promise<void> {
  reservas = reservas.map((r) => (r.id === reservaId ? { ...r, pago } : r))
  avisar()
}
export async function liberar(_t: string, reservaId: string): Promise<void> {
  const r = reservas.find((x) => x.id === reservaId)
  if (!r) return
  reservas = reservas.filter((x) => x.id !== reservaId)
  presentes = presentes.map((p) => (p.id === r.presenteId ? { ...p, ocupadas: p.ocupadas.filter((v) => v !== r.vaga) } : p))
  avisar()
}
export async function liberarVaga(presenteId: string, vaga: number): Promise<void> {
  presentes = presentes.map((p) => (p.id === presenteId ? { ...p, ocupadas: p.ocupadas.filter((v) => v !== vaga) } : p))
  avisar()
}
