import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const d = vi.hoisted(() => ({
  ouvirPresentes: vi.fn(),
  ouvirReservasDaFamilia: vi.fn(),
  ouvirReservasAdmin: vi.fn(),
  ouvirConfigPublica: vi.fn(),
  ouvirFamilias: vi.fn(),
  lerPresentesEvento: vi.fn(),
  salvarPresentesEvento: vi.fn(),
  lerPix: vi.fn(),
  salvarPix: vi.fn(),
  emitirPresentes: (_: unknown) => {},
  emitirConfig: (_: unknown) => {},
}))
const sessao = vi.hoisted(() => ({ atual: { estado: 'logado', email: 'n@t.com', papel: 'noivo' } as any }))

vi.mock('../../src/data/presentes', () => ({
  ouvirPresentes: d.ouvirPresentes,
  ouvirReservasDaFamilia: d.ouvirReservasDaFamilia,
  ouvirReservasAdmin: d.ouvirReservasAdmin,
  reservar: vi.fn(),
  salvarPresente: vi.fn(),
  definirAtivo: vi.fn(),
  marcarPago: vi.fn(),
  liberar: vi.fn(),
  liberarVaga: vi.fn(),
}))
vi.mock('../../src/data/convidado', () => ({ ouvirConfigPublica: d.ouvirConfigPublica }))
vi.mock('../../src/data/familias', () => ({ ouvirFamilias: d.ouvirFamilias }))
vi.mock('../../src/data/config', () => ({ lerPix: d.lerPix, salvarPix: d.salvarPix }))
vi.mock('../../src/data/modoPresentes', () => ({ lerPresentesEvento: d.lerPresentesEvento, salvarPresentesEvento: d.salvarPresentesEvento }))
vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))

import Presentes from '../../src/paginas/convidado/Presentes'
import PresentesAdmin from '../../src/paginas/painel/PresentesAdmin'

const TOKEN = 'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cF0hJ'
const lista = [
  { id: 'p1', titulo: 'Bicicleta', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [], link: 'https://loja.com/bike', valor: 899 },
  { id: 'p2', titulo: 'Kit de pintura', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [] },
]

const emitir = (fn: () => void) => act(fn)

function abrirConvidado() {
  return render(
    <MemoryRouter initialEntries={[`/c/${TOKEN}/presentes`]}>
      <Routes>
        <Route path="/c/:token/presentes" element={<Presentes />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  for (const f of [d.ouvirPresentes, d.ouvirReservasDaFamilia, d.ouvirReservasAdmin, d.ouvirConfigPublica, d.ouvirFamilias, d.lerPresentesEvento, d.salvarPresentesEvento, d.lerPix, d.salvarPix]) f.mockReset()
  d.ouvirPresentes.mockImplementation((_o: unknown, cb: (x: unknown) => void) => { d.emitirPresentes = cb; return () => {} })
  d.ouvirReservasDaFamilia.mockImplementation((_t: string, cb: (x: unknown) => void) => { cb([]); return () => {} })
  d.ouvirReservasAdmin.mockImplementation((cb: (x: unknown) => void) => { cb([]); return () => {} })
  d.ouvirConfigPublica.mockImplementation((cb: (x: unknown) => void) => { d.emitirConfig = cb; return () => {} })
  d.ouvirFamilias.mockImplementation((cb: (x: unknown) => void) => { cb([]); return () => {} })
  d.lerPix.mockResolvedValue({ pixChave: '', pixNome: '' })
  d.salvarPix.mockResolvedValue(undefined)
  d.salvarPresentesEvento.mockResolvedValue(undefined)
  sessao.atual = { estado: 'logado', email: 'n@t.com', papel: 'noivo' }
})

describe('Presentes (convidado) no modo sugestões', () => {
  const sugestoes = { dataCivil: '2028-10-21', igrejaData: '2028-10-28T11:00:00-03:00', festaHora: '12:00', roteiro: [], mensagem: '', modoPresentes: 'sugestoes', pixChave: '11999990000', pixNome: 'Família', numeracaoRoupa: '4 anos', numeracaoCalcado: '20', numeracaoBrinquedos: '' }

  it('mostra sugestões e numeração, sem reservar, sem Pix e sem nome', () => {
    abrirConvidado()
    emitir(() => d.emitirConfig(sugestoes))
    emitir(() => d.emitirPresentes(lista))
    expect(screen.getByRole('heading', { name: 'O que ela poderia ganhar' })).toBeInTheDocument()
    expect(screen.getByText('Bicicleta')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reservar' })).toBeNull()
    expect(screen.queryByLabelText(/Seu nome/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Copiar Pix' })).toBeNull()
    expect(screen.queryByText('Suas reservas')).toBeNull()
    const numeracao = screen.getByRole('region', { name: 'Numeração' })
    expect(within(numeracao).getByText('4 anos')).toBeInTheDocument()
    expect(within(numeracao).getByText('20')).toBeInTheDocument()
    expect(within(numeracao).queryByText('Brinquedos')).toBeNull() // campo vazio não aparece
  })

  it('no modo reserva (ou sem modo gravado) o convidado ainda reserva', () => {
    abrirConvidado()
    emitir(() => d.emitirConfig({ ...sugestoes, modoPresentes: undefined }))
    emitir(() => d.emitirPresentes(lista))
    expect(screen.getByRole('heading', { name: 'Lista de presentes' })).toBeInTheDocument()
    expect(within(screen.getByText('Bicicleta').closest('li')!).getByRole('button', { name: 'Reservar' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Seu nome/)).toBeInTheDocument()
  })
})

describe('Modo e numeração (painel)', () => {
  it('carrega o modo atual e salva a numeração e o modo escolhidos', async () => {
    d.lerPresentesEvento.mockResolvedValue({ modo: 'reserva', numeracaoRoupa: '', numeracaoCalcado: '', numeracaoBrinquedos: '' })
    render(
      <MemoryRouter>
        <PresentesAdmin />
      </MemoryRouter>,
    )
    const select = await screen.findByLabelText('Como funciona a lista')
    expect(select).toHaveValue('reserva')
    fireEvent.change(select, { target: { value: 'sugestoes' } })
    fireEvent.change(screen.getByLabelText('Numeração de roupa'), { target: { value: '4 anos' } })
    fireEvent.change(screen.getByLabelText('Numeração de calçado'), { target: { value: '20' } })
    expect(screen.getByText(/Os convidados não veem o Pix/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar modo e numeração' }))
    await waitFor(() =>
      expect(d.salvarPresentesEvento).toHaveBeenCalledWith({
        modo: 'sugestoes',
        numeracaoRoupa: '4 anos',
        numeracaoCalcado: '20',
        numeracaoBrinquedos: '',
      }),
    )
    expect(await screen.findByText('Configuração salva.')).toBeInTheDocument()
  })

  it('numeração com mais de 60 caracteres bloqueia o salvar', async () => {
    d.lerPresentesEvento.mockResolvedValue({ modo: 'reserva', numeracaoRoupa: '', numeracaoCalcado: '', numeracaoBrinquedos: '' })
    render(
      <MemoryRouter>
        <PresentesAdmin />
      </MemoryRouter>,
    )
    fireEvent.change(await screen.findByLabelText('Numeração de brinquedos'), { target: { value: 'x'.repeat(61) } })
    expect(screen.getByRole('alert')).toHaveTextContent(/brinquedos.*60/)
    expect(screen.getByRole('button', { name: 'Salvar modo e numeração' })).toBeDisabled()
  })
})
