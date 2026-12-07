import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const NOIVO = 'alissonlp@gmail.com'
const sessao = vi.hoisted(() => ({ atual: {} as any }))
const d = vi.hoisted(() => ({
  listarAdministradores: vi.fn(),
  definirAdministrador: vi.fn(),
  retirarAdministrador: vi.fn(),
}))

vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))
vi.mock('../../src/data/migracao', () => ({ migrarCasamento: vi.fn() }))
vi.mock('../../src/data/eventos', () => ({
  listarMeusEventos: async () => [],
  evento: async () => null,
  criarEvento: vi.fn(),
  salvarCabecalhoEvento: vi.fn(),
  TIPOS_EVENTO: [],
  listarAdministradores: d.listarAdministradores,
  definirAdministrador: d.definirAdministrador,
  retirarAdministrador: d.retirarAdministrador,
}))

import Administradores from '../../src/paginas/painel/Administradores'

const LISTA = [
  { email: NOIVO, papel: 'noivo' },
  { email: 'porta@x.com', papel: 'portaria' },
]

beforeEach(() => {
  vi.restoreAllMocks()
  sessao.atual = { estado: 'logado', email: NOIVO, papel: 'noivo' }
  d.listarAdministradores.mockReset().mockResolvedValue(LISTA)
  d.definirAdministrador.mockReset().mockResolvedValue(undefined)
  d.retirarAdministrador.mockReset().mockResolvedValue(undefined)
})

describe('Administradores do evento', () => {
  it('lista quem administra e marca a sua conta', async () => {
    render(<Administradores />)
    const lista = await screen.findByRole('list', { name: 'Quem administra este evento' })
    expect(within(lista).getByText(NOIVO)).toBeInTheDocument()
    expect(within(lista).getByText('porta@x.com')).toBeInTheDocument()
    expect(within(lista).getByText('· você')).toBeInTheDocument()
  })

  it('não retira o último noivo do evento e explica o motivo', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<Administradores />)
    fireEvent.click(await screen.findByRole('button', { name: `Retirar ${NOIVO}` }))
    expect(await screen.findByRole('alert')).toHaveTextContent('pelo menos um noivo')
    expect(d.retirarAdministrador).not.toHaveBeenCalled()
    expect(confirmar).not.toHaveBeenCalled()
  })

  it('retira a portaria depois de confirmar', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<Administradores />)
    fireEvent.click(await screen.findByRole('button', { name: 'Retirar porta@x.com' }))
    await waitFor(() => expect(d.retirarAdministrador).toHaveBeenCalledWith('casamento', 'porta@x.com'))
  })

  it('adiciona um noivo, com o e-mail normalizado', async () => {
    render(<Administradores />)
    fireEvent.change(await screen.findByLabelText('E-mail da conta Google'), { target: { value: '  Thais@Gmail.com ' } })
    fireEvent.change(screen.getByLabelText('Papel'), { target: { value: 'noivo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    await waitFor(() => expect(d.definirAdministrador).toHaveBeenCalledWith('casamento', 'thais@gmail.com', 'noivo'))
  })

  it('não adiciona e-mail inválido', async () => {
    render(<Administradores />)
    fireEvent.change(await screen.findByLabelText('E-mail da conta Google'), { target: { value: 'sem-arroba' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe um e-mail válido.')
    expect(d.definirAdministrador).not.toHaveBeenCalled()
  })
})
