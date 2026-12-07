import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const sessao = vi.hoisted(() => ({ atual: {} as any }))
const m = vi.hoisted(() => ({ migrarCasamento: vi.fn() }))

vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))
vi.mock('../../src/data/migracao', () => ({ migrarCasamento: m.migrarCasamento }))
vi.mock('../../src/data/eventos', () => ({ listarMeusEventos: async () => [], evento: async () => null, criarEvento: vi.fn(), salvarCabecalhoEvento: vi.fn(), TIPOS_EVENTO: [] }))

import Acesso from '../../src/paginas/painel/Acesso'

beforeEach(() => {
  m.migrarCasamento.mockReset()
  sessao.atual = { estado: 'logado', email: 'noivo@teste.com', papel: null }
})

describe('acesso negado', () => {
  it('oferece migrar o casamento ao noivo que ainda não tem acesso', () => {
    render(<Acesso exigir="noivo"><p>conteúdo</p></Acesso>)
    expect(screen.getByRole('button', { name: 'Migrar o casamento' })).toBeInTheDocument()
    expect(screen.queryByText('conteúdo')).not.toBeInTheDocument()
  })

  it('não oferece migração para a portaria', () => {
    render(<Acesso exigir="portaria"><p>conteúdo</p></Acesso>)
    expect(screen.queryByRole('button', { name: 'Migrar o casamento' })).not.toBeInTheDocument()
  })

  it('mostra o erro se a migração for recusada (conta sem autorização)', async () => {
    m.migrarCasamento.mockRejectedValue(new Error('permission-denied'))
    render(<Acesso exigir="noivo"><p>conteúdo</p></Acesso>)
    fireEvent.click(screen.getByRole('button', { name: 'Migrar o casamento' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível migrar'))
    expect(m.migrarCasamento).toHaveBeenCalledWith('noivo@teste.com')
    expect(screen.getByRole('button', { name: 'Migrar o casamento' })).toBeEnabled()
  })
})
