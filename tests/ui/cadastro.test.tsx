import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const sessao = vi.hoisted(() => ({ atual: { estado: 'logado', email: 'n@teste.com', papel: 'noivo' } as any }))
const c = vi.hoisted(() => ({
  carregarFamilia: vi.fn(),
  salvarNovaFamilia: vi.fn(),
  salvarEdicaoFamilia: vi.fn(),
  apagarFamilia: vi.fn(),
  FamiliaJaEntrou: class FamiliaJaEntrou extends Error {},
}))

vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))
vi.mock('../../src/data/cadastro', () => c)

import CadastroFamilia from '../../src/paginas/painel/CadastroFamilia'

const abrir = (rota: string) =>
  render(
    <MemoryRouter initialEntries={[rota]}>
      <Routes>
        <Route path="/painel/convidados/nova" element={<CadastroFamilia />} />
        <Route path="/painel/convidados/:token" element={<CadastroFamilia />} />
        <Route path="/painel/convidados" element={<p>Lista de convidados</p>} />
      </Routes>
    </MemoryRouter>,
  )

beforeEach(() => {
  sessao.atual = { estado: 'logado', email: 'n@teste.com', papel: 'noivo' }
  c.carregarFamilia.mockReset()
  c.salvarNovaFamilia.mockReset().mockResolvedValue(undefined)
  c.salvarEdicaoFamilia.mockReset().mockResolvedValue(undefined)
  c.apagarFamilia.mockReset().mockResolvedValue(undefined)
})

describe('cadastro de convidado', () => {
  it('não grava sem o nome da família e mostra o erro', async () => {
    abrir('/painel/convidados/nova')
    fireEvent.click(await screen.findByRole('button', { name: 'Cadastrar família' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe o nome da família.')
    expect(c.salvarNovaFamilia).not.toHaveBeenCalled()
  })

  it('cadastra família com adulto e criança, com a idade escolhida', async () => {
    abrir('/painel/convidados/nova')
    fireEvent.change(await screen.findByLabelText('Nome da família'), { target: { value: 'Família Silva' } })
    fireEvent.change(screen.getByLabelText('Nome da pessoa 1'), { target: { value: 'Ana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar pessoa' }))
    fireEvent.change(screen.getByLabelText('Nome da pessoa 2'), { target: { value: 'Helena' } })
    fireEvent.change(screen.getAllByLabelText('Tipo')[1], { target: { value: 'crianca' } })
    fireEvent.change(screen.getByLabelText('Idade'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar família' }))

    await waitFor(() => expect(c.salvarNovaFamilia).toHaveBeenCalledTimes(1))
    expect(c.salvarNovaFamilia.mock.calls[0][0]).toEqual({
      nome: 'Família Silva',
      telefone: undefined,
      convidadoDe: undefined,
      pessoas: [
        { nome: 'Ana', tipo: 'adulto' },
        { nome: 'Helena', tipo: 'crianca', idade: 2 },
      ],
    })
  })

  it('criança sem idade informada não grava idade', async () => {
    abrir('/painel/convidados/nova')
    fireEvent.change(await screen.findByLabelText('Nome da família'), { target: { value: 'Família X' } })
    fireEvent.change(screen.getByLabelText('Nome da pessoa 1'), { target: { value: 'Bia' } })
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'crianca' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar família' }))
    await waitFor(() => expect(c.salvarNovaFamilia).toHaveBeenCalledTimes(1))
    expect(c.salvarNovaFamilia.mock.calls[0][0].pessoas[0]).toEqual({ nome: 'Bia', tipo: 'crianca' })
  })

  it('edição carrega a família e grava pelo caminho de edição', async () => {
    const atual = {
      token: 'tok1',
      codigo: 'F001',
      ingressoId: 'ing1',
      nome: 'Família Velha',
      telefone: '(14) 99999-0000',
      pessoas: [{ codigo: 'C0001', nome: 'Ana', tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'painel' }],
    }
    c.carregarFamilia.mockResolvedValue(atual)
    abrir('/painel/convidados/tok1')

    const nome = await screen.findByLabelText('Nome da família')
    expect(nome).toHaveValue('Família Velha')
    expect(screen.getByLabelText('Telefone (WhatsApp), se tiver')).toHaveValue('(14) 99999-0000')
    fireEvent.change(nome, { target: { value: 'Família Nova' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(c.salvarEdicaoFamilia).toHaveBeenCalledTimes(1))
    expect(c.salvarEdicaoFamilia.mock.calls[0][0]).toBe(atual)
    expect(c.salvarEdicaoFamilia.mock.calls[0][1]).toMatchObject({
      nome: 'Família Nova',
      pessoas: [{ codigo: 'C0001', nome: 'Ana', tipo: 'adulto' }],
    })
  })

  it('família que não existe (link trocado) avisa, em vez de abrir um formulário vazio', async () => {
    c.carregarFamilia.mockResolvedValue(null)
    abrir('/painel/convidados/naoexiste')
    expect(await screen.findByRole('alert')).toHaveTextContent('Família não encontrada')
  })

  it('remover pessoa existente pede confirmação em modal da aplicação', async () => {
    c.carregarFamilia.mockResolvedValue({
      token: 'tok1',
      codigo: 'F001',
      ingressoId: 'ing1',
      nome: 'Família Velha',
      pessoas: [
        { codigo: 'C0001', nome: 'Ana', tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'painel' },
        { codigo: 'C0002', nome: 'Roberta', tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'painel' },
      ],
    })
    abrir('/painel/convidados/tok1')
    expect(await screen.findByLabelText('Nome da pessoa 2')).toHaveValue('Roberta')

    fireEvent.click(screen.getAllByRole('button', { name: 'Remover' })[1])
    const dialogo = await screen.findByRole('alertdialog')
    expect(dialogo).toHaveTextContent('Remover Roberta?')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(screen.getByLabelText('Nome da pessoa 2')).toHaveValue('Roberta')

    fireEvent.click(screen.getAllByRole('button', { name: 'Remover' })[1])
    const dialogo2 = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialogo2).getByRole('button', { name: 'Remover pessoa' }))
    await waitFor(() => expect(screen.queryByLabelText('Nome da pessoa 2')).toBeNull())
  })
})
