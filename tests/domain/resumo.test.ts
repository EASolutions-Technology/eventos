import { describe, expect, it } from 'vitest'
import { resumir } from '../../src/domain/resumo'
import { montarLista } from '../../src/domain/lista'

const p = (codigo: string, o: Record<string, unknown> = {}) =>
  ({ codigo, nome: codigo, tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha', ...o }) as any

describe('resumir', () => {
  it('pendentes, recusadas e removidas não entram em nenhum total além de pendentes', () => {
    const r = resumir([
      p('1', { situacao: 'pendente', presenca: 'confirmado' }),
      p('2', { situacao: 'recusada', presenca: 'confirmado' }),
      p('3', { removida: true, presenca: 'confirmado' }),
    ])
    expect(r).toEqual({ confirmados: 0, naoVao: 0, semResposta: 0, adultos: 0, criancas: 0, pendentes: 1, criancasSemIdade: 0 })
  })
  it('aprovada confirmada passa a contar', () => {
    const pendente = p('1', { situacao: 'pendente', presenca: 'confirmado' })
    expect(resumir([pendente]).confirmados).toBe(0)
    expect(resumir([{ ...pendente, situacao: 'aprovada' }]).confirmados).toBe(1)
  })
  it('conta confirmados, não vão e sem resposta; adultos + crianças = confirmados', () => {
    const r = resumir([
      p('1', { presenca: 'confirmado' }),
      p('2', { presenca: 'confirmado', tipo: 'crianca', idade: 5 }),
      p('3', { presenca: 'confirmado', tipo: 'crianca' }),
      p('4', { presenca: 'nao', tipo: 'crianca', idade: 3 }),
      p('5'),
    ])
    expect(r).toMatchObject({ confirmados: 3, adultos: 1, criancas: 2, naoVao: 1, semResposta: 1, criancasSemIdade: 1 })
    expect(r.adultos + r.criancas).toBe(r.confirmados)
  })
  it('totais por família e geral não dobram depois de trocar o link', () => {
    const lista = montarLista(
      [
        { token: 'velho', codigo: 'F001', nome: 'Silva', ativa: false },
        { token: 'novo', codigo: 'F001', nome: 'Silva', ativa: true },
      ],
      [
        { ...p('C1', { presenca: 'confirmado' }), token: 'velho' },
        { ...p('C1', { presenca: 'confirmado' }), token: 'novo' },
      ],
      {},
    )
    expect(resumir(lista.flatMap((i) => i.pessoas)).confirmados).toBe(1)
  })
})

describe('montarLista: recusadas', () => {
  it('guarda as recusadas à parte para o noivo poder reaprovar', () => {
    const [i] = montarLista(
      [{ token: 't', codigo: 'F001', nome: 'Silva', ativa: true }],
      [{ ...p('C1'), token: 't' }, { ...p('C2', { situacao: 'recusada' }), token: 't' }, { ...p('C3', { situacao: 'recusada', removida: true }), token: 't' }],
      {},
    )
    expect(i.pessoas.map((x) => x.codigo)).toEqual(['C1'])
    expect(i.recusadas.map((x) => x.codigo)).toEqual(['C2'])
  })
})
