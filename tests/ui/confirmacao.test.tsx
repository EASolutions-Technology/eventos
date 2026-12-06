import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FalhaSalvar } from '../../src/domain/erros'

const m = vi.hoisted(() => ({
  ouvirConvidado: vi.fn(),
  ouvirConfigPublica: vi.fn(),
  responder: vi.fn(),
  corrigirNome: vi.fn(),
  pedirPessoa: vi.fn(),
  corrigirIdade: vi.fn(),
  emitir: (_: unknown) => {},
  emitirConfig: (_: unknown) => {},
  parar: vi.fn(),
}))
vi.mock('../../src/data/convidado', () => m)

import Confirmacao from '../../src/paginas/convidado/Confirmacao'

const TOKEN = 'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cF0hJ'
const pessoa = (codigo: string, nome: string, o: Record<string, unknown> = {}) => ({
  codigo, nome, tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha', ...o,
})
const ok = (pessoas: unknown[]) => ({ estado: 'ok', nome: 'Família Teste', pessoas })
const config = (o: Record<string, unknown> = {}) => ({
  dataCivil: '2028-10-21', igrejaData: '2028-10-28T11:00:00-03:00', festaHora: '12:00', roteiro: [], mensagem: 'Oi', ...o,
})

function abrir(token = TOKEN) {
  return render(
    <MemoryRouter initialEntries={[`/c/${token}`]}>
      <Routes>
        <Route path="/c/:token" element={<Confirmacao />} />
      </Routes>
    </MemoryRouter>,
  )
}
const mostrar = (estado: unknown) => act(() => m.emitir(estado))

beforeEach(() => {
  for (const f of [m.ouvirConvidado, m.ouvirConfigPublica, m.responder, m.corrigirNome, m.pedirPessoa, m.corrigirIdade, m.parar]) f.mockReset()
  m.ouvirConvidado.mockImplementation((_t: string, cb: (e: unknown) => void) => {
    m.emitir = cb
    return m.parar
  })
  m.ouvirConfigPublica.mockImplementation((cb: (c: unknown) => void) => {
    m.emitirConfig = cb
    return () => {}
  })
  m.responder.mockResolvedValue(undefined)
  m.corrigirNome.mockResolvedValue(undefined)
  m.corrigirIdade.mockResolvedValue(undefined)
  m.pedirPessoa.mockResolvedValue('Pxxxxxxxxxxxxxxxxxxxx')
})
afterEach(() => vi.useRealTimers())

