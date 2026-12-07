import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const NOIVO = 'alissonlp@gmail.com'
const THAIS = 'tatinha121@gmail.com'
const sessao = vi.hoisted(() => ({ atual: {} as any }))
const d = vi.hoisted(() => ({
  listarMeusEventos: vi.fn(),
  listarAdministradores: vi.fn(),
  definirAdministrador: vi.fn(),
  retirarAdministrador: vi.fn(),
}))

vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))
vi.mock('../../src/data/migracao', () => ({ migrarCasamento: vi.fn() }))
vi.mock('../../src/data/eventos', () => ({
  listarMeusEventos: d.listarMeusEventos,
  evento: async () => null,
  criarEvento: vi.fn(),
  salvarCabecalhoEvento: vi.fn(),
  TIPOS_EVENTO: [],
  listarAdministradores: d.listarAdministradores,
  definirAdministrador: d.definirAdministrador,
  retirarAdministrador: d.retirarAdministrador,
}))

import Pessoas from '../../src/paginas/painel/Pessoas'

const EVENTOS = [
  { id: 'casamento', titulo: 'Casamento Alisson e Thais', tipo: 'casamento', papel: 'noivo' },
  { id: 'helena-3-anos', titulo: 'Aniversário de 3 anos da Helena', tipo: 'aniversario', papel: 'noivo' },
  { id: 'outra', titulo: 'Evento só de portaria', tipo: 'outro', papel: 'portaria' },
]

const ACESSOS: Record<string, { email: string; papel: string }[]> = {
  casamento: [
    { email: NOIVO, papel: 'noivo' },
    { email: THAIS, papel: 'noivo' },
  ],
  'helena-3-anos': [
    { email: NOIVO, papel: 'noivo' },
    { email: THAIS, papel: 'noivo' },
  ],
}

beforeEach(() => {
  vi.restoreAllMocks()
  ACESSOS.casamento = [
    { email: NOIVO, papel: 'noivo' },
    { email: THAIS, papel: 'noivo' },
  ]
  sessao.atual = { estado: 'logado', email: NOIVO, papel: 'noivo' }
  d.listarMeusEventos.mockReset().mockResolvedValue(EVENTOS)
  d.listarAdministradores.mockReset().mockImplementation(async (id: string) => ACESSOS[id] ?? [])
  d.definirAdministrador.mockReset().mockResolvedValue(undefined)
  d.retirarAdministrador.mockReset().mockResolvedValue(undefined)
})

describe('Pessoas e papéis por evento', () => {
  it('mostra uma linha por pessoa e uma coluna por evento que o usuário administra', async () => {
    render(<Pessoas />)
    const tabela = await screen.findByRole('table')
    expect(within(tabela).getByRole('columnheader', { name: 'Casamento Alisson e Thais' })).toBeInTheDocument()
    expect(within(tabela).getByRole('columnheader', { name: 'Aniversário de 3 anos da Helena' })).toBeInTheDocument()
    expect(within(tabela).queryByRole('columnheader', { name: 'Evento só de portaria' })).not.toBeInTheDocument()
    expect(within(tabela).getByRole('rowheader', { name: /alissonlp@gmail.com/ })).toBeInTheDocument()
    expect(within(tabela).getByRole('rowheader', { name: /tatinha121@gmail.com/ })).toBeInTheDocument()
  })

  it('troca o papel de uma pessoa em um evento', async () => {
    render(<Pessoas />)
    fireEvent.change(await screen.findByRole('combobox', { name: `Papel de ${THAIS} em Aniversário de 3 anos da Helena` }), {
      target: { value: 'portaria' },
    })
    await waitFor(() => expect(d.definirAdministrador).toHaveBeenCalledWith('helena-3-anos', THAIS, 'portaria'))
  })

  it('"Sem acesso" retira a pessoa do evento', async () => {
    render(<Pessoas />)
    fireEvent.change(await screen.findByRole('combobox', { name: `Papel de ${THAIS} em Aniversário de 3 anos da Helena` }), {
      target: { value: '' },
    })
    await waitFor(() => expect(d.retirarAdministrador).toHaveBeenCalledWith('helena-3-anos', THAIS))
  })

  it('não deixa tirar o último noivo de um evento', async () => {
    ACESSOS.casamento = [
      { email: NOIVO, papel: 'noivo' },
      { email: THAIS, papel: 'portaria' },
    ]
    render(<Pessoas />)
    fireEvent.change(await screen.findByRole('combobox', { name: `Papel de ${NOIVO} em Casamento Alisson e Thais` }), {
      target: { value: '' },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('pelo menos um noivo')
    expect(d.retirarAdministrador).not.toHaveBeenCalled()
  })

  it('adiciona uma pessoa com papel em um ou mais eventos', async () => {
    render(<Pessoas />)
    fireEvent.change(await screen.findByLabelText('E-mail da conta Google'), { target: { value: '  Convidada@Gmail.com ' } })
    fireEvent.change(screen.getByLabelText('Papel em Aniversário de 3 anos da Helena'), { target: { value: 'portaria' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar pessoa' }))
    await waitFor(() =>
      expect(d.definirAdministrador).toHaveBeenCalledWith('helena-3-anos', 'convidada@gmail.com', 'portaria'),
    )
    expect(d.definirAdministrador).toHaveBeenCalledTimes(1)
  })

  it('não salva pessoa sem nenhum evento escolhido', async () => {
    render(<Pessoas />)
    fireEvent.change(await screen.findByLabelText('E-mail da conta Google'), { target: { value: 'nova@x.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar pessoa' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Escolha o papel dela em pelo menos um evento.')
    expect(d.definirAdministrador).not.toHaveBeenCalled()
  })

  it('não salva e-mail inválido', async () => {
    render(<Pessoas />)
    fireEvent.change(await screen.findByLabelText('E-mail da conta Google'), { target: { value: 'sem-arroba' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar pessoa' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe um e-mail válido.')
    expect(d.definirAdministrador).not.toHaveBeenCalled()
  })
})
