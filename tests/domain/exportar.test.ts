// @vitest-environment node
import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { exportar } from '../../src/planilha/exportar'
import { montarLista } from '../../src/domain/lista'

const p = (codigo: string, nome: string, o: Record<string, unknown> = {}) =>
  ({ codigo, nome, tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha', token: 't1', ...o }) as any

async function reler(pessoas: any[]) {
  const lista = montarLista([{ token: 't1', codigo: 'F001', nome: 'Família Silva', ativa: true }], pessoas, {})
  const blob = await exportar(lista)
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await blob.arrayBuffer())
  return wb.worksheets[0]
}

describe('exportar: fórmulas em outras colunas', () => {
  it('Família e Nome anterior também ficam como texto', async () => {
    const lista = montarLista([{ token: 't1', codigo: 'F001', nome: '=SOMA(1;1)', ativa: true }], [p('C1', 'Ana', { nomeAnterior: '@cmd' })], {})
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(await (await exportar(lista)).arrayBuffer())
    const linha = wb.worksheets[0].getRow(2)
    for (const c of [4, 8]) {
      expect(linha.getCell(c).type).toBe(ExcelJS.ValueType.String)
      expect(linha.getCell(c).formula).toBeUndefined()
    }
    expect(linha.getCell(4).value).toBe('=SOMA(1;1)')
  })
})

describe('exportar', () => {
  it('arquivo relido tem as colunas esperadas', async () => {
    const ws = await reler([p('C0001', 'Ana')])
    const cab = (ws.getRow(1).values as string[]).slice(1)
    expect(cab).toEqual(['Código', 'Código da família', 'Nome', 'Família', 'Tipo', 'Idade', 'Presença', 'Nome anterior', 'Origem'])
  })
  it('rótulos em português, idade só da criança, nome anterior vazio sem correção', async () => {
    const ws = await reler([
      p('C0001', 'Ana', { presenca: 'confirmado' }),
      p('C0002', 'Davi', { tipo: 'crianca', idade: 0, presenca: 'nao', nomeAnterior: 'David' }),
      p('Pabcdefghijklmnopqrs', 'Gui', { origem: 'portal', situacao: 'pendente', presenca: 'confirmado' }),
    ])
    const linhas = [2, 3, 4].map((r) => (ws.getRow(r).values as unknown[]).slice(1))
    expect(linhas[0]).toEqual(['C0001', 'F001', 'Ana', 'Família Silva', 'Adulto', '', 'Confirmado', '', 'Planilha'])
    expect(linhas[1]).toEqual(['C0002', 'F001', 'Davi', 'Família Silva', 'Criança', 'Menos de 1 ano', 'Não vai', 'David', 'Planilha'])
    expect(linhas[2][6]).toBe('Aguardando aprovação')
    expect(linhas[2][8]).toBe('Portal')
    expect(linhas[2][0]).toBe('Pabcdefghijklmnopqrs')
  })
  it('removidas e recusadas não saem no arquivo', async () => {
    const ws = await reler([p('C1', 'Ana'), p('C2', 'Bia', { removida: true }), p('C3', 'Caio', { situacao: 'recusada' })])
    expect(ws.rowCount).toBe(2)
  })
  it('nomes com acento são preservados', async () => {
    const ws = await reler([p('C1', 'Érico Çelso')])
    expect(ws.getRow(2).getCell(3).value).toBe('Érico Çelso')
  })
  it('nome que começa com =, +, - ou @ é gravado como texto, nunca como fórmula', async () => {
    const nomes = ['=1+1', '+5', '-2', '@x', '=HYPERLINK("http://x")', '\t=1']
    const ws = await reler(nomes.map((n, i) => p(`C${i}`, n)))
    nomes.forEach((n, i) => {
      const c = ws.getRow(i + 2).getCell(3)
      expect(c.type).toBe(ExcelJS.ValueType.String)
      expect(c.value).toBe(n)
      expect(c.formula).toBeUndefined()
    })
  })
})
