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
  lerPix: vi.fn(),
  salvarPix: vi.fn(),
  emitirPresentes: (_: unknown) => {},
  emitirReservas: (_: unknown) => {},
  emitirConfig: (_: unknown) => {},
}))
const sessao = vi.hoisted(() => ({ atual: { estado: 'logado', email: 'n@t.com', papel: 'noivo' } as any }))

vi.mock('../../src/data/presentes', () => d)
vi.mock('../../src/data/convidado', () => ({ ouvirConfigPublica: d.ouvirConfigPublica }))
vi.mock('../../src/data/familias', () => ({ ouvirFamilias: d.ouvirFamilias }))
vi.mock('../../src/data/config', () => ({ lerPix: d.lerPix, salvarPix: d.salvarPix }))
vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))

import Presentes from '../../src/paginas/convidado/Presentes'
import PresentesAdmin from '../../src/paginas/painel/PresentesAdmin'

const TOKEN = 'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cF0hJ'
const lista = [
  { id: 'p1', titulo: 'Liquidificador', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [], link: 'https://loja.com/liq', valor: 199.9, imagem: 'https://http2.mlstatic.com/liq.webp' },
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
  for (const f of [d.ouvirPresentes, d.ouvirReservasDaFamilia, d.ouvirReservasAdmin, d.reservar, d.salvarPresente, d.definirAtivo, d.marcarPago, d.liberar, d.liberarVaga, d.ouvirConfigPublica, d.ouvirFamilias, d.lerPix, d.salvarPix]) f.mockReset()
  d.lerPix.mockResolvedValue({ pixChave: '', pixNome: '' })
  d.salvarPix.mockResolvedValue(undefined)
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
  it('cartão mostra a imagem, o valor em reais e o aviso de valor de referência', () => {
    const { container } = abrir()
    em(() => d.emitirPresentes(lista))
    const li = screen.getByText('Liquidificador').closest('li')!
    expect(li.querySelector('img')).toHaveAttribute('src', 'https://http2.mlstatic.com/liq.webp')
    expect(li.querySelector('img')).toHaveAttribute('loading', 'lazy')
    expect(li).toHaveTextContent(/R\$\s*199,90/)
    expect(li).toHaveTextContent(/valor de referência/i)
    expect(container.querySelector('img[src^="http:"]')).toBeNull()
  })
  it('imagem que falha ao carregar mostra um bloco "sem foto", nunca imagem quebrada', () => {
    abrir()
    em(() => d.emitirPresentes(lista))
    const li = screen.getByText('Liquidificador').closest('li')!
    fireEvent.error(li.querySelector('img')!)
    expect(li.querySelector('img')).toBeNull()
    expect(within(li).getByText(/foto indisponível/i)).toBeInTheDocument()
  })
  it('imagem de outro site é ignorada (só Mercado Livre)', () => {
    abrir()
    em(() => d.emitirPresentes([{ ...lista[0], id: 'px', titulo: 'Intruso', imagem: 'https://exemplo.com/a.jpg' }]))
    expect(screen.getByText('Intruso').closest('li')!.querySelector('img')).toBeNull()
  })
  it('cota mostra o valor da cota e o valor total de referência', () => {
    abrir()
    em(() => d.emitirPresentes([{ id: 'pc', titulo: 'Lua de mel', tipo: 'cota', quantidade: 5, valor: 1000, valorCota: 200, ativo: true, ocupadas: [] }]))
    const li = screen.getByText('Lua de mel').closest('li')!
    expect(li).toHaveTextContent(/Cota de R\$\s*200,00/)
    expect(li).toHaveTextContent(/total de referência R\$\s*1\.000,00/)
  })
  it('cota sem valor de cota mas com valor total diz que o valor é o total, não da cota', () => {
    abrir()
    em(() => d.emitirPresentes([{ id: 'pt', titulo: 'Viagem', tipo: 'cota', quantidade: 5, valor: 5000, ativo: true, ocupadas: [] }]))
    expect(screen.getByText('Viagem').closest('li')!.textContent).toMatch(/5\.000,00 · valor total de referência/)
  })
  it('botão da loja: "Ver no Mercado Livre" ou "Ver na loja", com rel seguro e nome acessível', () => {
    abrir()
    em(() => d.emitirPresentes([
      { ...lista[0], id: 'ml', titulo: 'Do ML', link: 'https://produto.mercadolivre.com.br/MLB-1' },
      { ...lista[0], id: 'am', titulo: 'Da Amazon', link: 'https://www.amazon.com.br/x' },
      { ...lista[0], id: 'sl', titulo: 'Sem link', link: undefined },
    ]))
    const ml = within(screen.getByText('Do ML').closest('li')!).getByRole('link')
    expect(ml).toHaveTextContent('Ver no Mercado Livre')
    expect(ml).toHaveAttribute('rel', 'noopener noreferrer')
    expect(ml).toHaveAttribute('aria-label', expect.stringContaining('Do ML'))
    expect(within(screen.getByText('Da Amazon').closest('li')!).getByRole('link')).toHaveTextContent('Ver na loja')
    expect(within(screen.getByText('Sem link').closest('li')!).queryByRole('link')).toBeNull()
  })
  it('link de loja só aparece se for https://', () => {
    abrir()
    em(() => d.emitirPresentes(lista))
    const ok = within(screen.getByText('Liquidificador').closest('li')!).getByRole('link', { name: /loja/i })
    expect(ok).toHaveAttribute('href', 'https://loja.com/liq')
    expect(ok).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(within(screen.getByText('Link ruim').closest('li')!).queryByRole('link')).toBeNull()
  })
  it('a foto também leva ao produto e o cartão mostra de qual loja é', () => {
    abrir()
    em(() => d.emitirPresentes(lista))
    const li = screen.getByText('Liquidificador').closest('li')!
    const foto = li.querySelector('img')!.closest('a')!
    expect(foto).toHaveAttribute('href', 'https://loja.com/liq')
    expect(foto).toHaveAttribute('target', '_blank')
    expect(foto).toHaveAttribute('rel', 'noopener noreferrer')
    expect(within(li).getByText('Loja: loja.com')).toBeInTheDocument()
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
  it('cartão da gestão mostra foto, valor e o link do anúncio', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes(todos))
    const li = screen.getByText('Liquidificador').closest('li')!
    expect(li.querySelector('img')).toHaveAttribute('src', 'https://http2.mlstatic.com/liq.webp')
    expect(li).toHaveTextContent(/R\$\s*199,90/)
    const anuncio = within(li).getByRole('link', { name: /anúncio de Liquidificador/ })
    expect(anuncio).toHaveAttribute('href', 'https://loja.com/liq')
    expect(anuncio).toHaveAttribute('rel', 'noopener noreferrer')
    expect(anuncio).toHaveTextContent('loja.com')
    expect(screen.getByText('Cota lua de mel').closest('li')).toHaveTextContent(/Cota de R\$\s*100,00/)
    expect(within(screen.getByText('Link ruim').closest('li')!).queryByRole('link')).toBeNull()
  })
  it('Pix: carrega, avisa chave pública e salva', async () => {
    d.lerPix.mockResolvedValue({ pixChave: 'chave-antiga', pixNome: 'Alisson' })
    render(<PresentesAdmin />)
    const chave = screen.getByLabelText('Chave Pix')
    await waitFor(() => expect(chave).toHaveValue('chave-antiga'))
    fireEvent.change(chave, { target: { value: '123.456.789-09' } })
    expect(screen.getByRole('note')).toHaveTextContent(/visível para qualquer pessoa/)
    fireEvent.change(chave, { target: { value: 'nova-chave-aleatoria' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar Pix' }))
    await waitFor(() => expect(d.salvarPix).toHaveBeenCalledWith({ pixChave: 'nova-chave-aleatoria', pixNome: 'Alisson' }))
    expect(await screen.findByText('Pix salvo.')).toHaveAttribute('role', 'status')
  })
  it('Pix: chave sem nome de quem recebe não pode ser salva', async () => {
    render(<PresentesAdmin />)
    await waitFor(() => expect(d.lerPix).toHaveBeenCalled())
    fireEvent.change(screen.getByLabelText('Chave Pix'), { target: { value: 'chave-aleatoria' } })
    expect(screen.getByRole('alert')).toHaveTextContent(/nome de quem recebe/)
    expect(screen.getByRole('button', { name: 'Salvar Pix' })).toBeDisabled()
  })
  it('"Ver como o convidado" mostra só os ativos, com Pix e loja, sem reservar de verdade', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes(todos))
    fireEvent.click(screen.getByRole('button', { name: 'Ver como o convidado' }))
    em(() => d.emitirConfig({ pixChave: 'chave-aleatoria', pixNome: 'Alisson' }))
    const previa = screen.getByRole('region', { name: 'Prévia do convidado' })
    expect(within(previa).queryByText('Escondido')).toBeNull()
    expect(within(previa).getByText(/1 presente desativado não aparece/)).toBeInTheDocument()
    expect(within(previa).getByText('chave-aleatoria')).toBeInTheDocument()
    expect(within(previa).getByRole('heading', { name: 'Liquidificador' })).toBeInTheDocument()
    expect(within(previa).getByRole('link', { name: /Liquidificador/ })).toHaveAttribute('href', 'https://loja.com/liq')
    expect(within(previa).getByText('restam 2 de 3')).toBeInTheDocument()
    const reservar = within(previa).getAllByRole('button', { name: 'Reservar' })
    expect(reservar.every((b) => b.hasAttribute('disabled'))).toBe(true)
    expect(screen.queryByLabelText('Nome do presente')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Gerenciar' }))
    expect(screen.getByLabelText('Nome do presente')).toBeInTheDocument()
  })
  it('prévia sem Pix avisa que o bloco não aparece para o convidado', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes(lista))
    fireEvent.click(screen.getByRole('button', { name: 'Ver como o convidado' }))
    em(() => d.emitirConfig(null))
    expect(screen.getByText(/Sem chave Pix/)).toBeInTheDocument()
  })
  it('cria um presente válido', async () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([]))
    fireEvent.change(screen.getByLabelText('Nome do presente'), { target: { value: 'Jogo de panelas' } })
    fireEvent.change(screen.getByLabelText('Link da loja (https://)'), { target: { value: 'https://produto.mercadolivre.com.br/p' } })
    fireEvent.change(screen.getByLabelText('Endereço da imagem'), { target: { value: 'https://http2.mlstatic.com/p.webp' } })
    fireEvent.change(screen.getByLabelText('Valor de referência (R$)'), { target: { value: '1.234,56' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar presente' }))
    await waitFor(() =>
      expect(d.salvarPresente).toHaveBeenCalledWith(
        { titulo: 'Jogo de panelas', tipo: 'item', quantidade: 1, valor: 1234.56, link: 'https://produto.mercadolivre.com.br/p', imagem: 'https://http2.mlstatic.com/p.webp' },
        undefined,
      ),
    )
  })
  it('presente novo sem imagem, link ou valor é recusado', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([]))
    fireEvent.change(screen.getByLabelText('Nome do presente'), { target: { value: 'Só o nome' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar presente' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/imagem/i)
    expect(d.salvarPresente).not.toHaveBeenCalled()
  })
  it('imagem que não é do Mercado Livre é recusada', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([]))
    fireEvent.change(screen.getByLabelText('Nome do presente'), { target: { value: 'X' } })
    fireEvent.change(screen.getByLabelText('Endereço da imagem'), { target: { value: 'https://exemplo.com/a.jpg' } })
    fireEvent.change(screen.getByLabelText('Link da loja (https://)'), { target: { value: 'https://meli.la/x' } })
    fireEvent.change(screen.getByLabelText('Valor de referência (R$)'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar presente' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Mercado Livre/)
    expect(d.salvarPresente).not.toHaveBeenCalled()
  })
  it('mostra a prévia da imagem quando o endereço é válido', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([]))
    expect(screen.queryByAltText('Prévia da imagem')).toBeNull()
    fireEvent.change(screen.getByLabelText('Endereço da imagem'), { target: { value: 'https://http2.mlstatic.com/p.webp' } })
    expect(screen.getByAltText('Prévia da imagem')).toHaveAttribute('src', 'https://http2.mlstatic.com/p.webp')
  })
  it('cota: sugere o valor da cota dividindo o valor total pela quantidade', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([]))
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'cota' } })
    fireEvent.change(screen.getByLabelText('Quantidade de cotas'), { target: { value: '4' } })
    fireEvent.change(screen.getByLabelText('Valor de referência (R$)'), { target: { value: '1000' } })
    expect(screen.getByLabelText('Valor da cota (R$)')).toHaveValue('250')
  })
  it('lista avisa o que falta em presentes antigos (sem foto, sem link)', () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([{ id: 'p8', titulo: 'Antigo', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [] }]))
    const li = screen.getByText('Antigo').closest('li')!
    expect(li).toHaveTextContent(/sem foto/i)
    expect(li).toHaveTextContent(/sem link/i)
  })
  it('editar um presente antigo não exige foto nem link', async () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([{ id: 'p8', titulo: 'Antigo', tipo: 'item', quantidade: 1, ativo: true, ocupadas: [] }]))
    fireEvent.click(within(screen.getByText('Antigo').closest('li')!).getByRole('button', { name: 'Editar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(d.salvarPresente).toHaveBeenCalled())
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
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes(todos))
    em(() => d.emitirReservas([{ token: TOKEN, id: 'p1_0', presenteId: 'p1', vaga: 0, nomeConvidado: 'Ana Teste', pago: false }]))
    const li = screen.getByText('Liquidificador').closest('li')!
    expect(li).toHaveTextContent('Ana Teste')
    expect(li).toHaveTextContent('Família Silva')
    fireEvent.click(within(li).getByRole('button', { name: 'Marcar como pago' }))
    await waitFor(() => expect(d.marcarPago).toHaveBeenCalledWith(TOKEN, 'p1_0', true))
    fireEvent.click(within(li).getByRole('button', { name: 'Liberar' }))
    const dialogo = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Liberar reserva' }))
    await waitFor(() => expect(d.liberar).toHaveBeenCalledWith(TOKEN, 'p1_0'))
  })
  it('vaga ocupada sem reserva visível (órfã) pode ser liberada pelo noivo', async () => {
    render(<PresentesAdmin />)
    em(() => d.emitirPresentes([{ id: 'p9', titulo: 'Órfão', tipo: 'cota', quantidade: 3, ativo: true, ocupadas: [1] }]))
    em(() => d.emitirReservas([]))
    const li = screen.getByText('Órfão').closest('li')!
    expect(li).toHaveTextContent(/sem reserva visível/)
    fireEvent.click(within(li).getByRole('button', { name: 'Liberar vaga' }))
    const dialogo = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Liberar vaga' }))
    await waitFor(() => expect(d.liberarVaga).toHaveBeenCalledWith('p9', 1))
  })
  it('portaria não vê os presentes do painel', () => {
    sessao.atual = { estado: 'logado', email: 'p@t.com', papel: 'portaria' }
    render(<PresentesAdmin />)
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument()
  })
})
