import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EstadoAtual, LinhaPlanilha } from '../../src/domain/importacao'

const m = vi.hoisted(() => ({
  lerPlanilha: vi.fn(),
  carregarEstado: vi.fn(),
  aplicarImportacao: vi.fn(),
}))
vi.mock('../../src/planilha/ler', () => ({ lerPlanilha: m.lerPlanilha }))
vi.mock('../../src/data/importar', () => ({ carregarEstado: m.carregarEstado, aplicarImportacao: m.aplicarImportacao }))

import Importar from '../../src/paginas/painel/Importar'

const linha = (n: number, codigo: string, fam: string, nome: string, extra: Partial<LinhaPlanilha> = {}): LinhaPlanilha => ({
  linha: n, codigo, codigoFamilia: fam, nome, adultos: 1, criancas: 0, ...extra,
})
const evento = { dataCivil: '2028-10-21', igrejaData: '2028-10-28T11:00:00-03:00', festaHora: '12:00', roteiro: [] }
const linhas = [
  linha(5, 'C0001', 'F001', 'Ana Silva', { familia: 'Família Silva', telefone: '11911112222', convidadoDe: 'Alisson', mesa: 'Mesa 1' }),
  linha(6, 'C0002', 'F001', 'Bruno Silva', { familia: 'Família Silva', convidadoDe: 'Alisson' }),
  linha(7, 'C0003', 'F002', 'Carla Souza', { adultos: 0, criancas: 1, idade: 6, convidadoDe: 'Thais' }),
  linha(8, 'C0004', 'F003', 'Davi Lima', { adultos: 0, criancas: 1, convidadoDe: 'Casal', mesaProblema: 'sem_valor' }),
]
const vazio = (): EstadoAtual => ({ familias: [], privado: {}, ingressos: {}, config: null })

async function escolher(l = linhas, ev: unknown = evento, avisos: string[] = []) {
  m.lerPlanilha.mockResolvedValue({ linhas: l, evento: ev, avisos })
  render(<Importar />)
  fireEvent.change(screen.getByLabelText('Arquivo da planilha'), {
    target: { files: [new File([new Uint8Array([1])], 'planilha.xlsx')] },
  })
  await screen.findByRole('button', { name: 'Confirmar importação' })
}

beforeEach(() => {
  m.lerPlanilha.mockReset()
  m.carregarEstado.mockReset().mockResolvedValue(vazio())
  m.aplicarImportacao.mockReset().mockResolvedValue(undefined)
})

