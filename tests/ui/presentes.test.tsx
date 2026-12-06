import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FalhaSalvar } from '../../src/domain/erros'

const d = vi.hoisted(() => ({
  ouvirPresentes: vi.fn(),
  ouvirReservasDaFamilia: vi.fn(),
  ouvirReservasAdmin: vi.fn(),
  reservar: vi.fn(),
  salvarPresente: vi.fn(),
  definirAtivo: vi.fn(),
  marcarPago: vi.fn(),
  liberar: vi.fn(),
  liberarVaga: vi.fn(),
  ouvirConfigPublica: vi.fn(),
  ouvirFamilias: vi.fn(),
  emitirPresentes: (_: unknown) => {},
  emitirReservas: (_: unknown) => {},
  emitirConfig: (_: unknown) => {},
}))
const sessao = vi.hoisted(() => ({ atual: { estado: 'logado', email: 'n@t.com', papel: 'noivo' } as any }))

vi.mock('../../src/data/presentes', () => d)
vi.mock('../../src/data/convidado', () => ({ ouvirConfigPublica: d.ouvirConfigPublica }))
vi.mock('../../src/data/familias', () => ({ ouvirFamilias: d.ouvirFamilias }))
vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))

import Presentes from '../../src/paginas/convidado/Presentes'
import PresentesAdmin from '../../src/paginas/painel/PresentesAdmin'

const TOKEN = 'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cF0hJ'
const lista = [
  { id: 'p1', titulo: 'Liquidificador', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [], link: 'https://loja.com/liq' },
  { id: 'p2', titulo: 'Cota lua de mel', tipo: 'cota', quantidade: 3, valorCota: 100, ativo: true, ocupadas: [0] },
  { id: 'p3', titulo: 'Já levado', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [0] },
  { id: 'p4', titulo: 'Link ruim', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [], link: 'http://inseguro.com' },
]

function abrir() {
  return render(
    <MemoryRouter initialEntries={[`/c/${TOKEN}/presentes`]}>
      <Routes>
        <Route path="/c/:token/presentes" element={<Presentes />} />
      </Routes>
    </MemoryRouter>,
  )
}
const em = (fn: () => void) => act(fn)

beforeEach(() => {
  for (const f of [d.ouvirPresentes, d.ouvirReservasDaFamilia, d.ouvirReservasAdmin, d.reservar, d.salvarPresente, d.definirAtivo, d.marcarPago, d.liberar, d.liberarVaga, d.ouvirConfigPublica, d.ouvirFamilias]) f.mockReset()
  d.ouvirPresentes.mockImplementation((_o: unknown, cb: (x: unknown) => void) => { d.emitirPresentes = cb; return () => {} })
  d.ouvirReservasDaFamilia.mockImplementation((_t: string, cb: (x: unknown) => void) => { d.emitirReservas = cb; return () => {} })
  d.ouvirReservasAdmin.mockImplementation((cb: (x: unknown) => void) => { d.emitirReservas = cb; return () => {} })
  d.ouvirConfigPublica.mockImplementation((cb: (x: unknown) => void) => { d.emitirConfig = cb; return () => {} })
  d.ouvirFamilias.mockImplementation((cb: (x: unknown) => void) => { cb([{ token: TOKEN, codigo: 'F001', nome: 'Família Silva', pessoas: [], recusadas: [], resumo: {}, privadoDesatualizado: false }]); return () => {} })
  d.reservar.mockResolvedValue('ok')
  for (const f of [d.salvarPresente, d.definirAtivo, d.marcarPago, d.liberar]) f.mockResolvedValue(undefined)
  sessao.atual = { estado: 'logado', email: 'n@t.com', papel: 'noivo' }
})

