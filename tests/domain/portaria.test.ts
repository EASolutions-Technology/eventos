import { describe, expect, it } from 'vitest'
import { buscarPortaria, montarPortaria } from '../../src/domain/portaria'

const fam = (token: string, codigo: string, nome: string, ingressoId: string, ativa = true) => ({ token, codigo, nome, ingressoId, ativa })
const pes = (token: string, codigo: string, nome: string, o: Record<string, unknown> = {}) =>
  ({ token, codigo, nome, tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'planilha', ...o }) as any

describe('montarPortaria', () => {
  const lista = montarPortaria(
    [fam('t1', 'F001', 'Silva', 'i1'), fam('t2', 'F002', 'Érico', 'i2'), fam('t0', 'F001', 'Silva velho', 'i1', false), fam('t3', 'F003', 'Sem ingresso', 'i3')],
    [pes('t1', 'C1', 'Ana'), pes('t1', 'C2', 'Bia'), pes('t1', 'C3', 'Caio', { presenca: 'nao' }), pes('t1', 'C4', 'Pendente', { situacao: 'pendente' }), pes('t0', 'C1', 'Ana')],
    { i1: { token: 't1', nomeFamilia: 'Silva', mesa: 'Mesa 3', entraram: 1 }, i2: { token: 't2', nomeFamilia: 'Érico', entraram: 0 } },
  )
  it('só famílias ativas, em ordem alfabética', () => {
    expect(lista.map((i) => i.nome)).toEqual(['Érico', 'Sem ingresso', 'Silva'])
  })
  it('calcula confirmados, restam e estado; antiga inativa não conta', () => {
    const s = lista.find((i) => i.nome === 'Silva')!
    expect(s.confirmados).toBe(2)
    expect(s.avaliacao).toEqual({ estado: 'liberado', restam: 1 })
    expect(s.mesa).toBe('Mesa 3')
    expect(s.nomesConfirmados).toEqual(['Ana', 'Bia'])
    expect(lista.find((i) => i.nome === 'Érico')!.avaliacao.estado).toBe('ninguem')
  })
  it('família sem ingresso gravado é marcada', () => {
    expect(lista.find((i) => i.nome === 'Sem ingresso')!.semIngresso).toBe(true)
    expect(lista.find((i) => i.nome === 'Silva')!.semIngresso).toBe(false)
  })
})

describe('buscarPortaria', () => {
  const lista = montarPortaria([fam('t1', 'F001', 'Silva', 'i1')], [pes('t1', 'C1', 'Érico Teste')], { i1: { token: 't1', nomeFamilia: 'Silva', entraram: 0 } })
  it('busca por nome da pessoa ou da família, sem acento', () => {
    expect(buscarPortaria(lista, 'erico')).toHaveLength(1)
    expect(buscarPortaria(lista, 'SILVA')).toHaveLength(1)
    expect(buscarPortaria(lista, 'zzz')).toHaveLength(0)
    expect(buscarPortaria(lista, ' ')).toHaveLength(1)
  })
})
