import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const ler = vi.hoisted(() => vi.fn())
const salvar = vi.hoisted(() => vi.fn())

vi.mock('../../src/data/auth', () => ({
  usarSessao: () => ({ estado: 'logado', email: 'n@teste.com', papel: 'noivo' }),
  entrarComGoogle: vi.fn(),
  sair: vi.fn(),
}))
vi.mock('../../src/data/config', () => ({ lerEvento: ler, salvarEvento: salvar }))

import Evento from '../../src/paginas/painel/Evento'

describe('Evento', () => {
  it('Salvar fica desativado até os dados carregarem (não apaga a configuração)', async () => {
    let liberar!: (v: unknown) => void
    ler.mockReturnValue(new Promise((r) => (liberar = r)))
    render(<Evento />)
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
    liberar({ mensagem: 'Oi', pixChave: '', pixNome: '', dataLimite: null, fotoDataUrl: null })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled())
    expect(screen.getByLabelText('Mensagem para os convidados')).toHaveValue('Oi')
  })
  it('se a leitura falhar, Salvar continua desativado', async () => {
    ler.mockRejectedValue(new Error('x'))
    render(<Evento />)
    expect(await screen.findByText(/Não foi possível carregar/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
  })
  it('avisa quando a chave Pix parece CPF ou telefone', async () => {
    ler.mockResolvedValue({ mensagem: '', pixChave: '', pixNome: '', dataLimite: null, fotoDataUrl: null })
    render(<Evento />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled())
    fireEvent.change(screen.getByLabelText('Chave Pix'), { target: { value: '123.456.789-09' } })
    expect(screen.getByText(/visível para qualquer pessoa/)).toBeInTheDocument()
  })
})
