import { describe, expect, it, vi } from 'vitest'
import { EVENTO_PADRAO, eventoDoToken, novoTokenDoEvento, tokenValido } from '../../src/domain/token'
import { extrairToken, linkFamilia } from '../../src/domain/links'
import { caminhoOperacao, dadosDaOperacao, definirEventoAtual, eventoAtual } from '../../src/data/escopo'

const LEGADO = 'a'.repeat(32)

describe('token com evento', () => {
  it('token sem prefixo pertence ao casamento (links já enviados continuam válidos)', () => {
    expect(eventoDoToken(LEGADO)).toBe(EVENTO_PADRAO)
    expect(tokenValido(LEGADO)).toBe(true)
  })

  it('novo token do casamento não tem prefixo; de outro evento, tem', () => {
    expect(novoTokenDoEvento(EVENTO_PADRAO)).toMatch(/^[0-9A-Za-z]{32}$/)
    const t = novoTokenDoEvento('helena-3-anos')
    expect(t.startsWith('helena-3-anos.')).toBe(true)
    expect(eventoDoToken(t)).toBe('helena-3-anos')
    expect(tokenValido(t)).toBe(true)
  })

  it('rejeita prefixo inválido e token curto', () => {
    expect(tokenValido('ab.' + 'a'.repeat(32))).toBe(false)
    expect(tokenValido('Helena.' + 'a'.repeat(32))).toBe(false)
    expect(tokenValido('a'.repeat(31))).toBe(false)
  })

  it('o link com prefixo sai e volta igual', () => {
    const t = novoTokenDoEvento('helena-3-anos')
    const link = linkFamilia('https://exemplo.app/', t)
    expect(link).toBe(`https://exemplo.app/#/c/${t}`)
    expect(extrairToken(link)).toBe(t)
  })

  it('o link do casamento (sem prefixo) continua sendo reconhecido', () => {
    expect(extrairToken(`https://exemplo.app/#/c/${LEGADO}`)).toBe(LEGADO)
  })
})

describe('evento atual e caminhos', () => {
  it('o padrão é o casamento; trocar o evento muda os caminhos', () => {
    expect(eventoAtual()).toBe(EVENTO_PADRAO)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {})
    definirEventoAtual('helena-3-anos')
    expect(eventoAtual()).toBe('helena-3-anos')
    definirEventoAtual(EVENTO_PADRAO)
  })

  it('recusa identificador de evento inválido', () => {
    expect(() => definirEventoAtual('Helena Aniversário')).toThrow()
  })

  it('config/publico é o próprio evento; o resto fica dentro dele', () => {
    expect(caminhoOperacao('casamento', 'config/publico')).toBe('eventos/casamento')
    expect(caminhoOperacao('casamento', 'familias/T/pessoas/C1')).toBe('eventos/casamento/familias/T/pessoas/C1')
  })

  it('pessoas, reservas e vagas recebem o eventoId; o resto não', () => {
    expect(dadosDaOperacao('x', 'familias/T/pessoas/C1', { nome: 'a' })).toEqual({ nome: 'a', eventoId: 'x' })
    expect(dadosDaOperacao('x', 'familias/T/reservas/p_0', { nome: 'a' })).toEqual({ nome: 'a', eventoId: 'x' })
    expect(dadosDaOperacao('x', 'presentes/p/vagas/0', { ocupada: true })).toEqual({ ocupada: true, eventoId: 'x' })
    expect(dadosDaOperacao('x', 'familias/T', { nome: 'a' })).toEqual({ nome: 'a' })
  })
})
