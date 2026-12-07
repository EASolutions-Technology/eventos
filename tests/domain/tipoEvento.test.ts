import { describe, expect, it } from 'vitest'
import { ehCasamento, marcaDoEvento, rotuloDoTipo } from '../../src/domain/tipoEvento'
import { montarMensagem } from '../../src/domain/links'

describe('tipo do evento', () => {
  it('sem tipo ou tipo casamento é casamento (dados antigos continuam iguais)', () => {
    expect(ehCasamento(undefined)).toBe(true)
    expect(ehCasamento('')).toBe(true)
    expect(ehCasamento('casamento')).toBe(true)
    expect(ehCasamento('aniversario')).toBe(false)
    expect(ehCasamento('outro')).toBe(false)
  })

  it('rótulo do tipo', () => {
    expect(rotuloDoTipo('aniversario')).toBe('Aniversário')
    expect(rotuloDoTipo('casamento')).toBe('Casamento')
    expect(rotuloDoTipo('qualquer-coisa')).toBe('Evento')
    expect(rotuloDoTipo(undefined)).toBe('Evento')
  })

  it('marca do cabeçalho: A & T no casamento, iniciais do título nos outros', () => {
    expect(marcaDoEvento({ tipo: 'casamento', titulo: 'Casamento Alisson e Thais' })).toBe('A & T')
    expect(marcaDoEvento({ titulo: 'Casamento Alisson e Thais' })).toBe('A & T')
    expect(marcaDoEvento({ tipo: 'aniversario', titulo: 'Festa da Helena 3 anos' })).toBe('FD')
    expect(marcaDoEvento({ tipo: 'outro', titulo: '  Encontro  ' })).toBe('E')
    expect(marcaDoEvento({ tipo: 'outro', titulo: '' })).toBe('Convite')
    expect(marcaDoEvento(null)).toBe('Convite')
  })
})

describe('mensagem do WhatsApp cita o evento certo', () => {
  it('sem evento ou casamento, mantém o texto do casamento', () => {
    expect(montarMensagem('Família', 'https://x/#/c/abc')).toContain('o convite do casamento de Alisson e Thais')
    expect(montarMensagem('Família', 'l', { tipo: 'casamento', titulo: 'Casamento' })).toContain('casamento de Alisson e Thais')
  })
  it('outro evento cita o próprio título e nunca o casamento', () => {
    const m = montarMensagem('Família Silva', 'https://x/#/c/abc', { tipo: 'aniversario', titulo: 'Festa da Helena 3 anos' })
    expect(m).toContain('o convite de Festa da Helena 3 anos')
    expect(m).not.toMatch(/casamento|Alisson|Thais/)
  })
  it('outro evento sem título usa um texto genérico', () => {
    expect(montarMensagem('Família', 'l', { tipo: 'outro', titulo: ' ' })).toContain('o convite do evento.')
  })
})
