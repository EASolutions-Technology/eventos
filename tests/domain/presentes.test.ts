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

import { imagemSegura, lerValor, lojaDe, rotuloLoja } from '../../src/domain/presentes'

describe('lojaDe', () => {
  it('mostra o domínio da loja sem www; link inseguro não mostra nada', () => {
    expect(lojaDe('https://www.magazineluiza.com.br/p/123')).toBe('magazineluiza.com.br')
    expect(lojaDe('https://produto.mercadolivre.com.br/MLB-1')).toBe('produto.mercadolivre.com.br')
    expect(lojaDe('http://loja.com/x')).toBeUndefined()
    expect(lojaDe(undefined)).toBeUndefined()
  })
})

describe('imagemSegura', () => {
  it('só aceita https de mlstatic.com (e subdomínios)', () => {
    expect(imagemSegura('https://http2.mlstatic.com/D_NQ_NP_123-F.webp')).toBe('https://http2.mlstatic.com/D_NQ_NP_123-F.webp')
    expect(imagemSegura('https://mlstatic.com/a.jpg')).toBeDefined()
  })
  it('recusa http, outros hosts, parecidos, javascript, espaços e endereço longo', () => {
    for (const u of [
      'http://http2.mlstatic.com/a.jpg', 'https://exemplo.com/a.jpg', 'https://mlstatic.com.golpe.com/a.jpg',
      'https://notmlstatic.com/a.jpg', 'javascript:alert(1)', 'https://http2.mlstatic.com/a b.jpg', '',
      'https://http2.mlstatic.com/' + 'a'.repeat(500),
    ]) expect(imagemSegura(u)).toBeUndefined()
    expect(imagemSegura(undefined)).toBeUndefined()
  })
})

describe('rotuloLoja', () => {
  it('Mercado Livre pelos domínios conhecidos', () => {
    for (const u of ['https://produto.mercadolivre.com.br/MLB-123', 'https://www.mercadolivre.com.br/x', 'https://mercadolibre.com/x', 'https://articulo.mercadolibre.com.ar/x', 'https://meli.la/abc']) {
      expect(rotuloLoja(u)).toBe('Ver no Mercado Livre')
    }
  })
  it('outras lojas e domínios enganosos viram "Ver na loja"', () => {
    for (const u of ['https://www.amazon.com.br/x', 'https://mercadolivre.com.br.golpe.com/x', 'https://notmeli.la/x', 'texto']) {
      expect(rotuloLoja(u)).toBe('Ver na loja')
    }
  })
})

describe('lerValor', () => {
  it('entende formatos brasileiros', () => {
    expect(lerValor('150')).toBe(150)
    expect(lerValor('150,5')).toBe(150.5)
    expect(lerValor('1.234,56')).toBe(1234.56)
    expect(lerValor('R$ 1.234,56')).toBe(1234.56)
    expect(lerValor('99.90')).toBe(99.9)
  })
  it('ponto seguido de exatamente 3 dígitos é milhar ("1.234" é mil duzentos e trinta e quatro)', () => {
    expect(lerValor('1.234')).toBe(1234)
    expect(lerValor('2.500')).toBe(2500)
    expect(lerValor('1.234.567')).toBe(1234567)
    expect(lerValor('R$ 2.500')).toBe(2500)
  })
  it('ponto com 1 ou 2 dígitos depois continua sendo decimal', () => {
    expect(lerValor('1.5')).toBe(1.5)
    expect(lerValor('99.90')).toBe(99.9)
  })
  it('mais de 2 casas decimais é inválido', () => {
    expect(lerValor('10,999')).toBeNaN()
    expect(lerValor('10,5')).toBe(10.5)
    expect(lerValor('1.234,567')).toBeNaN()
  })
  it('vazio dá undefined; lixo dá NaN', () => {
    expect(lerValor('')).toBeUndefined()
    expect(lerValor('  ')).toBeUndefined()
    expect(lerValor('abc')).toBeNaN()
  })
})

describe('validarPresente: valor, imagem e presente novo', () => {
  const base = { titulo: 'Panelas', tipo: 'item' as const, quantidade: 1 }
  it('valor fora de 0 a 1.000.000 é erro', () => {
    expect(validarPresente({ ...base, valor: 0 })).not.toEqual([])
    expect(validarPresente({ ...base, valor: 1_000_001 })).not.toEqual([])
    expect(validarPresente({ ...base, valor: 199.9 })).toEqual([])
  })
  it('imagem que não é do Mercado Livre é erro', () => {
    expect(validarPresente({ ...base, imagem: 'https://exemplo.com/a.jpg' }).join(' ')).toMatch(/imagem/i)
    expect(validarPresente({ ...base, imagem: 'https://http2.mlstatic.com/a.jpg' })).toEqual([])
  })
  it('presente novo exige imagem, link e valor; edição de presente antigo não', () => {
    expect(validarPresente(base, { novo: true }).length).toBeGreaterThanOrEqual(3)
    expect(validarPresente(base)).toEqual([])
    expect(validarPresente({ ...base, imagem: 'https://http2.mlstatic.com/a.jpg', link: 'https://meli.la/x', valor: 10 }, { novo: true })).toEqual([])
  })
})
