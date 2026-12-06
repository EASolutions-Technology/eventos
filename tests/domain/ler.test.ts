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
    expect(evento!.roteiro).toEqual([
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

describe('colunas achadas pelo título (layout do usuário)', () => {
  async function planilhaDoUsuario() {
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    const c = wb.addWorksheet('Convidados')
    c.getRow(4).values = ['Nome', 'Convidado de', 'Família / grupo', 'Adultos', 'Crianças', 'Total', 'Telefone', 'x', 'x', 'x', 'x', 'Mesa', 'Obs', 'Tipo', 'Idade da criança (anos)', 'Código', 'Código da família']
    c.getRow(5).values = ['Ana Teste', 'Alisson', 'Família Silva', 1, 0, 1, null, null, null, null, null, null, null, null, null, 'C0001', 'F001']
    c.getRow(6).values = ['Davi Teste', 'Thais', 'Família Silva', 0, 1, 1, null, null, null, null, null, null, null, null, 7, 'C0002', 'F001']
    wb.addWorksheet('Portal').addRows([['dataCivil', '21/10/2028'], ['igrejaData', '28/10/2028'], ['igrejaHora', '11:00'], ['festaHora', '12:00']])
    const buf = await wb.xlsx.writeBuffer()
    return (buf as ArrayBuffer).slice(0)
  }
  it('lê código e família das colunas P e Q e a idade da coluna O', async () => {
    const { linhas, avisos } = await lerPlanilha(await planilhaDoUsuario())
    expect(linhas[0]).toMatchObject({ codigo: 'C0001', codigoFamilia: 'F001' })
    expect(linhas[1]).toMatchObject({ codigo: 'C0002', codigoFamilia: 'F001', criancas: 1, idade: 7 })
    expect(linhas[0].idade).toBeUndefined()
    expect(avisos).toEqual([])
  })
})

describe('planilha original, sem preparação', () => {
  async function original() {
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    const c = wb.addWorksheet('Convidados')
    c.getRow(4).values = ['Nome / Família', 'Convidado de (noivos)', 'Família / grupo (mesa)', 'Adultos', 'Crianças', 'Total', 'Telefone / WhatsApp', 'x', 'x', 'x', 'x', 'Mesa', 'Obs', 'Tipo', 'Idade da criança (anos)']
    c.getRow(5).values = ['Ana Teste', 'Alisson', 'Família Silva', 1, 0, 1]
    c.getRow(6).values = ['Davi Teste', 'Thais', 'Família Silva', 0, 1, 1, null, null, null, null, null, null, null, null, 8]
    const r = wb.addWorksheet('Roteiro do dia')
    r.getRow(4).values = ['Horário', 'Momento', 'Responsável', 'Situação']
    r.getRow(5).values = ['11:00', 'Cerimônia', '', '']
    const buf = await wb.xlsx.writeBuffer()
    return (buf as ArrayBuffer).slice(0)
  }
  it('lê as linhas sem código, a idade da coluna O, e não inventa evento nem roteiro', async () => {
    const { linhas, evento, avisos } = await lerPlanilha(await original())
    expect(linhas).toHaveLength(2)
    expect(linhas[0]).toMatchObject({ codigo: '', codigoFamilia: '', nome: 'Ana Teste', familia: 'Família Silva' })
    expect(linhas[1]).toMatchObject({ criancas: 1, idade: 8 })
    expect(evento).toBeUndefined() // sem aba Portal
    expect(avisos).toEqual([])
  })
})

describe('coluna "Grupo do convite (mesmo link)"', () => {
  async function comGrupo() {
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    const c = wb.addWorksheet('Convidados')
    c.getRow(4).values = ['Nome', 'Convidado de', 'Família / grupo (mesa)', 'Adultos', 'Crianças', 'Total', 'Telefone', 'x', 'x', 'x', 'x', 'Mesa', 'Obs', 'Tipo', 'Idade da criança (anos)', 'Grupo do convite (mesmo link)']
    c.getRow(5).values = ['Ana Teste', 'Alisson', 'Mesa dos Silva', 1, 0, 1, null, null, null, null, null, null, null, null, null, 'Ana Teste']
    c.getRow(6).values = ['Bruno Teste', 'Alisson', 'Mesa dos Silva', 1, 0, 1, null, null, null, null, null, null, null, null, null, 'Ana Teste']
    c.getRow(7).values = ['Carla Teste', 'Thais', 'Mesa dos Silva', 1, 0, 1] // sem grupo do convite: link individual
    const buf = await wb.xlsx.writeBuffer()
    return (buf as ArrayBuffer).slice(0)
  }
  it('a família é o grupo do convite, não a mesa; quem não tem grupo fica sozinho; a coluna P não vira código', async () => {
    const { linhas } = await lerPlanilha(await comGrupo())
    expect(linhas.map((l) => l.familia)).toEqual(['Ana Teste', 'Ana Teste', undefined])
    expect(linhas.every((l) => l.codigo === '' && l.codigoFamilia === '')).toBe(true)
  })
})

describe('mesa: fórmula sem valor guardado', () => {
  async function comMesa(valores: (number | null | undefined)[]) {
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    const c = wb.addWorksheet('Convidados')
    c.getRow(4).values = ['Nome', 'Convidado de', 'Grupo', 'Adultos', 'Crianças', 'Total', 'Telefone']
    valores.forEach((v, i) => {
      const r = 5 + i
      c.getRow(r).values = [`Pessoa ${i}`, 'Alisson', 'G', 1, 0, 1]
      c.getCell(r, 12).value = { formula: `IF(C${r}="","",1)`, ...(v !== undefined && v !== null ? { result: v } : {}) } as never
    })
    const buf = await wb.xlsx.writeBuffer()
    return (buf as ArrayBuffer).slice(0)
  }
  it('planilha nunca calculada (nenhuma fórmula com valor): avisa em todas as linhas', async () => {
    const { linhas } = await lerPlanilha(await comMesa([undefined, undefined]))
    expect(linhas.every((l) => l.mesaProblema === 'sem_valor')).toBe(true)
  })
  it('planilha calculada: fórmula que deu vazio não é problema (grupo sem mesa)', async () => {
    const { linhas } = await lerPlanilha(await comMesa([3, undefined, 4]))
    expect(linhas.map((l) => l.mesa)).toEqual(['3', undefined, '4'])
    expect(linhas.some((l) => l.mesaProblema === 'sem_valor')).toBe(false)
  })
})
