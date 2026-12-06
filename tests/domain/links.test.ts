import { describe, expect, it } from 'vitest'
import { extrairToken, filtrarFamilias, linkFamilia, linkWhatsApp, montarMensagem, ordenarPorNome } from '../../src/domain/links'

const TOKEN = 'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cF0hJ'

describe('linkFamilia', () => {
  it('põe o token depois do #', () => {
    expect(linkFamilia('https://casamento.exemplo.com.br', TOKEN)).toBe(`https://casamento.exemplo.com.br/#/c/${TOKEN}`)
  })
  it('ignora barras finais e # já existente na base', () => {
    expect(linkFamilia('https://x.com/', TOKEN)).toBe(`https://x.com/#/c/${TOKEN}`)
    expect(linkFamilia('https://x.com//', TOKEN)).toBe(`https://x.com/#/c/${TOKEN}`)
    expect(linkFamilia('https://x.com/#/x', TOKEN)).toBe(`https://x.com/#/c/${TOKEN}`)
  })
  it('token fora do formato lança erro', () => {
    expect(() => linkFamilia('https://x.com', 'curto')).toThrow()
  })
})

describe('extrairToken', () => {
  it('aceita o link completo, com ou sem página do convidado', () => {
    expect(extrairToken(`https://x.com/#/c/${TOKEN}`)).toBe(TOKEN)
    expect(extrairToken(`  https://x.com/#/c/${TOKEN}/presentes `)).toBe(TOKEN)
  })
  it('aceita a mensagem inteira do WhatsApp', () => {
    expect(extrairToken(montarMensagem('Família', `https://x.com/#/c/${TOKEN}`))).toBe(TOKEN)
  })
  it('aceita só o código', () => {
    expect(extrairToken(TOKEN)).toBe(TOKEN)
  })
  it('recusa código curto, longo ou ausente', () => {
    expect(extrairToken('https://x.com/#/c/curto')).toBeNull()
    expect(extrairToken(`https://x.com/#/c/${TOKEN}A`)).toBeNull()
    expect(extrairToken('https://x.com/')).toBeNull()
    expect(extrairToken('')).toBeNull()
  })
})

describe('montarMensagem', () => {
  it('leva o nome do grupo e o link, nada mais', () => {
    const m = montarMensagem('Família Silva', 'https://x.com/#/c/abc')
    expect(m).toContain('Família Silva')
    expect(m).toContain('https://x.com/#/c/abc')
  })
})

describe('linkWhatsApp', () => {
  it('(14) 99999-0000 vira wa.me/5514999990000', () => {
    expect(linkWhatsApp('(14) 99999-0000', 'Olá')).toBe('https://wa.me/5514999990000?text=Ol%C3%A1')
  })
  it('já com 55 não duplica', () => {
    expect(linkWhatsApp('+55 14 99999-0000', 'x')).toBe('https://wa.me/5514999990000?text=x')
  })
  it('zero inicial é removido', () => {
    expect(linkWhatsApp('014 99999-0000', 'x')).toBe('https://wa.me/5514999990000?text=x')
  })
  it('celular antigo de 10 dígitos recebe o 9; fixo fica como está', () => {
    expect(linkWhatsApp('1499990000', 'x')).toBe('https://wa.me/5514999990000?text=x')
    expect(linkWhatsApp('1432220000', 'x')).toBe('https://wa.me/551432220000?text=x')
  })
  it('DDD inválido ou sem DDD abre sem destinatário', () => {
    expect(linkWhatsApp('(10) 99999-0000', 'x')).toBe('https://wa.me/?text=x')
    expect(linkWhatsApp('99999-0000', 'x')).toBe('https://wa.me/?text=x')
  })
  it('o texto codificado não contém o telefone', () => {
    expect(linkWhatsApp('(14) 99999-0000', montarMensagem('Família', 'l')).split('?text=')[1]).not.toContain('99999')
  })
  it('sem telefone ou telefone inválido abre sem destinatário', () => {
    expect(linkWhatsApp(undefined, 'x y')).toBe('https://wa.me/?text=x%20y')
    expect(linkWhatsApp('123', 'x')).toBe('https://wa.me/?text=x')
  })
})

describe('lista de convidados', () => {
  const f = (nome: string) => ({ nome })
  it('ordena em português: Érico entre Edu e Fábio', () => {
    const r = ordenarPorNome([f('Fábio'), f('Érico'), f('Edu'), f('Ana')]).map((x) => x.nome)
    expect(r).toEqual(['Ana', 'Edu', 'Érico', 'Fábio'])
  })
  it('busca ignora acentos e maiúsculas', () => {
    const r = filtrarFamilias([f('Érico Teste'), f('Edu'), f('Júlia')], 'erico').map((x) => x.nome)
    expect(r).toEqual(['Érico Teste'])
    expect(filtrarFamilias([f('Júlia')], 'JULIA')).toHaveLength(1)
    expect(filtrarFamilias([f('Júlia'), f('Edu')], '  ')).toHaveLength(2)
  })
})
