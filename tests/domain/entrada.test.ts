import { describe, expect, it } from 'vitest'
import { avaliar, codigoQR, confirmadosDe, lerQR } from '../../src/domain/entrada'

const p = (o: Record<string, unknown> = {}) =>
  ({ codigo: 'C', nome: 'x', tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'planilha', ...o }) as any

describe('avaliar', () => {
  it('(4,0) liberado, restam 4', () => expect(avaliar(4, 0)).toEqual({ estado: 'liberado', restam: 4 }))
  it('(4,4) usado', () => expect(avaliar(4, 4)).toEqual({ estado: 'usado', restam: 0 }))
  it('(0,0) ninguém', () => expect(avaliar(0, 0)).toEqual({ estado: 'ninguem', restam: 0 }))
  it('(2,3) usado, restam 0 (nunca negativo)', () => expect(avaliar(2, 3)).toEqual({ estado: 'usado', restam: 0 }))
  it('(0,2): entraram e depois a resposta mudou: usado', () => expect(avaliar(0, 2)).toEqual({ estado: 'usado', restam: 0 }))
  it('(4,1) liberado, restam 3', () => expect(avaliar(4, 1)).toEqual({ estado: 'liberado', restam: 3 }))
})

describe('confirmadosDe', () => {
  it('só aprovadas e confirmadas, não removidas', () => {
    expect(
      confirmadosDe([
        p(),
        p({ presenca: 'nao' }),
        p({ presenca: 'aguardando' }),
        p({ situacao: 'pendente' }),
        p({ situacao: 'recusada' }),
        p({ removida: true }),
      ]),
    ).toBe(1)
  })
})

describe('QR', () => {
  const ID = 'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cF0hJ'
  it('codigoQR leva o prefixo AT1:', () => expect(codigoQR(ID)).toBe(`AT1:${ID}`))
  it('lerQR devolve o id, ignorando espaços nas pontas', () => {
    expect(lerQR(`  AT1:${ID}\n`)).toBe(ID)
  })
  it('sem prefixo, prefixo errado ou tamanho errado: não reconhecido', () => {
    for (const t of [ID, `AT2:${ID}`, `AT1:${ID.slice(1)}`, `AT1:${ID}x`, '', 'AT1:', `at1:${ID}`, `https://x.com/#/c/${ID}`]) {
      expect(lerQR(t)).toBeNull()
    }
  })
})
