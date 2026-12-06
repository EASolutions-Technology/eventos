// Versão de demonstração (npm run dev -- --mode demo): tudo em memória, sem Firebase.
// Só dados inventados. Use o link /#/c/DEMODEMODEMODEMODEMODEMODEMODEMO
import { FalhaSalvar } from '../domain/erros'
import { normalizarNome } from '../domain/nome'
import { novoCodigoPessoa } from '../domain/token'
import type { ConfigPublica, Pessoa, Tipo } from '../domain/tipos'
import type { EstadoFamilia } from './convidado.firebase'

export const INGRESSO_DEMO = 'DEMOINGRESSODEMOINGRESSODEMOING0'
export const TOKEN_DEMO = 'DEMODEMODEMODEMODEMODEMODEMODEMO'
const base = { situacao: 'aprovada', removida: false, origem: 'planilha', presenca: 'aguardando' } as const
let pessoas: Pessoa[] = [
  { ...base, codigo: 'C0001', nome: 'Ana Exemplo', tipo: 'adulto' },
  { ...base, codigo: 'C0002', nome: 'Bruno Exemplo', tipo: 'adulto' },
  { ...base, codigo: 'C0003', nome: 'Carla Exemplo', tipo: 'crianca', idade: 6, idadeNaPlanilha: 6 },
  { ...base, codigo: 'C0004', nome: 'Davi Exemplo', tipo: 'crianca' },
]
/** Para o painel de demonstração enxergar as respostas dos convidados. */
export const pessoasDemo = (): Pessoa[] => pessoas
export const inscreverDemo = (f: () => void): (() => void) => {
  ouvintes.add(f)
  return () => ouvintes.delete(f)
}
export const mudarPessoaDemo = (codigo: string, campos: Partial<Pessoa>) => {
  pessoas = pessoas.map((p) => (p.codigo === codigo ? { ...p, ...campos } : p))
  avisar()
}
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())
const espera = () => new Promise((r) => setTimeout(r, 250))

export function ouvirConvidado(token: string, cb: (e: EstadoFamilia) => void): () => void {
  const emitir = () =>
    token === TOKEN_DEMO
      ? cb({ estado: 'ok', nome: 'Família Exemplo', ingressoId: INGRESSO_DEMO, pessoas: pessoas.filter((p) => !p.removida) })
      : cb({ estado: 'invalido' })
  ouvintes.add(emitir)
  setTimeout(emitir, 150)
  return () => ouvintes.delete(emitir)
}

export function ouvirConfigPublica(cb: (c: ConfigPublica | null) => void): () => void {
  setTimeout(
    () =>
      cb({
        dataCivil: '2028-10-21',
        igrejaData: '2028-10-28T11:00:00-03:00',
        festaHora: '12:00',
        roteiro: [],
        mensagem: 'Vai ser um dia para estar junto de quem a gente gosta.',
        dataLimite: null,
      }),
    100,
  )
  return () => {}
}

export async function responder(_t: string, codigo: string, presenca: 'confirmado' | 'nao') {
  await espera()
  pessoas = pessoas.map((p) => (p.codigo === codigo ? { ...p, presenca } : p))
  avisar()
}
export async function corrigirNome(_t: string, pessoa: Pick<Pessoa, 'codigo' | 'nome'>, novo: string) {
  const nome = normalizarNome(novo)
  if (nome === null) throw new FalhaSalvar('sem-internet')
  await espera()
  pessoas = pessoas.map((p) => (p.codigo === pessoa.codigo ? { ...p, nome, nomeAnterior: pessoa.nome } : p))
  avisar()
}
export async function corrigirIdade(_t: string, codigo: string, idade: number) {
  await espera()
  pessoas = pessoas.map((p) => (p.codigo === codigo ? { ...p, idade } : p))
  avisar()
}
export async function pedirPessoa(_t: string, dados: { nome: string; tipo: Tipo; idade?: number }, codigo = novoCodigoPessoa()) {
  await espera()
  pessoas = [
    ...pessoas.filter((p) => p.codigo !== codigo),
    {
      codigo, nome: normalizarNome(dados.nome) ?? dados.nome, tipo: dados.tipo, presenca: 'confirmado',
      situacao: 'pendente', removida: false, origem: 'portal', ...(dados.tipo === 'crianca' ? { idade: dados.idade } : {}),
    },
  ]
  avisar()
  return codigo
}
