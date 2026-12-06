import { describe, expect, it } from 'vitest'
import { formatarIdade, interpretarIdade } from '../../src/domain/idade'

describe('interpretarIdade', () => {
  it('aceita número, "5", "5 anos" e "1 ano"', () => {
    expect(interpretarIdade(5)).toBe(5)
    expect(interpretarIdade('5')).toBe(5)
    expect(interpretarIdade(' 5 anos ')).toBe(5)
    expect(interpretarIdade('1 ano')).toBe(1)
    expect(interpretarIdade('0')).toBe(0)
  })
  it('"N meses" com N menor que 12 vira 0', () => {
    expect(interpretarIdade('6 meses')).toBe(0)
    expect(interpretarIdade('1 mês')).toBe(0)
    expect(interpretarIdade('12 meses')).toBe('invalida')
  })
  it('vazio é "sem idade"', () => {
    expect(interpretarIdade('')).toBeUndefined()
    expect(interpretarIdade(null)).toBeUndefined()
    expect(interpretarIdade('   ')).toBeUndefined()
  })
  it('decimal, texto livre e fora de 0 a 17 são inválidos', () => {
    for (const v of ['2,5', 2.5, 'cinco', '18', 18, -1, '-1']) expect(interpretarIdade(v as never)).toBe('invalida')
  })
})

describe('formatarIdade', () => {
  it('0, 1 e n', () => {
    expect(formatarIdade(0)).toBe('menos de 1 ano')
    expect(formatarIdade(1)).toBe('1 ano')
    expect(formatarIdade(7)).toBe('7 anos')
  })
})
