import { describe, expect, it } from 'vitest'
import { chavePixPublica, validarEvento } from '../../src/domain/evento'
import { reduzirFoto } from '../../src/domain/foto'

const ok = { mensagem: 'Oi', pixChave: '', pixNome: '', dataLimite: null as Date | null, igrejaData: '2028-10-28T11:00:00-03:00' }

describe('validarEvento', () => {
  it('aceita dados simples', () => {
    expect(validarEvento(ok).erros).toEqual([])
  })
  it('mensagem com mais de 1000 caracteres', () => {
    expect(validarEvento({ ...ok, mensagem: 'a'.repeat(1001) }).erros).not.toEqual([])
  })
  it('Pix com chave exige nome; chave com mais de 77 caracteres é recusada', () => {
    expect(validarEvento({ ...ok, pixChave: 'abc' }).erros).not.toEqual([])
    expect(validarEvento({ ...ok, pixChave: 'abc', pixNome: 'Fulano' }).erros).toEqual([])
    expect(validarEvento({ ...ok, pixChave: 'a'.repeat(78), pixNome: 'F' }).erros).not.toEqual([])
  })
  it('data limite depois da igreja é erro; no passado é só aviso', () => {
    expect(validarEvento({ ...ok, dataLimite: new Date('2029-01-01T00:00:00-03:00') }).erros).not.toEqual([])
    const r = validarEvento({ ...ok, dataLimite: new Date('2020-01-01T00:00:00-03:00') })
    expect(r.erros).toEqual([])
    expect(r.avisos).not.toEqual([])
  })
})

describe('chavePixPublica', () => {
  it('chave aleatória (UUID) não gera aviso; CPF, telefone e e-mail geram', () => {
    expect(chavePixPublica('123e4567-e89b-12d3-a456-426614174000')).toBe(false)
    expect(chavePixPublica('123.456.789-09')).toBe(true)
    expect(chavePixPublica('+5514999990000')).toBe(true)
    expect(chavePixPublica('a@b.com')).toBe(true)
    expect(chavePixPublica('')).toBe(false)
  })
})

describe('reduzirFoto', () => {
  it('reduz até caber em 300 KB', async () => {
    const tamanhos: number[] = []
    const desenhar = async (largura: number, qualidade: number) => {
      tamanhos.push(largura)
      return 'x'.repeat(Math.round(largura * qualidade * 400))
    }
    const r = await reduzirFoto(1600, desenhar)
    expect(r.length).toBeLessThanOrEqual(300 * 1024)
    expect(tamanhos[0]).toBeLessThanOrEqual(1200)
    expect(new Set(tamanhos).size).toBeGreaterThan(0)
  })
  it('desiste com erro se nada couber', async () => {
    await expect(reduzirFoto(1600, async () => 'x'.repeat(400 * 1024))).rejects.toThrow()
  })
})
