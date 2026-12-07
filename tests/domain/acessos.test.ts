import { describe, expect, it } from 'vitest'
import { bloqueioDeMudanca, normalizarEmail, validarNovoAdministrador, type Administrador } from '../../src/domain/acessos'

describe('e-mail de acesso', () => {
  it('é gravado sem espaços e em minúsculas', () => {
    expect(normalizarEmail('  Alissonlp@Gmail.com ')).toBe('alissonlp@gmail.com')
  })

  it('valida e-mail e papel', () => {
    expect(validarNovoAdministrador('alissonlp@gmail.com', 'noivo')).toEqual([])
    expect(validarNovoAdministrador('sem-arroba', 'noivo')).toEqual(['Informe um e-mail válido.'])
    expect(validarNovoAdministrador('a@b.com', 'dono')).toEqual(['Escolha o papel: noivo ou portaria.'])
  })
})

describe('evento precisa de um noivo', () => {
  const dois: Administrador[] = [
    { email: 'a@x.com', papel: 'noivo' },
    { email: 'b@x.com', papel: 'noivo' },
    { email: 'p@x.com', papel: 'portaria' },
  ]
  const um: Administrador[] = [{ email: 'a@x.com', papel: 'noivo' }, { email: 'p@x.com', papel: 'portaria' }]

  it('pode retirar ou rebaixar um noivo quando há outro', () => {
    expect(bloqueioDeMudanca(dois, 'a@x.com', 'retirar')).toBeNull()
    expect(bloqueioDeMudanca(dois, 'a@x.com', 'portaria')).toBeNull()
  })

  it('não retira nem rebaixa o último noivo', () => {
    expect(bloqueioDeMudanca(um, 'a@x.com', 'retirar')).toMatch(/pelo menos um noivo/)
    expect(bloqueioDeMudanca(um, 'a@x.com', 'portaria')).toMatch(/pelo menos um noivo/)
  })

  it('portaria pode ser retirada e promovida sem bloqueio', () => {
    expect(bloqueioDeMudanca(um, 'p@x.com', 'retirar')).toBeNull()
    expect(bloqueioDeMudanca(um, 'p@x.com', 'noivo')).toBeNull()
  })

  it('manter o papel de noivo nunca é bloqueado', () => {
    expect(bloqueioDeMudanca(um, 'a@x.com', 'noivo')).toBeNull()
  })

  it('e-mail que não está na lista não bloqueia', () => {
    expect(bloqueioDeMudanca(um, 'novo@x.com', 'retirar')).toBeNull()
  })
})
