import { describe, expect, it } from 'vitest'
import { planejarTroca } from '../../src/domain/troca'

const TOKEN = 'tokAntigo000000000000000000000001'
const NOVO = 'tokNovo00000000000000000000000002'
const antiga = { token: TOKEN, codigo: 'F001', nome: 'Família Teste', ingressoId: 'ing1' }
const pessoas = [
  { id: 'C0001', dados: { nome: 'Ana', presenca: 'confirmado', removida: false, origem: 'planilha' } },
  { id: 'C0002', dados: { nome: 'Bia', presenca: 'aguardando', removida: true, origem: 'planilha', movidaPara: 'F009' } },
  { id: 'Pabcdefghijklmnopqrs', dados: { nome: 'Gui', presenca: 'confirmado', removida: false, origem: 'portal', situacao: 'pendente' } },
]
const reservas = [{ id: 'p1_1', dados: { presenteId: 'p1', vaga: 1, nomeConvidado: 'Ana', pago: false } }]

describe('planejarTroca', () => {
  const plano = planejarTroca({ antiga, pessoas, reservas, novoToken: NOVO, temIngresso: true, temPrivado: true })

  it('a família nova nasce inativa, com o mesmo ingressoId', () => {
    expect(plano.copias[0]).toEqual({
      caminho: `familias/${NOVO}`,
      dados: { codigo: 'F001', nome: 'Família Teste', ingressoId: 'ing1', ativa: false },
    })
  })
  it('copia todas as pessoas, inclusive removidas e do portal, e as reservas', () => {
    const caminhos = plano.copias.map((o) => o.caminho)
    expect(caminhos).toContain(`familias/${NOVO}/pessoas/C0001`)
    expect(caminhos).toContain(`familias/${NOVO}/pessoas/C0002`)
    expect(caminhos).toContain(`familias/${NOVO}/pessoas/Pabcdefghijklmnopqrs`)
    expect(caminhos).toContain(`familias/${NOVO}/reservas/p1_1`)
    expect(plano.copias.find((o) => o.caminho.endsWith('/C0002'))!.dados).toEqual(pessoas[1].dados)
  })
  it('o lote final tem 4 operações: ativa a nova, desativa a antiga, troca token em ingressos e privado', () => {
    expect(plano.troca).toEqual([
      { caminho: `familias/${NOVO}`, dados: { ativa: true } },
      { caminho: `familias/${TOKEN}`, dados: { ativa: false, substituidaPor: NOVO } },
      { caminho: 'ingressos/ing1', dados: { token: NOVO } },
      { caminho: 'privado/F001', dados: { token: NOVO } },
    ])
  })
  it('a antiga só é desativada no lote final', () => {
    expect(plano.copias.some((o) => o.caminho === `familias/${TOKEN}`)).toBe(false)
  })
  it('sem ingresso ou privado gravados, não cria documentos parciais', () => {
    const p = planejarTroca({ antiga, pessoas, reservas, novoToken: NOVO, temIngresso: false, temPrivado: false })
    expect(p.troca).toHaveLength(2)
  })
})
