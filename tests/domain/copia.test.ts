import { describe, expect, it } from 'vitest'
import { chaveNome, planejarCopia } from '../../src/domain/copia'
import type { FamiliaEditavel } from '../../src/domain/cadastro'

const origem: FamiliaEditavel[] = [
  {
    nome: 'Família Silva',
    telefone: '14 99999-0000',
    convidadoDe: 'Noivo',
    pessoas: [
      { nome: 'Ana Silva', tipo: 'adulto' },
      { nome: 'Pedro Silva', tipo: 'crianca', idade: 7, foto: 'data:image/jpeg;base64,AAAA' },
    ],
  },
  {
    nome: 'Família Souza',
    pessoas: [{ nome: 'Lia Souza', tipo: 'adulto' }],
  },
]

let n = 0
const gerar = () => `tok${++n}`

describe('chaveNome', () => {
  it('ignora acento, maiúscula e espaços sobrando', () => {
    expect(chaveNome('  Família   Silva ')).toBe(chaveNome('familia silva'))
  })
})

describe('planejarCopia', () => {
  it('copia todas as famílias quando o destino está vazio', () => {
    const plano = planejarCopia(origem, [], { familias: [], pessoas: [] }, gerar)
    expect(plano.grupos.map((g) => g.nome)).toEqual(['Família Silva', 'Família Souza'])
    expect(plano.puladas).toEqual([])
  })

  it('pula a família que já existe no destino, pelo nome', () => {
    const plano = planejarCopia(origem, ['familia SILVA'], { familias: [], pessoas: [] }, gerar)
    expect(plano.grupos.map((g) => g.nome)).toEqual(['Família Souza'])
    expect(plano.puladas).toEqual(['Família Silva'])
  })

  it('códigos novos ficam acima dos já usados, e não se repetem entre as famílias copiadas', () => {
    const plano = planejarCopia(origem, [], { familias: ['F005'], pessoas: ['C0009'] }, gerar)
    const codigoFamilia = (g: (typeof plano.grupos)[number]) =>
      g.ops.find((o) => o.caminho.startsWith('familias/') && !o.caminho.includes('/pessoas/'))!.dados.codigo
    expect(codigoFamilia(plano.grupos[0])).toBe('F006')
    expect(codigoFamilia(plano.grupos[1])).toBe('F007')
    const pessoas = plano.grupos.flatMap((g) => g.ops.filter((o) => o.caminho.includes('/pessoas/')).map((o) => o.caminho.split('/').pop()))
    expect(pessoas).toEqual(['C0010', 'C0011', 'C0012'])
  })

  it('mantém nome, telefone, grupo, idade e foto, e não copia respostas', () => {
    const plano = planejarCopia(origem, [], { familias: [], pessoas: [] }, gerar)
    const silva = plano.grupos[0].ops
    expect(silva.find((o) => o.caminho.startsWith('privado/'))!.dados).toMatchObject({ telefone: '14 99999-0000', convidadoDe: 'Noivo' })
    const pedro = silva.find((o) => o.dados.nome === 'Pedro Silva')!
    expect(pedro.dados).toMatchObject({ nome: 'Pedro Silva', tipo: 'crianca', idade: 7, foto: 'data:image/jpeg;base64,AAAA' })
    for (const g of plano.grupos) {
      for (const o of g.ops.filter((x) => x.caminho.includes('/pessoas/'))) {
        expect(o.dados).toMatchObject({ presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'painel' })
      }
    }
  })

  it('cada família nova tem token próprio', () => {
    const plano = planejarCopia(origem, [], { familias: [], pessoas: [] }, () => `t${Math.random()}`)
    const tokens = plano.grupos.map((g) => g.ops.find((o) => o.caminho.startsWith('familias/') && !o.caminho.includes('/pessoas/'))!.caminho)
    expect(new Set(tokens).size).toBe(2)
  })
})
