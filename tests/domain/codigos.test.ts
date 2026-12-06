import { describe, expect, it } from 'vitest'
import { atribuirCodigos, planejarImportacao, type EstadoAtual, type LinhaPlanilha } from '../../src/domain/importacao'
import { Banco } from './simulador'

// Só dados inventados. Linhas "cruas": como saem da planilha original, sem códigos.
const crua = (n: number, nome: string, familia?: string, extra: Partial<LinhaPlanilha> = {}): LinhaPlanilha => ({
  linha: n, codigo: '', codigoFamilia: '', nome, adultos: 1, criancas: 0, ...(familia ? { familia } : {}), ...extra,
})
const vazio = (): EstadoAtual => ({ familias: [], privado: {}, ingressos: {}, config: null })
const evento = { dataCivil: '2028-10-21', igrejaData: '2028-10-28T11:00:00-03:00', festaHora: '12:00', roteiro: [] }
let seq = 0
const gerar = () => `tok${String(++seq).padStart(29, '0')}`

const planilha = [
  crua(5, 'Ana Silva', 'Família Silva'),
  crua(6, 'Bruno Silva', 'Família Silva'),
  crua(7, 'Carla Souza'), // sozinha
  crua(8, 'Davi Lima', 'Família Lima'),
]

describe('atribuirCodigos', () => {
  it('sem nada no portal: códigos novos em ordem, famílias pelo grupo, sozinhos com família própria', () => {
    const r = atribuirCodigos(planilha, vazio())
    expect(r.linhas.map((l) => l.codigo)).toEqual(['C0001', 'C0002', 'C0003', 'C0004'])
    expect(r.linhas.map((l) => l.codigoFamilia)).toEqual(['F001', 'F001', 'F002', 'F003'])
    expect(r.novos).toBe(4)
  })
  it('linhas que já têm código não são mexidas', () => {
    const r = atribuirCodigos([{ ...planilha[0], codigo: 'C0050', codigoFamilia: 'F009' }, planilha[1]], vazio())
    expect(r.linhas[0]).toMatchObject({ codigo: 'C0050', codigoFamilia: 'F009' })
    expect(r.linhas[1].codigo).toBe('C0051') // continua do maior já usado
    expect(r.linhas[1].codigoFamilia).toBe('F010')
  })
  it('reconhece quem já existe pelo nome e grupo e reaproveita código e família', () => {
    const b = new Banco()
    const antes = atribuirCodigos(planilha, vazio())
    b.aplicar(planejarImportacao(antes.linhas, vazio(), evento, gerar).operacoes)
    const estado = b.paraEstado()
    // a planilha muda: linha nova no meio e ordem diferente
    const nova = [crua(5, 'Zeca Novo', 'Família Zeca'), crua(6, 'Davi Lima', 'Família Lima'), crua(7, 'Ana Silva', 'Família Silva'), crua(8, 'Bruno Silva', 'Família Silva'), crua(9, 'Carla Souza')]
    const r = atribuirCodigos(nova, estado)
    const por = Object.fromEntries(r.linhas.map((l) => [l.nome, l]))
    expect(por['Ana Silva'].codigo).toBe('C0001')
    expect(por['Bruno Silva'].codigo).toBe('C0002')
    expect(por['Carla Souza'].codigo).toBe('C0003')
    expect(por['Davi Lima'].codigo).toBe('C0004')
    expect(por['Zeca Novo'].codigo).toBe('C0005') // novo, não reaproveita
    expect(por['Ana Silva'].codigoFamilia).toBe('F001')
    expect(por['Zeca Novo'].codigoFamilia).toBe('F004')
    expect(r.novos).toBe(1)
  })
  it('importar de novo a mesma planilha crua não muda nada (e mantém respostas)', () => {
    const b = new Banco()
    b.aplicar(planejarImportacao(atribuirCodigos(planilha, vazio()).linhas, vazio(), evento, gerar).operacoes)
    const tok = b.paraEstado().familias.find((f) => f.codigo === 'F001')!.token
    b.docs.set(`familias/${tok}/pessoas/C0001`, { ...b.docs.get(`familias/${tok}/pessoas/C0001`)!, presenca: 'confirmado' })
    const estado = b.paraEstado()
    const r = atribuirCodigos(planilha, estado)
    const plano = planejarImportacao(r.linhas, estado, evento, gerar)
    expect(plano.novas).toEqual([])
    expect(plano.alteradas).toEqual([])
    expect(plano.removidas).toEqual([])
    expect(plano.operacoes).toEqual([])
    expect(r.novos).toBe(0)
  })
  it('nomes repetidos no mesmo grupo recebem códigos diferentes, na ordem', () => {
    const dup = [crua(5, 'Maria', 'Família X'), crua(6, 'Maria', 'Família X')]
    const r = atribuirCodigos(dup, vazio())
    expect(new Set(r.linhas.map((l) => l.codigo)).size).toBe(2)
    const b = new Banco()
    b.aplicar(planejarImportacao(r.linhas, vazio(), evento, gerar).operacoes)
    const r2 = atribuirCodigos(dup, b.paraEstado())
    expect(r2.linhas.map((l) => l.codigo)).toEqual(r.linhas.map((l) => l.codigo)) // estável
  })
  it('acento, maiúscula e espaço extra não atrapalham o reconhecimento', () => {
    const b = new Banco()
    b.aplicar(planejarImportacao(atribuirCodigos([crua(5, 'José  Álvares', 'Família Álvares')], vazio()).linhas, vazio(), evento, gerar).operacoes)
    const r = atribuirCodigos([crua(5, ' jose alvares ', 'familia ALVARES')], b.paraEstado())
    expect(r.linhas[0].codigo).toBe('C0001')
    expect(r.novos).toBe(0)
  })
  it('quem mudou de grupo mantém o código se o nome é único (a importação move a pessoa e a resposta)', () => {
    const b = new Banco()
    b.aplicar(planejarImportacao(atribuirCodigos(planilha, vazio()).linhas, vazio(), evento, gerar).operacoes)
    // Davi muda de grupo: o nome é único, então continua sendo o mesmo Davi (mesmo código)
    const r = atribuirCodigos([crua(5, 'Davi Lima', 'Família Outra')], b.paraEstado())
    expect(r.linhas[0].codigo).toBe('C0004')
    expect(r.linhas[0].codigoFamilia).toBe('F004') // grupo novo => família nova
  })
  it('códigos nunca são reaproveitados de pessoas removidas', () => {
    const b = new Banco()
    b.aplicar(planejarImportacao(atribuirCodigos(planilha, vazio()).linhas, vazio(), evento, gerar).operacoes)
    // planilha sem Davi (C0004 vira removido) e com pessoa nova
    const r1 = atribuirCodigos([planilha[0], planilha[1], planilha[2], crua(9, 'Novo Nome', 'Grupo Novo')], b.paraEstado())
    expect(r1.linhas[3].codigo).toBe('C0005')
  })
  it('modo substituir: ignora o que existe e numera do zero', () => {
    const r = atribuirCodigos(planilha, vazio())
    expect(r.linhas[0].codigo).toBe('C0001')
  })
})
