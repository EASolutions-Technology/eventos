import { describe, expect, it } from 'vitest'
import { novoToken } from '../../src/domain/token'

describe('novoToken', () => {
  it('tem 32 caracteres base62', () => {
    expect(novoToken()).toMatch(/^[0-9A-Za-z]{32}$/)
  })
  it('não repete em 2000 sorteios', () => {
    const s = new Set(Array.from({ length: 2000 }, novoToken))
    expect(s.size).toBe(2000)
  })
  it('usa todos os 62 símbolos ao longo de muitos sorteios', () => {
    const vistos = new Set(Array.from({ length: 400 }, novoToken).join(''))
    expect(vistos.size).toBe(62)
  })
})
