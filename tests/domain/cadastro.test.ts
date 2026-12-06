import { describe, expect, it } from 'vitest'
import {
  criadorDeCodigos,
  LIMITE_FOTO,
  planejarEdicaoFamilia,
  planejarNovaFamilia,
  validarFamilia,
  type FamiliaEditavel,
} from '../../src/domain/cadastro'

const FOTO = 'data:image/jpeg;base64,AAAA'
const familia = (o: Partial<FamiliaEditavel> = {}): FamiliaEditavel => ({
  nome: 'Família Teste',
  pessoas: [{ nome: 'Ana Teste', tipo: 'adulto' }],
  ...o,
})

/** Gera tokens previsíveis: tok1, tok2, ... */
const sequencia = () => {
  let n = 0
  return () => `tok${++n}`
}

describe('validarFamilia', () => {
  it('família válida não tem erros', () => {
    expect(validarFamilia(familia())).toEqual([])
  })

  it('pede o nome da família e ao menos uma pessoa', () => {
    expect(validarFamilia(familia({ nome: '  ' }))).toContain('Informe o nome da família.')
    expect(validarFamilia(familia({ pessoas: [] }))).toContain('Cadastre pelo menos uma pessoa.')
  })

  it('pede o nome de cada pessoa', () => {
    expect(validarFamilia(familia({ pessoas: [{ nome: '', tipo: 'adulto' }] }))).toEqual(['Pessoa 1: informe o nome.'])
  })

  it('criança aceita de 0 a 17 anos; fora disso, erro', () => {
    const com = (idade: number) => validarFamilia(familia({ pessoas: [{ nome: 'Helena', tipo: 'crianca', idade }] }))
    expect(com(0)).toEqual([])
    expect(com(17)).toEqual([])
    expect(com(18)).toEqual(['Pessoa 1: a idade precisa ser de 0 a 17 anos.'])
    expect(com(-1)).toHaveLength(1)
  })

  it('foto precisa ser imagem e caber no limite', () => {
    const pessoa = (foto: string) => familia({ pessoas: [{ nome: 'Ana', tipo: 'adulto', foto }] })
    expect(validarFamilia(pessoa(FOTO))).toEqual([])
    expect(validarFamilia(pessoa('texto qualquer'))).toHaveLength(1)
    expect(validarFamilia(pessoa('data:image/jpeg;base64,' + 'A'.repeat(LIMITE_FOTO)))).toHaveLength(1)
  })
})

describe('códigos', () => {
  it('o próximo código vem depois do maior já usado, de famílias e de pessoas', () => {
    const c = criadorDeCodigos({ familias: ['F001', 'F005', 'F002'], pessoas: ['C0003', 'C0010'] })
    expect(c.familia()).toBe('F006')
    expect(c.familia()).toBe('F007')
    expect(c.pessoa()).toBe('C0011')
  })

  it('começa do zero quando não há nada', () => {
    const c = criadorDeCodigos({ familias: [], pessoas: [] })
    expect(c.familia()).toBe('F001')
    expect(c.pessoa()).toBe('C0001')
  })
})

