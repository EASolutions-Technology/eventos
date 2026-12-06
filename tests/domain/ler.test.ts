// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { converterData, converterHora, lerPlanilha } from '../../src/planilha/ler'
import { planejarImportacao } from '../../src/domain/importacao'

const arquivo = () => {
  const b = readFileSync('tests/fixtures/convidados.xlsx')
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
}

describe('lerPlanilha (arquivo inventado)', () => {
  it('lê as linhas, famílias, telefone como texto e mesa calculada', async () => {
    const { linhas } = await lerPlanilha(arquivo())
    expect(linhas).toHaveLength(3)
    expect(linhas[0]).toMatchObject({ linha: 5, codigo: 'C0001', codigoFamilia: 'F001', nome: 'Ana Teste', familia: 'Família Silva', convidadoDe: 'Alisson', telefone: '11900000001', mesa: 'Mesa 1', adultos: 1, criancas: 0 })
    expect(linhas[2]).toMatchObject({ codigo: 'C0003', criancas: 1, adultos: 0 })
    expect(linhas[2].telefone).toBeUndefined()
  })
  it('lê o evento do Portal e só os itens "Sim" do roteiro', async () => {
    const { evento } = await lerPlanilha(arquivo())
    expect(evento).toMatchObject({
      dataCivil: '2028-10-21',
      igrejaData: '2028-10-28T11:00:00-03:00',
      igrejaNome: 'Igreja Inventada',
      festaHora: '12:00',
    })
    expect(evento.roteiro).toEqual([
      { hora: '11:00', texto: 'Cerimônia' },
      { hora: '13:30', texto: 'Valsa' },
    ])
  })
  it('o arquivo inventado importa sem erros', async () => {
    const { linhas, evento } = await lerPlanilha(arquivo())
    const p = planejarImportacao(linhas, { familias: [], privado: {}, ingressos: {}, config: null }, evento)
    expect(p.erros).toEqual([])
    expect(p.novas).toEqual(['C0001', 'C0002', 'C0003'])
  })
})

describe('idade da criança', () => {
  it('lê a coluna Q quando o cabeçalho é "Idade"', async () => {
    const { linhas, avisos } = await lerPlanilha(arquivo())
    expect(linhas[2].idade).toBe(6) // Carla: "6 anos" no arquivo inventado
    expect(linhas[0].idade).toBeUndefined()
    expect(avisos).toEqual([])
  })
})

describe('conversões', () => {
  it('data como texto e como Date dão o mesmo resultado', () => {
    expect(converterData('21/10/2028')).toBe('2028-10-21')
    expect(converterData(new Date(Date.UTC(2028, 9, 21)))).toBe('2028-10-21')
  })
  it('fórmulas em data e hora usam o valor calculado', () => {
    expect(converterData({ formula: 'A1', result: new Date(Date.UTC(2028, 9, 28)) } as any)).toBe('2028-10-28')
    expect(converterHora({ formula: 'A5+TIME(0,30,0)', result: 0.5208333333 } as any)).toBe('12:30')
    expect(converterHora({ formula: 'A5', result: new Date(Date.UTC(1899, 11, 30, 9, 0)) } as any)).toBe('09:00')
  })
  it('data inválida', () => {
    expect(converterData('31/02/2028')).toBeUndefined()
    expect(converterData('abc')).toBeUndefined()
  })
  it('hora em texto, fração e Date', () => {
    expect(converterHora('9:30')).toBe('09:30')
    expect(converterHora(0.5)).toBe('12:00')
    expect(converterHora(new Date(Date.UTC(1899, 11, 30, 11, 0)))).toBe('11:00')
    expect(converterHora('25:00')).toBeUndefined()
  })
})
