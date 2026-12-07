import { describe, expect, it } from 'vitest'
import { modoDe, NUMERACAO_MAX, validarNumeracao } from '../../src/domain/presentes'

describe('modoDe', () => {
  it('sem modo gravado (eventos antigos, incluindo o casamento) vale reserva', () => {
    expect(modoDe(undefined)).toBe('reserva')
    expect(modoDe('')).toBe('reserva')
    expect(modoDe('qualquer-coisa')).toBe('reserva')
  })
  it('só "sugestoes" liga o modo de sugestões', () => {
    expect(modoDe('sugestoes')).toBe('sugestoes')
    expect(modoDe('reserva')).toBe('reserva')
  })
})

describe('validarNumeracao', () => {
  it('aceita vazio e textos até o limite', () => {
    expect(validarNumeracao({ roupa: '', calcado: '', brinquedos: '' })).toEqual([])
    expect(validarNumeracao({ roupa: '4 anos', calcado: '20', brinquedos: '3 a 5 anos' })).toEqual([])
    expect(validarNumeracao({ roupa: 'x'.repeat(NUMERACAO_MAX), calcado: '', brinquedos: '' })).toEqual([])
  })
  it('recusa mais de 60 caracteres em cada campo, dizendo qual', () => {
    const erros = validarNumeracao({ roupa: '', calcado: 'x'.repeat(NUMERACAO_MAX + 1), brinquedos: 'y'.repeat(NUMERACAO_MAX + 1) })
    expect(erros).toHaveLength(2)
    expect(erros[0]).toMatch(/calçado/)
    expect(erros[1]).toMatch(/brinquedos/)
  })
  it('espaços em volta não contam para o limite', () => {
    expect(validarNumeracao({ roupa: `  ${'x'.repeat(NUMERACAO_MAX)}  `, calcado: '', brinquedos: '' })).toEqual([])
  })
})