describe('família nova', () => {
  it('cria família, ingresso, dados privados e pessoas, com o próximo código', () => {
    const ops = planejarNovaFamilia(
      familia({ telefone: '(14) 99999-0000', pessoas: [{ nome: 'Ana', tipo: 'adulto' }, { nome: 'Helena', tipo: 'crianca', idade: 2, foto: FOTO }] }),
      { familias: ['F001', 'F002'], pessoas: ['C0001', 'C0002'] },
      sequencia(),
    )
    const pelo = (c: string) => ops.find((o) => o.caminho === c)!
    expect(pelo('familias/tok1').dados).toEqual({ codigo: 'F003', nome: 'Família Teste', ingressoId: 'tok2', ativa: true })
    expect(pelo('ingressos/tok2').dados).toEqual({ token: 'tok1', nomeFamilia: 'Família Teste', entraram: 0 })
    expect(pelo('privado/F003').dados).toEqual({ token: 'tok1', telefone: '(14) 99999-0000' })
    expect(pelo('privado/F003').apagarCampos).toEqual(['convidadoDe'])
    expect(pelo('familias/tok1/pessoas/C0003').dados).toEqual({
      nome: 'Ana', tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'painel',
    })
    expect(pelo('familias/tok1/pessoas/C0004').dados).toEqual({
      nome: 'Helena', tipo: 'crianca', idade: 2, foto: FOTO, presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'painel',
    })
  })

  it('adulto nunca grava idade, mesmo se o formulário mandou', () => {
    const ops = planejarNovaFamilia(familia({ pessoas: [{ nome: 'Ana', tipo: 'adulto', idade: 30 }] }), { familias: [], pessoas: [] }, sequencia())
    expect(ops.find((o) => o.caminho.includes('/pessoas/'))!.dados).not.toHaveProperty('idade')
  })
})

describe('edição de família', () => {
  const atual = {
    token: 'tok1',
    codigo: 'F003',
    ingressoId: 'ing1',
    pessoas: [{ codigo: 'C0001' }, { codigo: 'C0002' }],
  }
  const usados = { familias: ['F001', 'F002', 'F003'], pessoas: ['C0001', 'C0002', 'C0004'] }

  it('muda nome, apaga a pessoa retirada e cria a nova com o próximo código', () => {
    const ops = planejarEdicaoFamilia(
      atual,
      familia({ nome: 'Família Nova', pessoas: [{ codigo: 'C0001', nome: 'Ana Nova', tipo: 'adulto' }, { nome: 'Bia', tipo: 'adulto' }] }),
      usados,
    )
    expect(ops.find((o) => o.caminho === 'familias/tok1')!.dados).toEqual({ nome: 'Família Nova' })
    expect(ops.find((o) => o.caminho === 'ingressos/ing1')!.dados).toEqual({ nomeFamilia: 'Família Nova' })
    expect(ops.find((o) => o.caminho === 'familias/tok1/pessoas/C0002')).toEqual({ caminho: 'familias/tok1/pessoas/C0002', dados: {}, excluir: true })
    expect(ops.find((o) => o.caminho === 'familias/tok1/pessoas/C0005')!.dados).toMatchObject({ nome: 'Bia', origem: 'painel', presenca: 'aguardando' })
  })

  it('edição não mexe na resposta da pessoa (presença e situação)', () => {
    const ops = planejarEdicaoFamilia(atual, familia({ pessoas: [{ codigo: 'C0001', nome: 'Ana', tipo: 'adulto' }] }), usados)
    const upd = ops.find((o) => o.caminho === 'familias/tok1/pessoas/C0001')!
    expect(upd.dados).not.toHaveProperty('presenca')
    expect(upd.dados).not.toHaveProperty('situacao')
  })

  it('tirar a foto apaga o campo; trocar tipo para adulto apaga a idade', () => {
    const ops = planejarEdicaoFamilia(
      atual,
      familia({ pessoas: [{ codigo: 'C0001', nome: 'Ana', tipo: 'adulto', idade: 9, foto: FOTO }, { codigo: 'C0002', nome: 'Bia', tipo: 'adulto' }] }),
      usados,
    )
    const c1 = ops.find((o) => o.caminho === 'familias/tok1/pessoas/C0001')!
    expect(c1.dados).toEqual({ nome: 'Ana', tipo: 'adulto', foto: FOTO })
    expect(c1.apagarCampos).toEqual(['idade'])
    const c2 = ops.find((o) => o.caminho === 'familias/tok1/pessoas/C0002')!
    expect(c2.apagarCampos).toEqual(['idade', 'foto'])
  })

  it('telefone e grupo apagados no formulário saem dos dados privados', () => {
    const ops = planejarEdicaoFamilia(atual, familia(), usados)
    expect(ops.find((o) => o.caminho === 'privado/F003')!.apagarCampos).toEqual(['telefone', 'convidadoDe'])
  })
})
