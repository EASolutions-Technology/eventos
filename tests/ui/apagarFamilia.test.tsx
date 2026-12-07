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

const familia = {
  token: 'tok1',
  codigo: 'F001',
  ingressoId: 'ing1',
  nome: 'Família Velha',
  pessoas: [{ codigo: 'C0001', nome: 'Ana', tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'painel' }],
}

function abrir(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <Routes>
        <Route path="/painel/convidados/nova" element={<CadastroFamilia />} />
        <Route path="/painel/convidados/:token" element={<CadastroFamilia />} />
        <Route path="/painel/convidados" element={<p>Lista de convidados</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  sessao.atual = { estado: 'logado', email: 'n@teste.com', papel: 'noivo' }
  for (const f of [c.carregarFamilia, c.salvarNovaFamilia, c.salvarEdicaoFamilia, c.apagarFamilia]) f.mockReset()
  c.salvarNovaFamilia.mockResolvedValue(undefined)
  c.salvarEdicaoFamilia.mockResolvedValue(undefined)
  c.apagarFamilia.mockResolvedValue(undefined)
  c.carregarFamilia.mockResolvedValue(familia)
})

describe('apagar família inteira', () => {
  it('não aparece ao cadastrar uma família nova', async () => {
    abrir('/painel/convidados/nova')
    await screen.findByRole('button', { name: 'Cadastrar família' })
    expect(screen.queryByRole('button', { name: 'Apagar família' })).toBeNull()
  })

  it('aparece na edição e, sem confirmar, não apaga nada', async () => {
    abrir('/painel/convidados/tok1')
    fireEvent.click(await screen.findByRole('button', { name: 'Apagar família' }))
    const dialogo = await screen.findByRole('alertdialog')
    expect(dialogo).toHaveTextContent('Apagar a família Família Velha?')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(c.apagarFamilia).not.toHaveBeenCalled()
  })

  it('confirmada, apaga a família com os dados carregados e volta à lista', async () => {
    abrir('/painel/convidados/tok1')
    fireEvent.click(await screen.findByRole('button', { name: 'Apagar família' }))
    const dialogo = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Apagar família' }))
    await waitFor(() => expect(c.apagarFamilia).toHaveBeenCalledTimes(1))
    expect(c.apagarFamilia.mock.calls[0][0]).toBe(familia)
    expect(await screen.findByText('Lista de convidados')).toBeInTheDocument()
  })

  it('se a família já entrou na festa, mostra o motivo e não sai da tela', async () => {
    c.apagarFamilia.mockRejectedValue(new c.FamiliaJaEntrou('Esta família já entrou na festa. Não dá para apagá-la por aqui.'))
    abrir('/painel/convidados/tok1')
    fireEvent.click(await screen.findByRole('button', { name: 'Apagar família' }))
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Apagar família' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Esta família já entrou na festa')
    expect(screen.getByLabelText('Nome da família')).toBeInTheDocument()
  })

  it('erro de conexão mostra mensagem genérica e permite tentar de novo', async () => {
    c.apagarFamilia.mockRejectedValueOnce(new Error('rede'))
    abrir('/painel/convidados/tok1')
    fireEvent.click(await screen.findByRole('button', { name: 'Apagar família' }))
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Apagar família' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível apagar')
    expect(screen.getByRole('button', { name: 'Apagar família' })).toBeEnabled()
  })
})
