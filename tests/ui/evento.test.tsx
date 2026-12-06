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
  it('edita os locais (igreja, festa) e o horário do civil, e grava junto com o resto', async () => {
    ler.mockResolvedValue({ mensagem: 'Oi', pixChave: '', pixNome: '', dataLimite: null, fotoDataUrl: null, igrejaNome: 'Igreja Antiga' })
    salvar.mockReset().mockResolvedValue(undefined)
    render(<Evento />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled())
    expect(screen.getByLabelText('Nome da igreja')).toHaveValue('Igreja Antiga')
    fireEvent.change(screen.getByLabelText('Nome da igreja'), { target: { value: 'Igreja Teste' } })
    fireEvent.change(screen.getByLabelText('Endereço da igreja'), { target: { value: 'Rua A, 1' } })
    fireEvent.change(screen.getByLabelText('Nome do local da festa'), { target: { value: 'Salão Teste' } })
    fireEvent.change(screen.getByLabelText('Endereço da festa'), { target: { value: 'Rua B, 2' } })
    fireEvent.change(screen.getByLabelText('Horário do civil'), { target: { value: '09:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(salvar).toHaveBeenCalled())
    expect(salvar.mock.calls[0][0]).toMatchObject({
      igrejaNome: 'Igreja Teste', igrejaEndereco: 'Rua A, 1', festaLocal: 'Salão Teste', festaEndereco: 'Rua B, 2', horaCivil: '09:30',
    })
  })
  it('horário do civil inválido não deixa salvar', async () => {
    ler.mockResolvedValue({ mensagem: '', pixChave: '', pixNome: '', dataLimite: null, fotoDataUrl: null })
    render(<Evento />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled())
    fireEvent.change(screen.getByLabelText('Horário do civil'), { target: { value: '25:99' } })
    expect(screen.getByRole('alert')).toHaveTextContent(/horário/i)
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
  })
})
