import { describe, expect, it } from 'vitest'
import { normalizarNome } from '../../src/domain/nome'
import { novoCodigoPessoa, novoToken, tokenValido } from '../../src/domain/token'

describe('normalizarNome', () => {
  it('apara e colapsa espaços', () => {
    expect(normalizarNome('  Carlos   Renato ')).toBe('Carlos Renato')
  })
  it('vazio ou só espaços é recusado', () => {
    expect(normalizarNome('')).toBeNull()
    expect(normalizarNome('   \t ')).toBeNull()
  })
  it('80 caracteres passa, 81 é recusado (sem cortar)', () => {
    expect(normalizarNome('a'.repeat(80))).toHaveLength(80)
    expect(normalizarNome('a'.repeat(81))).toBeNull()
  })
})

describe('códigos', () => {
  it('tokenValido aceita 32 caracteres base62 e recusa o resto', () => {
    expect(tokenValido(novoToken())).toBe(true)
    expect(tokenValido('curto')).toBe(false)
    expect(tokenValido('a'.repeat(31) + '-')).toBe(false)
  })
  it('novoCodigoPessoa começa com P e tem 20 caracteres aleatórios', () => {
    expect(novoCodigoPessoa()).toMatch(/^P[0-9A-Za-z]{20}$/)
    expect(novoCodigoPessoa()).not.toBe(novoCodigoPessoa())
  })
})
