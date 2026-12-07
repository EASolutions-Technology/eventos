import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { montarLista } from '../../src/domain/lista'

const sessao = vi.hoisted(() => ({ atual: { estado: 'logado', email: 'noivo@teste.com', papel: 'noivo' } as any }))
const trocar = vi.hoisted(() => vi.fn())

vi.mock('../../src/data/auth', () => ({
  usarSessao: () => sessao.atual,
  entrarComGoogle: vi.fn(),
  sair: vi.fn(),
}))

const TOK = (n: number) => `tok${String(n).padStart(29, '0')}`
const fam = (n: number, nome: string) => ({ token: TOK(n), codigo: `F00${n}`, nome, ativa: true })
const itens = montarLista(
  [fam(1, 'Fábio'), fam(2, 'Érico'), fam(3, 'Edu')],
  [{ token: TOK(1), codigo: 'C1', nome: 'Duda', tipo: 'crianca', idade: 5, presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha' } as any],
  { F001: { token: TOK(1), telefone: '(14) 99999-0000' }, F002: { token: TOK(2) } },
)

vi.mock('../../src/data/familias', () => ({
  ouvirFamilias: (cb: (x: unknown) => void) => {
    cb(itens)
    return () => {}
  },
  trocarLink: trocar,
}))

import Convidados from '../../src/paginas/painel/Convidados'

beforeEach(() => {
  sessao.atual = { estado: 'logado', email: 'noivo@teste.com', papel: 'noivo' }
  trocar.mockReset()
})

describe('Convidados', () => {
  it('lista em ordem alfabética: Érico entre Edu e Fábio', () => {
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    const nomes = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(nomes).toEqual(['Edu', 'Érico', 'Fábio'])
  })
  it('busca ignora acentos', () => {
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }))
    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'erico' } })
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Érico'])
  })
  it('filtros começam recolhidos; recolher de novo mantém o filtro e mostra quantos estão ativos', () => {
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    const alternar = screen.getByRole('button', { name: /^Filtros/ })
    expect(alternar).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('Buscar')).toBeNull()
    fireEvent.click(alternar)
    expect(alternar).toHaveAttribute('aria-expanded', 'true')
    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'erico' } })
    fireEvent.click(alternar)
    expect(screen.queryByLabelText('Buscar')).toBeNull()
    expect(alternar).toHaveTextContent('1 ativo')
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Érico'])
  })
  it('WhatsApp com telefone vai para o número; sem telefone abre sem destinatário', () => {
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    const botoes = screen.getAllByRole('link', { name: /WhatsApp/ })
    const hrefs = botoes.map((b) => b.getAttribute('href'))
    expect(hrefs.some((h) => h!.startsWith('https://wa.me/5514999990000?text='))).toBe(true)
    expect(hrefs.some((h) => h!.startsWith('https://wa.me/?text='))).toBe(true)
  })
  it('mostra a idade das crianças da família', () => {
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    expect(screen.getByText(/Duda \(5 anos\)/)).toBeInTheDocument()
  })
  it('o telefone não aparece escrito na tela', () => {
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    expect(document.body.textContent).not.toMatch(/99999/)
  })
  it('trocar link pede confirmação, chama trocarLink e mostra o novo link', async () => {
    trocar.mockResolvedValue('N'.repeat(32))
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    const cartao = screen.getByRole('heading', { name: 'Edu' }).closest('li')!
    fireEvent.click(within(cartao).getByRole('button', { name: 'Trocar link' }))
    const dialogo = await screen.findByRole('alertdialog')
    expect(dialogo).toHaveTextContent(/Gerar novo link para Edu/)
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Gerar novo link' }))
    await waitFor(() => expect(trocar).toHaveBeenCalledWith(TOK(3)))
    expect(await within(cartao).findByText(/#\/c\/N{32}/)).toBeInTheDocument()
  })
  it('falha ao trocar mostra mensagem', async () => {
    trocar.mockRejectedValue(new Error('x'))
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    fireEvent.click(screen.getAllByRole('button', { name: 'Trocar link' })[0])
    const dialogo = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Gerar novo link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Não foi possível trocar/)
  })
  it('usuário Google não autorizado vê "Acesso não autorizado"', () => {
    sessao.atual = { estado: 'logado', email: 'intruso@teste.com', papel: null }
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument()
    expect(screen.queryByLabelText('Buscar')).toBeNull()
  })
  it('portaria não vê a lista de convidados', () => {
    sessao.atual = { estado: 'logado', email: 'porta@teste.com', papel: 'portaria' }
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument()
  })
  it('sem login mostra o botão de entrar', () => {
    sessao.atual = { estado: 'deslogado' }
    render(<MemoryRouter><Convidados /></MemoryRouter>)
    expect(screen.getByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument()
  })
})
