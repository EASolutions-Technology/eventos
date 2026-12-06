import { describe, expect, it } from 'vitest'
import { filtrarLista, montarLista } from '../../src/domain/lista'

const fam = (token: string, codigo: string, nome: string, ativa = true) => ({ token, codigo, nome, ativa })
const pes = (token: string, codigo: string, nome: string, o: Record<string, unknown> = {}) => ({
  token, codigo, nome, tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha', ...o,
}) as any

describe('montarLista', () => {
  const familias = [fam('t1', 'F001', 'Édu Teste'), fam('t2', 'F002', 'Fábio Teste'), fam('t3', 'F003', 'Edu Antigo', false), fam('t4', 'F004', 'Edu')]
  const pessoas = [
    pes('t1', 'C1', 'Ana', { presenca: 'confirmado' }),
    pes('t1', 'C2', 'Bia', { presenca: 'nao' }),
    pes('t1', 'C3', 'Caio', { removida: true }),
    pes('t1', 'C4', 'Duda', { situacao: 'pendente' }),
    pes('t1', 'C5', 'Eli', { situacao: 'recusada' }),
    pes('t3', 'C1', 'Ana', { presenca: 'confirmado' }),
  ]
  const privado = { F001: { token: 't1', telefone: '11900000000' }, F002: { token: 'velho' } }
  const lista = montarLista(familias, pessoas, privado)

  it('ordem alfabética em português e ignora famílias inativas', () => {
    expect(lista.map((i) => i.nome)).toEqual(['Edu', 'Édu Teste', 'Fábio Teste'])
  })
  it('resumo: removidas e recusadas ficam de fora; pendentes contam à parte', () => {
    const f1 = lista.find((i) => i.codigo === 'F001')!
    expect(f1.pessoas.map((p) => p.codigo)).toEqual(['C1', 'C2', 'C4'])
    expect(f1.resumo).toEqual({ confirmado: 1, nao: 1, aguardando: 0, pendentes: 1 })
    expect(f1.telefone).toBe('11900000000')
  })
  it('depois de trocar o link não conta em dobro', () => {
    const total = lista.reduce((n, i) => n + i.pessoas.length, 0)
    expect(total).toBe(3)
  })
  it('avisa quando privado aponta para outro token', () => {
    expect(lista.find((i) => i.codigo === 'F002')!.privadoDesatualizado).toBe(true)
    expect(lista.find((i) => i.codigo === 'F001')!.privadoDesatualizado).toBe(false)
  })
})

describe('filtrarLista', () => {
  const lista = montarLista([fam('t1', 'F001', 'Família Silva')], [pes('t1', 'C0001', 'Érico Teste')], {})
  it('acha pelo nome de uma pessoa, sem acento, e pelo código', () => {
    expect(filtrarLista(lista, 'erico')).toHaveLength(1)
    expect(filtrarLista(lista, 'ÉRICO')).toHaveLength(1)
    expect(filtrarLista(lista, 'silva')).toHaveLength(1)
    expect(filtrarLista(lista, 'c0001')).toHaveLength(1)
    expect(filtrarLista(lista, 'zzz')).toHaveLength(0)
  })
})
