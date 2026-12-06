// Demonstração do painel: dados em memória, ligados ao convidado de demonstração.
import { inscreverDemo, mudarPessoaDemo, pessoasDemo, TOKEN_DEMO } from './convidado.demo'
import { montarLista, type ItemLista } from '../domain/lista'
import { novoToken } from '../domain/token'
import type { Presenca } from '../domain/tipos'

export function ouvirFamilias(cb: (itens: ItemLista[]) => void): () => void {
  const emitir = () => {
    const pessoas = [
      ...pessoasDemo().map((p) => ({ ...p, token: TOKEN_DEMO })),
      {
        token: 'OUTRAOUTRAOUTRAOUTRAOUTRAOUTRAOU',
        codigo: 'C0005',
        nome: 'Edu Solitário',
        tipo: 'adulto' as const,
        presenca: 'confirmado' as const,
        situacao: 'aprovada' as const,
        removida: false,
        origem: 'planilha' as const,
      },
    ]
    cb(
      montarLista(
        [
          { token: TOKEN_DEMO, codigo: 'F001', nome: 'Família Exemplo', ativa: true },
          { token: 'OUTRAOUTRAOUTRAOUTRAOUTRAOUTRAOU', codigo: 'F002', nome: 'Edu Solitário', ativa: true },
        ],
        pessoas,
        {
          F001: { token: TOKEN_DEMO, telefone: '(14) 99999-0000', convidadoDe: 'Alisson', mesa: 'Mesa 1' },
          F002: { token: 'OUTRAOUTRAOUTRAOUTRAOUTRAOUTRAOU', convidadoDe: 'Thais', mesa: 'Mesa 2' },
        },
      ),
    )
  }
  const parar = inscreverDemo(emitir)
  setTimeout(emitir, 150)
  return parar
}

export const alterarPresenca = async (_t: string, codigo: string, presenca: Presenca) => mudarPessoaDemo(codigo, { presenca })
export const decidir = async (_t: string, codigo: string, situacao: 'aprovada' | 'recusada') => mudarPessoaDemo(codigo, { situacao })
export const trocarLink = async (): Promise<string> => novoToken()
export { responder, corrigirNome, pedirPessoa } from './convidado'
