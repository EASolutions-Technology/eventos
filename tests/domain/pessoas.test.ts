import { describe, expect, it } from 'vitest'
import { bloqueioDaCelula, montarPessoas } from '../../src/domain/pessoas'

describe('montarPessoas', () => {
  it('junta os acessos de cada evento em uma linha por pessoa, ordenada', () => {
    const linhas = montarPessoas({
      casamento: [
        { email: 'tatinha121@gmail.com', papel: 'noivo' },
        { email: 'alissonlp@gmail.com', papel: 'noivo' },
      ],
      'helena-3-anos': [{ email: 'alissonlp@gmail.com', papel: 'portaria' }],
    })
    expect(linhas).toEqual([
      { email: 'alissonlp@gmail.com', papeis: { casamento: 'noivo', 'helena-3-anos': 'portaria' } },
      { email: 'tatinha121@gmail.com', papeis: { casamento: 'noivo' } },
    ])
  })

  it('pessoa sem acesso a um evento não aparece com papel nele', () => {
    const linhas = montarPessoas({ casamento: [{ email: 'a@x.com', papel: 'noivo' }], helena: [] })
    expect(linhas[0].papeis).toEqual({ casamento: 'noivo' })
  })

  it('sem eventos, não há pessoas', () => {
    expect(montarPessoas({})).toEqual([])
  })
})

describe('bloqueioDaCelula', () => {
  const lista = [
    { email: 'a@x.com', papel: 'noivo' as const },
    { email: 'p@x.com', papel: 'portaria' as const },
  ]

  it('não tira o último noivo do evento (null = sem acesso)', () => {
    expect(bloqueioDaCelula(lista, 'a@x.com', null)).toMatch(/pelo menos um noivo/)
    expect(bloqueioDaCelula(lista, 'a@x.com', 'portaria')).toMatch(/pelo menos um noivo/)
  })

  it('libera mudanças que não deixam o evento sem noivo', () => {
    expect(bloqueioDaCelula(lista, 'p@x.com', null)).toBeNull()
    expect(bloqueioDaCelula(lista, 'p@x.com', 'noivo')).toBeNull()
    expect(bloqueioDaCelula(lista, 'novo@x.com', 'portaria')).toBeNull()
  })
})