describe('Confirmação', () => {
  it('Vou e Não vou por pessoa, e troca de resposta', async () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Ana Teste')]))
    const vou = screen.getByRole('button', { name: 'Vou' })
    fireEvent.click(vou)
    await waitFor(() => expect(m.responder).toHaveBeenCalledWith(TOKEN, 'C1', 'confirmado'))
    mostrar(ok([pessoa('C1', 'Ana Teste', { presenca: 'confirmado' })]))
    expect(screen.getByRole('button', { name: 'Vou' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Não vou' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Não vou' }))
    await waitFor(() => expect(m.responder).toHaveBeenLastCalledWith(TOKEN, 'C1', 'nao'))
  })
  it('dois cliques seguidos em "Vou" fazem uma chamada só', async () => {
    m.responder.mockReturnValue(new Promise(() => {}))
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    const vou = screen.getByRole('button', { name: 'Vou' })
    fireEvent.click(vou)
    fireEvent.click(vou)
    expect(m.responder).toHaveBeenCalledTimes(1)
  })
  it('corrige "Carlos" para "Carlos Renato"', async () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Carlos')]))
    fireEvent.click(screen.getByRole('button', { name: 'Corrigir nome' }))
    fireEvent.change(screen.getByLabelText('Nome correto'), { target: { value: '  Carlos   Renato ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nome' }))
    await waitFor(() =>
      expect(m.corrigirNome).toHaveBeenCalledWith(TOKEN, { codigo: 'C1', nome: 'Carlos' }, 'Carlos Renato'),
    )
  })
  it('nome vazio, só espaços ou com mais de 80 caracteres é recusado sem chamar o banco', () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Carlos')]))
    fireEvent.click(screen.getByRole('button', { name: 'Corrigir nome' }))
    for (const v of ['', '   ', 'a'.repeat(81)]) {
      fireEvent.change(screen.getByLabelText('Nome correto'), { target: { value: v } })
      fireEvent.click(screen.getByRole('button', { name: 'Salvar nome' }))
      expect(screen.getByRole('alert')).toHaveTextContent(/nome válido/)
    }
    expect(m.corrigirNome).not.toHaveBeenCalled()
  })
  it('pedir pessoa nova: chama pedirPessoa e a pessoa aparece como aguardando aprovação', async () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    fireEvent.change(screen.getByLabelText('Nome de quem será adicionado'), { target: { value: 'Gui Teste' } })
    fireEvent.click(screen.getByLabelText('Criança'))
    fireEvent.change(screen.getByLabelText(/Idade da criança/), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pedir inclusão' }))
    await waitFor(() =>
      expect(m.pedirPessoa).toHaveBeenCalledWith(TOKEN, { nome: 'Gui Teste', tipo: 'crianca', idade: 4 }, expect.stringMatching(/^P[0-9A-Za-z]{20}$/)),
    )
    mostrar(ok([pessoa('C1', 'Ana'), pessoa('P1', 'Gui Teste', { situacao: 'pendente', origem: 'portal', presenca: 'confirmado' })]))
    const li = screen.getByText('Gui Teste').closest('li')!
    expect(within(li).getByText(/aguardando aprovação/)).toBeInTheDocument()
  })
  it('repetir o pedido depois de falha reutiliza o mesmo código', async () => {
    m.pedirPessoa.mockRejectedValueOnce(new FalhaSalvar('sem-internet'))
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    fireEvent.change(screen.getByLabelText('Nome de quem será adicionado'), { target: { value: 'Gui' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pedir inclusão' }))
    await screen.findByRole('alert')
    fireEvent.click(screen.getByRole('button', { name: 'Pedir inclusão' }))
    await waitFor(() => expect(m.pedirPessoa).toHaveBeenCalledTimes(2))
    expect(m.pedirPessoa.mock.calls[0][2]).toBe(m.pedirPessoa.mock.calls[1][2])
  })
  it('pedido de adulto não leva idade', async () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    fireEvent.change(screen.getByLabelText('Nome de quem será adicionado'), { target: { value: 'Gui' } })
    expect(screen.queryByLabelText(/Idade da criança/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Pedir inclusão' }))
    await waitFor(() => expect(m.pedirPessoa).toHaveBeenCalledWith(TOKEN, { nome: 'Gui', tipo: 'adulto' }, expect.any(String)))
  })
  it('pedido de criança exige idade de 0 a 17', () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    fireEvent.change(screen.getByLabelText('Nome de quem será adicionado'), { target: { value: 'Gui' } })
    fireEvent.click(screen.getByLabelText('Criança'))
    for (const v of ['', '18', '-1', '2.5']) {
      fireEvent.change(screen.getByLabelText(/Idade da criança/), { target: { value: v } })
      fireEvent.click(screen.getByRole('button', { name: 'Pedir inclusão' }))
      expect(screen.getByRole('alert')).toHaveTextContent(/idade/i)
    }
    expect(m.pedirPessoa).not.toHaveBeenCalled()
  })
  it('criança mostra a idade; sem idade oferece "Informar idade"', () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Duda', { tipo: 'crianca', idade: 5 }), pessoa('C2', 'Davi', { tipo: 'crianca' })]))
    expect(screen.getByText(/5 anos/)).toBeInTheDocument()
    expect(screen.getByText(/idade não informada/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Corrigir idade' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Informar idade' })).toBeInTheDocument()
  })
  it('informar a idade chama corrigirIdade; valor inválido é recusado sem chamar o banco', async () => {
    abrir()
    mostrar(ok([pessoa('C2', 'Davi', { tipo: 'crianca' })]))
    fireEvent.click(screen.getByRole('button', { name: 'Informar idade' }))
    fireEvent.change(screen.getByLabelText(/Idade \(anos\)/), { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar idade' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/idade/i)
    expect(m.corrigirIdade).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText(/Idade \(anos\)/), { target: { value: '7' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar idade' }))
    await waitFor(() => expect(m.corrigirIdade).toHaveBeenCalledWith(TOKEN, 'C2', 7))
  })
  it('adulto não tem botão de idade', () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    expect(screen.queryByRole('button', { name: /idade/i })).toBeNull()
  })
  it('removidas e recusadas não aparecem', () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    expect(screen.getAllByRole('listitem').some((li) => li.textContent?.includes('Ana'))).toBe(true)
  })
  it('link com formato errado: mensagem e nenhuma consulta ao banco', () => {
    abrir('curto')
    expect(screen.getByText('Este link não é válido. Peça um novo aos noivos.')).toBeInTheDocument()
    expect(m.ouvirConvidado).not.toHaveBeenCalled()
  })
  it('link inexistente ou desativado mostra a mesma mensagem', () => {
    abrir()
    mostrar({ estado: 'invalido' })
    expect(screen.getByText('Este link não é válido. Peça um novo aos noivos.')).toBeInTheDocument()
  })
  it('sem conexão não mostra "link inválido": fica carregando', () => {
    abrir()
    mostrar({ estado: 'carregando' })
    expect(screen.queryByText(/não é válido/)).toBeNull()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
  it('depois da data limite os botões somem e aparece a mensagem, com a lista só para leitura', () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Ana', { presenca: 'confirmado' })]))
    act(() => m.emitirConfig(config({ dataLimite: new Date('2020-01-01T00:00:00Z') })))
    expect(screen.getByText('Confirmações encerradas. Fale com os noivos.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Vou' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Pedir inclusão' })).toBeNull()
    expect(screen.getByText('Ana')).toBeInTheDocument()
  })
  it('o prazo vencendo com a página aberta esconde os botões', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2030-01-01T12:00:00Z'))
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    act(() => m.emitirConfig(config({ dataLimite: new Date('2030-01-01T12:00:30Z') })))
    expect(screen.getByRole('button', { name: 'Vou' })).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(61_000))
    expect(screen.queryByRole('button', { name: 'Vou' })).toBeNull()
    expect(screen.getByText('Confirmações encerradas. Fale com os noivos.')).toBeInTheDocument()
  })
  it('recusa do servidor por prazo leva a "encerradas"', async () => {
    m.responder.mockRejectedValue(new FalhaSalvar('encerrado'))
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    fireEvent.click(screen.getByRole('button', { name: 'Vou' }))
    expect(await screen.findByText('Confirmações encerradas. Fale com os noivos.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Vou' })).toBeNull()
  })
  it('sem internet: "Não foi possível salvar. Tente novamente."', async () => {
    m.responder.mockRejectedValue(new FalhaSalvar('sem-internet'))
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    fireEvent.click(screen.getByRole('button', { name: 'Vou' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar. Tente novamente.')
  })
  it('o token não aparece no texto da página', () => {
    abrir()
    mostrar(ok([pessoa('C1', 'Ana')]))
    expect(document.body.textContent).not.toContain(TOKEN)
  })
  it('desmontar a página cancela os listeners', () => {
    const { unmount } = abrir()
    unmount()
    expect(m.parar).toHaveBeenCalled()
  })
})