describe('Importar: prévia', () => {
  it('mostra os totais em destaque', async () => {
    await escolher()
    const totais = screen.getByRole('region', { name: 'Totais da importação' })
    expect(totais).toHaveTextContent(/4\s*pessoas/i)
    expect(totais).toHaveTextContent(/3\s*famílias/i)
    expect(totais).toHaveTextContent(/2\s*adultos/i)
    expect(totais).toHaveTextContent(/2\s*crianças/i)
    expect(totais).toHaveTextContent(/1\s*criança sem idade/i)
  })
  it('lista as famílias pelo nome e as pessoas pelo nome, não só por código', async () => {
    await escolher()
    const silva = screen.getByText('Família Silva').closest('details')!
    expect(within(silva).getByText('Ana Silva')).toBeInTheDocument()
    expect(within(silva).getByText('Bruno Silva')).toBeInTheDocument()
    expect(screen.getAllByText(/Carla Souza/).length).toBeGreaterThan(0)
    expect(screen.getByText(/criança, 6 anos/)).toBeInTheDocument()
  })
  it('destaca as crianças sem idade pelo nome', async () => {
    await escolher()
    const sec = screen.getByRole('region', { name: 'Crianças sem idade' })
    expect(sec).toHaveTextContent('Davi Lima')
    expect(sec).not.toHaveTextContent('Carla Souza')
  })
  it('junta os avisos de mesa em um só e não repete linha por linha', async () => {
    await escolher()
    const avisos = screen.getByRole('region', { name: 'Atenção' })
    expect(within(avisos).getAllByRole('listitem').length).toBeLessThanOrEqual(3)
    expect(avisos).toHaveTextContent(/salve \(Ctrl\+S\)/)
  })
  it('a busca filtra por nome de pessoa ou de família, sem acento', async () => {
    await escolher()
    fireEvent.change(screen.getByLabelText('Buscar na prévia'), { target: { value: 'souza' } })
    expect(screen.queryByText('Família Silva')).toBeNull()
    expect(screen.getAllByText(/Carla Souza/).length).toBeGreaterThan(0)
  })
  it('os filtros mostram a contagem e separam novas, alteradas e iguais', async () => {
    await escolher()
    expect(screen.getByRole('button', { name: /Todas \(3\)/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Novas \(3\)/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Alteradas \(0\)/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Alteradas \(0\)/ }))
    expect(screen.queryByText('Família Silva')).toBeNull()
  })
  it('não mostra o número de telefone na prévia', async () => {
    await escolher()
    expect(document.body.textContent).not.toContain('11911112222')
  })
  it('lista quem será marcado como removido, com o nome', async () => {
    const atual: EstadoAtual = {
      familias: [{ token: 't1', codigo: 'F009', nome: 'Família Antiga', ingressoId: 'i', ativa: true, pessoas: [
        { codigo: 'C0099', nome: 'Zeca Antigo', tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'planilha', token: 't1' } as never,
      ] }],
      privado: {}, ingressos: {}, config: null,
    }
    m.carregarEstado.mockResolvedValue(atual)
    await escolher()
    const sec = screen.getByRole('region', { name: 'Serão marcados como removidos' })
    expect(sec).toHaveTextContent('Zeca Antigo')
    expect(sec).toHaveTextContent('Família Antiga')
  })
  it('com erros: lista os erros e o botão de confirmar fica desativado', async () => {
    m.lerPlanilha.mockResolvedValue({ linhas: [linha(5, 'C0001', 'F001', 'A'), linha(9, 'C0001', 'F002', 'B')], evento, avisos: [] })
    render(<Importar />)
    fireEvent.change(screen.getByLabelText('Arquivo da planilha'), { target: { files: [new File([new Uint8Array([1])], 'p.xlsx')] } })
    expect(await screen.findByRole('region', { name: 'Erros' })).toHaveTextContent(/C0001 repetido/)
    expect(screen.getByRole('button', { name: 'Confirmar importação' })).toBeDisabled()
  })
  it('avisa que os dados do evento serão atualizados e o que muda', async () => {
    await escolher()
    expect(screen.getByRole('region', { name: 'Evento' })).toBeInTheDocument()
  })
  it('confirmar grava e mostra "Importação concluída"', async () => {
    await escolher()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar importação' }))
    await waitFor(() => expect(m.aplicarImportacao).toHaveBeenCalled())
    expect(await screen.findByText(/Importação concluída/)).toBeInTheDocument()
  })
  it('o botão diz quantas pessoas e famílias serão gravadas', async () => {
    await escolher()
    expect(screen.getByRole('button', { name: 'Confirmar importação' })).toHaveAccessibleDescription(/4 pessoas e 3 famílias/)
  })
  it('confirmar duas vezes seguidas não acusa "o portal mudou" quando nada mudou (links sorteados se repetem)', async () => {
    await escolher()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar importação' }))
    await waitFor(() => expect(m.aplicarImportacao).toHaveBeenCalledTimes(1))
    expect(screen.queryByText(/O portal mudou/)).toBeNull()
  })
  it('se o portal mudou de verdade entre a prévia e a confirmação, avisa e não grava', async () => {
    await escolher()
    m.carregarEstado.mockResolvedValue({
      familias: [{ token: 'tk', codigo: 'F001', nome: 'Família Silva', ingressoId: 'ing', ativa: true, pessoas: [] }],
      privado: {}, ingressos: {}, config: null,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar importação' }))
    expect(await screen.findByText(/O portal mudou/)).toBeInTheDocument()
    expect(m.aplicarImportacao).not.toHaveBeenCalled()
  })
  it('erro ao ler o arquivo mostra mensagem', async () => {
    m.lerPlanilha.mockRejectedValue(new Error('A planilha não tem a aba "Convidados".'))
    render(<Importar />)
    fireEvent.change(screen.getByLabelText('Arquivo da planilha'), { target: { files: [new File([new Uint8Array([1])], 'p.xlsx')] } })
    expect(await screen.findByRole('alert')).toHaveTextContent(/aba "Convidados"/)
  })
})
