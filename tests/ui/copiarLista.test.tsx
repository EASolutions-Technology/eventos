import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const sessao = vi.hoisted(() => ({ atual: {} as any }))
const d = vi.hoisted(() => ({
  listarMeusEventos: vi.fn(),
  copiarListaDe: vi.fn(),
}))

vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))
vi.mock('../../src/data/migracao', () => ({ migrarCasamento: vi.fn() }))
vi.mock('../../src/data/eventos', () => ({
  listarMeusEventos: d.listarMeusEventos,
  evento: async () => null,
  criarEvento: vi.fn(),
  salvarCabecalhoEvento: vi.fn(),
  TIPOS_EVENTO: [],
}))
vi.mock('../../src/data/copia', () => ({ copiarListaDe: d.copiarListaDe }))

import CopiarLista from '../../src/paginas/painel/CopiarLista'

const NOIVO = 'alissonlp@gmail.com'

beforeEach(() => {
  vi.restoreAllMocks()
  sessao.atual = { estado: 'logado', email: NOIVO, papel: 'noivo' }
  d.listarMeusEventos.mockReset().mockResolvedValue([
    { id: 'casamento', titulo: 'Casamento Alisson e Thais', tipo: 'casamento', papel: 'noivo' },
    { id: 'helena-3-anos', titulo: 'Aniversário de 3 anos da Helena', tipo: 'aniversario', papel: 'noivo' },
    { id: 'so-portaria', titulo: 'Evento de portaria', tipo: 'outro', papel: 'portaria' },
  ])
  d.copiarListaDe.mockReset().mockResolvedValue({ copiadas: 2, puladas: ['Família Souza'], pessoas: 5 })
})

describe('Copiar lista de outro evento', () => {
  it('oferece só os eventos que você administra, sem o evento atual', async () => {
    render(<CopiarLista />)
    const select = await screen.findByLabelText('Copiar convidados de outro evento')
    const opcoes = Array.from((select as HTMLSelectElement).options).map((o) => o.textContent)
    expect(opcoes).toContain('Aniversário de 3 anos da Helena')
    expect(opcoes).not.toContain('Casamento Alisson e Thais')
    expect(opcoes).not.toContain('Evento de portaria')
  })

  it('copia depois de confirmar e mostra o resultado', async () => {
    render(<CopiarLista />)
    fireEvent.change(await screen.findByLabelText('Copiar convidados de outro evento'), { target: { value: 'helena-3-anos' } })
    fireEvent.click(screen.getByRole('button', { name: 'Copiar lista' }))
    const dialogo = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Copiar famílias' }))
    await waitFor(() => expect(d.copiarListaDe).toHaveBeenCalledWith('helena-3-anos'))
    expect(await screen.findByRole('status')).toHaveTextContent('2 famílias copiadas (5 pessoas).')
    expect(screen.getByRole('status')).toHaveTextContent('1 já existiam aqui e foram puladas.')
  })

  it('não copia se você cancelar a confirmação', async () => {
    render(<CopiarLista />)
    fireEvent.change(await screen.findByLabelText('Copiar convidados de outro evento'), { target: { value: 'helena-3-anos' } })
    fireEvent.click(screen.getByRole('button', { name: 'Copiar lista' }))
    const dialogo = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(d.copiarListaDe).not.toHaveBeenCalled()
  })

  it('mostra erro quando a cópia falha', async () => {
    d.copiarListaDe.mockRejectedValueOnce(new Error('falha'))
    render(<CopiarLista />)
    fireEvent.change(await screen.findByLabelText('Copiar convidados de outro evento'), { target: { value: 'helena-3-anos' } })
    fireEvent.click(screen.getByRole('button', { name: 'Copiar lista' }))
    const dialogo = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Copiar famílias' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível copiar')
  })

  it('não aparece se você não administra outro evento', async () => {
    d.listarMeusEventos.mockResolvedValue([{ id: 'casamento', titulo: 'Casamento', tipo: 'casamento', papel: 'noivo' }])
    const { container } = render(<CopiarLista />)
    await waitFor(() => expect(d.listarMeusEventos).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })
})
