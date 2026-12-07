import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ler = vi.hoisted(() => vi.fn())
const evento = vi.hoisted(() => vi.fn())

vi.mock('../../src/data/auth', () => ({
  usarSessao: () => ({ estado: 'logado', email: 'n@teste.com', papel: 'noivo' }),
  entrarComGoogle: vi.fn(),
  sair: vi.fn(),
}))
vi.mock('../../src/data/config', () => ({ lerEvento: ler, salvarEvento: vi.fn() }))
vi.mock('../../src/data/eventos', () => ({ evento }))

import Evento from '../../src/paginas/painel/Evento'

beforeEach(() => {
  ler.mockReset().mockResolvedValue({ mensagem: '', dataLimite: null, fotoDataUrl: null })
  evento.mockReset()
})

describe('Evento conforme o tipo', () => {
  it('festa de aniversário não mostra igreja nem horário do civil, e tira a menção à planilha', async () => {
    evento.mockResolvedValue({ titulo: 'Aniversário da Helena', tipo: 'aniversario', inicio: null })
    render(<Evento />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled())
    expect(screen.getByRole('heading', { name: 'Local do evento' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome da igreja')).toBeNull()
    expect(screen.queryByLabelText('Endereço da igreja')).toBeNull()
    expect(screen.queryByLabelText('Horário do civil')).toBeNull()
    expect(screen.queryByText(/planilha/)).toBeNull()
    expect(screen.getByLabelText('Nome do local da festa')).toBeInTheDocument()
  })
  it('casamento mantém igreja, horário do civil e a nota da planilha', async () => {
    evento.mockResolvedValue({ titulo: 'Casamento', tipo: 'casamento', inicio: null })
    render(<Evento />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled())
    expect(screen.getByRole('heading', { name: 'Locais e horários' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nome da igreja')).toBeInTheDocument()
    expect(screen.getByLabelText('Horário do civil')).toBeInTheDocument()
    expect(screen.getByText(/aba Portal da planilha/)).toBeInTheDocument()
  })
})
