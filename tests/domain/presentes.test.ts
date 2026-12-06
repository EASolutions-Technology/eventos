import { describe, expect, it } from 'vitest'
import { linkSeguro, validarPresente, vagasLivres } from '../../src/domain/presentes'

describe('vagasLivres', () => {
  it('item tem uma vaga só', () => {
    expect(vagasLivres({ tipo: 'item', quantidade: 1 }, [])).toEqual([0])
    expect(vagasLivres({ tipo: 'item', quantidade: 1 }, [0])).toEqual([])
    expect(vagasLivres({ tipo: 'item', quantidade: 5 }, [])).toEqual([0]) // item ignora quantidade
  })
  it('cota: tira as ocupadas', () => {
    expect(vagasLivres({ tipo: 'cota', quantidade: 4 }, [1, 3])).toEqual([0, 2])
  })
  it('vagas fora da quantidade atual não contam', () => {
    expect(vagasLivres({ tipo: 'cota', quantidade: 2 }, [5])).toEqual([0, 1])
  })
})

describe('linkSeguro', () => {
  it('só aceita https://', () => {
    expect(linkSeguro('https://loja.com/x?a=1')).toBe('https://loja.com/x?a=1')
    for (const l of ['http://loja.com', 'javascript:alert(1)', 'data:text/html,x', 'ftp://x', '//loja.com', '', undefined, 'https://', 'https://a b']) {
      expect(linkSeguro(l as string | undefined)).toBeUndefined()
    }
  })
})

describe('validarPresente', () => {
  const ok = { titulo: 'Panelas', tipo: 'item' as const, quantidade: 1 }
  it('aceita um item simples', () => expect(validarPresente(ok)).toEqual([]))
  it('título vazio, quantidade 0 ou 101, item com 2', () => {
    expect(validarPresente({ ...ok, titulo: '  ' })).not.toEqual([])
    expect(validarPresente({ ...ok, tipo: 'cota', quantidade: 0 })).not.toEqual([])
    expect(validarPresente({ ...ok, tipo: 'cota', quantidade: 101 })).not.toEqual([])
    expect(validarPresente({ ...ok, quantidade: 2 })).not.toEqual([])
  })
  it('cota com valor zero ou link inseguro', () => {
    expect(validarPresente({ ...ok, tipo: 'cota', quantidade: 3, valorCota: 0 })).not.toEqual([])
    expect(validarPresente({ ...ok, link: 'http://x.com' })).not.toEqual([])
  })
})