describe('Presentes (convidado)', () => {
  it('lista os presentes com quantas vagas restam', () => {
    abrir()
    em(() => d.emitirPresentes(lista))
    expect(screen.getByText('Liquidificador')).toBeInTheDocument()
    const cota = screen.getByText('Cota lua de mel').closest('li')!
    expect(within(cota).getByText(/restam 2/)).toBeInTheDocument()
    const levado = screen.getByText('Já levado').closest('li')!
    expect(within(levado).getByText('Esgotado')).toBeInTheDocument()
    expect(within(levado).queryByRole('button', { name: 'Reservar' })).toBeNull()
  })
  it('reservar chama reservar com o nome e confirma', async () => {
    abrir()
    em(() => d.emitirPresentes(lista))
    fireEvent.change(screen.getByLabelText(/Seu nome/), { target: { value: '  Ana   Teste ' } })
    fireEvent.click(within(screen.getByText('Liquidificador').closest('li')!).getByRole('button', { name: 'Reservar' }))
    await waitFor(() => expect(d.reservar).toHaveBeenCalledWith(TOKEN, 'p1', 'Ana Teste'))
    expect(await screen.findByRole('status')).toHaveTextContent(/reservado/i)
  })
  it('sem nome não reserva', () => {
    abrir()
    em(() => d.emitirPresentes(lista))
    fireEvent.click(within(screen.getByText('Liquidificador').closest('li')!).getByRole('button', { name: 'Reservar' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/nome/i)
    expect(d.reservar).not.toHaveBeenCalled()
  })
  it('quem perde a corrida vê "Este presente acabou de ser reservado"', async () => {
    d.reservar.mockResolvedValue('esgotado')
    abrir()
    em(() => d.emitirPresentes(lista))
    fireEvent.change(screen.getByLabelText(/Seu nome/), { target: { value: 'Ana' } })
    fireEvent.click(within(screen.getByText('Liquidificador').closest('li')!).getByRole('button', { name: 'Reservar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Este presente acabou de ser reservado')
  })
  it('sem internet mostra "Não foi possível salvar"', async () => {
    d.reservar.mockRejectedValue(new FalhaSalvar('sem-internet'))
    abrir()
    em(() => d.emitirPresentes(lista))
    fireEvent.change(screen.getByLabelText(/Seu nome/), { target: { value: 'Ana' } })
    fireEvent.click(within(screen.getByText('Liquidificador').closest('li')!).getByRole('button', { name: 'Reservar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar. Tente novamente.')
  })
  it('sem pixChave o botão "Copiar Pix" não aparece; com pixChave aparece', () => {
    abrir()
    em(() => d.emitirPresentes(lista))
    em(() => d.emitirConfig({ mensagem: '' }))
    expect(screen.queryByRole('button', { name: 'Copiar Pix' })).toBeNull()
    em(() => d.emitirConfig({ mensagem: '', pixChave: 'chave-aleatoria', pixNome: 'Fulano' }))
    expect(screen.getAllByRole('button', { name: 'Copiar Pix' }).length).toBeGreaterThan(0)
  })
  it('link de loja só aparece se for https://', () => {
    abrir()
    em(() => d.emitirPresentes(lista))
    const ok = within(screen.getByText('Liquidificador').closest('li')!).getByRole('link', { name: /loja/i })
    expect(ok).toHaveAttribute('href', 'https://loja.com/liq')
    expect(ok).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(within(screen.getByText('Link ruim').closest('li')!).queryByRole('link')).toBeNull()
  })
  it('mostra as reservas da própria família, sem botão de cancelar', () => {
    abrir()
    em(() => d.emitirPresentes(lista))
    em(() => d.emitirReservas([{ id: 'p1_0', presenteId: 'p1', vaga: 0, nomeConvidado: 'Ana Teste', pago: false }]))
    const sec = screen.getByRole('region', { name: 'Suas reservas' })
    expect(within(sec).getByText(/Liquidificador/)).toBeInTheDocument()
    expect(within(sec).queryByRole('button')).toBeNull()
  })
  it('link com formato errado: mensagem e nenhuma consulta', () => {
    render(
      <MemoryRouter initialEntries={['/c/curto/presentes']}>
        <Routes><Route path="/c/:token/presentes" element={<Presentes />} /></Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('Este link não é válido. Peça um novo aos noivos.')).toBeInTheDocument()
    expect(d.ouvirPresentes).not.toHaveBeenCalled()
  })
})

describe('PresentesAdmin', () => {
  const todos = [...lista, { id: 'p5', titulo: 'Escondido', tipo: 'item', quantidade: 1, ativo: false, ocupadas: [] }]
  it('lista todos, inclusive inativos', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes(todos))
    expect(screen.getByText('Escondido')).toBeInTheDocument()
  })
  it('cria um presente válido', async () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([]))
    fireEvent.change(screen.getByLabelText('Nome do presente'), { target: { value: 'Jogo de panelas' } })
    fireEvent.change(screen.getByLabelText('Link da loja (https://)'), { target: { value: 'https://loja.com/p' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar presente' }))
    await waitFor(() =>
      expect(d.salvarPresente).toHaveBeenCalledWith({ titulo: 'Jogo de panelas', tipo: 'item', quantidade: 1, link: 'https://loja.com/p' }, undefined),
    )
  })
  it('recusa link http e quantidade inválida sem gravar', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([]))
    fireEvent.change(screen.getByLabelText('Nome do presente'), { target: { value: 'X' } })
    fireEvent.change(screen.getByLabelText('Link da loja (https://)'), { target: { value: 'http://x.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar presente' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/https/)
    expect(d.salvarPresente).not.toHaveBeenCalled()
  })
  it('ativa e desativa um presente', async () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes(todos))
    fireEvent.click(within(screen.getByText('Escondido').closest('li')!).getByRole('button', { name: 'Ativar' }))
    await waitFor(() => expect(d.definirAtivo).toHaveBeenCalledWith('p5', true))
  })
  it('mostra quem reservou, marca pago e libera', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes(todos))
    em(() => d.emitirReservas([{ token: TOKEN, id: 'p1_0', presenteId: 'p1', vaga: 0, nomeConvidado: 'Ana Teste', pago: false }]))
    const li = screen.getByText('Liquidificador').closest('li')!
    expect(li).toHaveTextContent('Ana Teste')
    expect(li).toHaveTextContent('Família Silva')
    fireEvent.click(within(li).getByRole('button', { name: 'Marcar como pago' }))
    await waitFor(() => expect(d.marcarPago).toHaveBeenCalledWith(TOKEN, 'p1_0', true))
    fireEvent.click(within(li).getByRole('button', { name: 'Liberar' }))
    await waitFor(() => expect(d.liberar).toHaveBeenCalledWith(TOKEN, 'p1_0'))
  })
  it('vaga ocupada sem reserva visível (órfã) pode ser liberada pelo noivo', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([{ id: 'p9', titulo: 'Órfão', tipo: 'cota', quantidade: 3, ativo: true, ocupadas: [1] }]))
    em(() => d.emitirReservas([]))
    const li = screen.getByText('Órfão').closest('li')!
    expect(li).toHaveTextContent(/sem reserva visível/)
    fireEvent.click(within(li).getByRole('button', { name: 'Liberar vaga' }))
    await waitFor(() => expect(d.liberarVaga).toHaveBeenCalledWith('p9', 1))
  })
  it('portaria não vê os presentes do painel', () => {
    sessao.atual = { estado: 'logado', email: 'p@t.com', papel: 'portaria' }
    render(<PresentesAdmin />)
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument()
  })
})
