import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { montarLista } from '../../src/domain/lista'

const sessao = vi.hoisted(() => ({ atual: { estado: 'logado', email: 'n@teste.com', papel: 'noivo' } as any }))
const f = vi.hoisted(() => ({ alterarPresenca: vi.fn(), decidir: vi.fn(), itens: [] as any[], cb: (_: unknown) => {} }))

vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))
vi.mock('../../src/data/eventos', () => ({ listarMeusEventos: async () => [], evento: async () => null, criarEvento: vi.fn(), salvarCabecalhoEvento: vi.fn(), TIPOS_EVENTO: [] }))
vi.mock('../../src/data/migracao', () => ({ migrarCasamento: vi.fn() }))
vi.mock('../../src/data/familias', () => ({
  ouvirFamilias: (cb: (x: unknown) => void) => {
    f.cb = cb
    cb(f.itens)
    return () => {}
  },
  alterarPresenca: f.alterarPresenca,
  decidir: f.decidir,
  trocarLink: vi.fn(),
}))

import Aprovacoes from '../../src/paginas/painel/Aprovacoes'
import Presenca from '../../src/paginas/painel/Presenca'

const pes = (token: string, codigo: string, nome: string, o: Record<string, unknown> = {}) =>
  ({ token, codigo, nome, tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha', ...o }) as any
const monta = (pessoas: any[]) =>
  montarLista([{ token: 't1', codigo: 'F001', nome: 'Família Silva', ativa: true }, { token: 't2', codigo: 'F002', nome: 'Beto', ativa: true }], pessoas, {})

beforeEach(() => {
  sessao.atual = { estado: 'logado', email: 'n@teste.com', papel: 'noivo' }
  f.alterarPresenca.mockReset().mockResolvedValue(undefined)
  f.decidir.mockReset().mockResolvedValue(undefined)
  f.itens = monta([
    pes('t1', 'C1', 'Ana', { presenca: 'confirmado', nome: 'Ana Maria', nomeAnterior: 'Ana' }),
    pes('t1', 'C2', 'Davi', { tipo: 'crianca', idade: 5, presenca: 'confirmado' }),
    pes('t1', 'C3', 'Eva', { tipo: 'crianca', presenca: 'confirmado' }),
    pes('t1', 'C4', 'Gui', { situacao: 'pendente', presenca: 'confirmado', origem: 'portal', tipo: 'crianca', idade: 3 }),
    pes('t2', 'C5', 'Beto Solo', { presenca: 'nao' }),
    pes('t2', 'C6', 'Rita', { situacao: 'recusada' }),
  ])
})

describe('Presença', () => {
  it('totais gerais', () => {
    render(<Presenca />)
    const topo = screen.getByRole('region', { name: 'Totais' })
    expect(topo).toHaveTextContent('Vão: 3 (1 adultos, 2 crianças)')
    expect(topo).toHaveTextContent('Não vão: 1')
    expect(topo).toHaveTextContent('Aguardando aprovação: 1')
    expect(topo).toHaveTextContent('1 criança sem idade informada')
  })
  it('mostra o nome anterior quando o convidado corrigiu', () => {
    render(<Presenca />)
    expect(screen.getByText(/antes: Ana/)).toBeInTheDocument()
  })
  it('mostra a idade das crianças e o resumo por família', () => {
    render(<Presenca />)
    expect(screen.getByText(/criança, 5 anos/)).toBeInTheDocument()
    expect(screen.getByText(/criança, idade não informada/)).toBeInTheDocument()
  })
  it('o noivo altera a resposta, inclusive voltar para sem resposta', async () => {
    render(<Presenca />)
    const li = screen.getByText('Ana Maria').closest('li')!
    expect(within(li).getByRole('button', { name: 'Vai' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(within(li).getByRole('button', { name: 'Sem resposta' }))
    await waitFor(() => expect(f.alterarPresenca).toHaveBeenCalledWith('t1', 'C1', 'aguardando'))
    fireEvent.click(within(li).getByRole('button', { name: 'Não vai' }))
    await waitFor(() => expect(f.alterarPresenca).toHaveBeenLastCalledWith('t1', 'C1', 'nao'))
  })
  it('pendentes aparecem sem botões de resposta e recusadas não aparecem', () => {
    render(<Presenca />)
    const gui = screen.getByText('Gui').closest('li')!
    expect(gui).toHaveTextContent('aguardando aprovação')
    expect(within(gui).queryByRole('button')).toBeNull()
    expect(screen.queryByText('Rita')).toBeNull()
  })
  it('falha ao salvar mostra mensagem', async () => {
    f.alterarPresenca.mockRejectedValue(new Error('x'))
    render(<Presenca />)
    fireEvent.click(within(screen.getByText('Ana Maria').closest('li')!).getByRole('button', { name: 'Não vai' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar. Tente novamente.')
  })
  it('busca por nome sem acento', () => {
    render(<Presenca />)
    fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }))
    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'beto' } })
    expect(screen.queryByText('Ana Maria')).toBeNull()
    expect(screen.getByText('Beto Solo')).toBeInTheDocument()
  })
  it('portaria vê "Acesso não autorizado"', () => {
    sessao.atual = { estado: 'logado', email: 'p@teste.com', papel: 'portaria' }
    render(<Presenca />)
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument()
  })
})

describe('Aprovações', () => {
  it('lista pendências com família, tipo, idade e o que o convidado escolheu', () => {
    render(<Aprovacoes />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Aprovações (1)')
    const li = screen.getByText('Gui').closest('li')!
    expect(li).toHaveTextContent('Família Silva')
    expect(li).toHaveTextContent('Criança, 3 anos')
    expect(li).toHaveTextContent('Escolheu: Vai')
  })
  it('aprovar chama decidir; recusar pede confirmação', async () => {
    render(<Aprovacoes />)
    const li = screen.getByText('Gui').closest('li')!
    fireEvent.click(within(li).getByRole('button', { name: 'Aprovar' }))
    await waitFor(() => expect(f.decidir).toHaveBeenCalledWith('t1', 'C4', 'aprovada'))
    fireEvent.click(within(li).getByRole('button', { name: 'Recusar' }))
    const cancelar = await screen.findByRole('alertdialog')
    fireEvent.click(within(cancelar).getByRole('button', { name: 'Cancelar' }))
    expect(f.decidir).toHaveBeenCalledTimes(1) // confirmação negada
    fireEvent.click(within(li).getByRole('button', { name: 'Recusar' }))
    const confirmar = await screen.findByRole('alertdialog')
    fireEvent.click(within(confirmar).getByRole('button', { name: 'Recusar pedido' }))
    await waitFor(() => expect(f.decidir).toHaveBeenLastCalledWith('t1', 'C4', 'recusada'))
  })
  it('recusadas ficam numa seção e podem ser aprovadas depois', async () => {
    render(<Aprovacoes />)
    const li = screen.getByText('Rita').closest('li')!
    fireEvent.click(within(li).getByRole('button', { name: 'Aprovar' }))
    await waitFor(() => expect(f.decidir).toHaveBeenCalledWith('t2', 'C6', 'aprovada'))
  })
  it('sem pendências mostra a mensagem e o contador acompanha novas emissões', () => {
    f.itens = monta([pes('t1', 'C1', 'Ana')])
    render(<Aprovacoes />)
    expect(screen.getByText('Nenhum pedido aguardando aprovação.')).toBeInTheDocument()
    f.cb(monta([pes('t1', 'C9', 'Novo', { situacao: 'pendente' })]))
    return waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Aprovações (1)'))
  })
  it('portaria não vê as aprovações', () => {
    sessao.atual = { estado: 'logado', email: 'p@teste.com', papel: 'portaria' }
    render(<Aprovacoes />)
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument()
  })
})
