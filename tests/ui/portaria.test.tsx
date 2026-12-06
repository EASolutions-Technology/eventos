import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { montarPortaria } from '../../src/domain/portaria'

const m = vi.hoisted(() => ({
  ouvirPortaria: vi.fn(),
  registrarEntrada: vi.fn(),
  corrigirEntrada: vi.fn(),
  emitir: (_: unknown, __?: boolean) => {},
  camera: { decodificar: (_: string) => {}, erro: null as null | Error, parar: vi.fn(), atraso: null as null | Promise<void>, aberturas: 0 },
}))
const sessao = vi.hoisted(() => ({ atual: { estado: 'logado', email: 'p@t.com', papel: 'portaria' } as any }))

vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))
vi.mock('../../src/data/eventos', () => ({ listarMeusEventos: async () => [], evento: async () => null, criarEvento: vi.fn(), salvarCabecalhoEvento: vi.fn(), TIPOS_EVENTO: [] }))
vi.mock('../../src/data/migracao', () => ({ migrarCasamento: vi.fn() }))
vi.mock('../../src/data/ingressos', () => ({
  ouvirPortaria: m.ouvirPortaria, registrarEntrada: m.registrarEntrada, corrigirEntrada: m.corrigirEntrada,
}))
vi.mock('@zxing/browser', () => ({
  BrowserQRCodeReader: class {
    async decodeFromConstraints(_c: unknown, _v: unknown, cb: (r: { getText: () => string } | undefined) => void) {
      m.camera.aberturas++
      if (m.camera.atraso) await m.camera.atraso
      if (m.camera.erro) throw m.camera.erro
      m.camera.decodificar = (t) => cb({ getText: () => t })
      return { stop: m.camera.parar }
    }
  },
}))

import Portaria from '../../src/paginas/portaria/Portaria'

const ID1 = 'ingressoSilva000000000000000001'.padEnd(32, '0').slice(0, 32)
const ID2 = 'ingressoErico000000000000000002'.padEnd(32, '0').slice(0, 32)
const fam = (token: string, codigo: string, nome: string, ingressoId: string) => ({ token, codigo, nome, ingressoId, ativa: true })
const pes = (token: string, codigo: string, nome: string, o: Record<string, unknown> = {}) =>
  ({ token, codigo, nome, tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'planilha', ...o }) as any
const itens = (entraram = 0) =>
  montarPortaria(
    [fam('t1', 'F001', 'Família Silva', ID1), fam('t2', 'F002', 'Família Érico', ID2)],
    [pes('t1', 'C1', 'Ana'), pes('t1', 'C2', 'Bia'), pes('t1', 'C3', 'Caio'), pes('t2', 'C4', 'Duda', { presenca: 'aguardando' })],
    { [ID1]: { token: 't1', nomeFamilia: 'Família Silva', mesa: 'Mesa 3', entraram }, [ID2]: { token: 't2', nomeFamilia: 'Família Érico', entraram: 0 } },
  )

beforeEach(() => {
  m.ouvirPortaria.mockReset().mockImplementation((cb: (x: unknown, y?: boolean) => void) => { m.emitir = cb; cb(itens(), true); return () => {} })
  m.registrarEntrada.mockReset().mockResolvedValue({ ok: true, restam: 0 })
  m.corrigirEntrada.mockReset().mockResolvedValue(undefined)
  m.camera.erro = null
  m.camera.atraso = null
  m.camera.aberturas = 0
  m.camera.parar.mockReset()
  sessao.atual = { estado: 'logado', email: 'p@t.com', papel: 'portaria' }
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
})

async function lerQR(texto: string) {
  render(<Portaria />)
  fireEvent.click(screen.getByRole('button', { name: 'Abrir câmera' }))
  await screen.findByRole('button', { name: 'Fechar câmera' })
  await act(async () => { m.camera.decodificar(texto) })
}

describe('Portaria', () => {
  it('QR válido mostra a família, a mesa, quantos podem entrar e registra a entrada', async () => {
    await lerQR(`AT1:${ID1}`)
    const cartao = await screen.findByRole('region', { name: 'Ingresso' })
    expect(cartao).toHaveTextContent('Família Silva')
    expect(cartao).toHaveTextContent('Mesa 3')
    expect(cartao).toHaveTextContent(/3 podem entrar/)
    fireEvent.click(within(cartao).getByRole('button', { name: 'Registrar entrada' }))
    await waitFor(() => expect(m.registrarEntrada).toHaveBeenCalledWith(ID1, 3))
  })
  it('permite registrar só parte do grupo', async () => {
    await lerQR(`AT1:${ID1}`)
    const cartao = await screen.findByRole('region', { name: 'Ingresso' })
    fireEvent.change(within(cartao).getByLabelText('Quantas pessoas entram agora'), { target: { value: '2' } })
    fireEvent.click(within(cartao).getByRole('button', { name: 'Registrar entrada' }))
    await waitFor(() => expect(m.registrarEntrada).toHaveBeenCalledWith(ID1, 2))
  })
  it('código sem o prefixo AT1: ou desconhecido: "Código não reconhecido"', async () => {
    await lerQR(ID1)
    expect(await screen.findByText('Código não reconhecido')).toBeInTheDocument()
    await act(async () => { m.camera.decodificar(`AT1:${'x'.repeat(32)}`) })
    expect(screen.getByText('Código não reconhecido')).toBeInTheDocument()
    expect(m.registrarEntrada).not.toHaveBeenCalled()
  })
  it('ingresso já usado avisa e não deixa registrar', async () => {
    m.ouvirPortaria.mockImplementation((cb: (x: unknown, y?: boolean) => void) => { m.emitir = cb; cb(itens(3), true); return () => {} })
    await lerQR(`AT1:${ID1}`)
    const cartao = await screen.findByRole('region', { name: 'Ingresso' })
    expect(cartao).toHaveTextContent(/já foi usado/)
    expect(within(cartao).queryByRole('button', { name: 'Registrar entrada' })).toBeNull()
  })
  it('família sem ninguém confirmado: nenhum entra', async () => {
    await lerQR(`AT1:${ID2}`)
    expect(await screen.findByText(/Ninguém confirmado/)).toBeInTheDocument()
  })
  it('a resposta mudar depois do QR muda o número mostrado', async () => {
    await lerQR(`AT1:${ID1}`)
    expect(await screen.findByText(/3 podem entrar/)).toBeInTheDocument()
    act(() => m.emitir(montarPortaria(
      [fam('t1', 'F001', 'Família Silva', ID1)],
      [pes('t1', 'C1', 'Ana'), pes('t1', 'C2', 'Bia', { presenca: 'nao' })],
      { [ID1]: { token: 't1', nomeFamilia: 'Família Silva', entraram: 0 } },
    ), true))
    await waitFor(() => expect(screen.getByText(/1 pode entrar/)).toBeInTheDocument())
  })
  it('registro recusado (outra portaria entrou antes) mostra quantos restam', async () => {
    m.registrarEntrada.mockResolvedValue({ ok: false, restam: 1 })
    await lerQR(`AT1:${ID1}`)
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar entrada' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/restam 1/)
  })
  it('falha de rede ao registrar mostra aviso', async () => {
    m.registrarEntrada.mockRejectedValue(new Error('x'))
    await lerQR(`AT1:${ID1}`)
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar entrada' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Não foi possível registrar/)
  })
  it('câmera bloqueada orienta a usar a busca por nome', async () => {
    const e = new Error('x')
    e.name = 'NotAllowedError'
    m.camera.erro = e
    render(<Portaria />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir câmera' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Câmera bloqueada/)
  })
  it('busca por nome (sem acento) abre o ingresso', async () => {
    render(<Portaria />)
    fireEvent.change(screen.getByLabelText('Buscar por nome'), { target: { value: 'erico' } })
    fireEvent.click(await screen.findByRole('button', { name: /Família Érico/ }))
    expect(await screen.findByRole('region', { name: 'Ingresso' })).toHaveTextContent('Família Érico')
  })
  it('sem internet mostra a faixa "Sem internet: use a lista impressa"', () => {
    render(<Portaria />)
    act(() => m.emitir(itens(), false)) // snapshot vindo do cache
    expect(screen.getByRole('status', { name: 'Conexão' })).toHaveTextContent('Sem internet: use a lista impressa')
  })
  it('correção de entrada e impressão só aparecem para os noivos', async () => {
    await lerQR(`AT1:${ID1}`)
    await screen.findByRole('region', { name: 'Ingresso' })
    expect(screen.queryByRole('button', { name: 'Corrigir entrada' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Imprimir lista da portaria' })).toBeNull()
  })
  it('noivo corrige a entrada e imprime a lista', async () => {
    sessao.atual = { estado: 'logado', email: 'n@t.com', papel: 'noivo' }
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => {})
    await lerQR(`AT1:${ID1}`)
    const cartao = await screen.findByRole('region', { name: 'Ingresso' })
    fireEvent.change(within(cartao).getByLabelText('Total que entrou'), { target: { value: '1' } })
    fireEvent.click(within(cartao).getByRole('button', { name: 'Corrigir entrada' }))
    await waitFor(() => expect(m.corrigirEntrada).toHaveBeenCalledWith(ID1, 1))
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir lista da portaria' }))
    expect(imprimir).toHaveBeenCalled()
  })
  it('usuário sem papel de portaria ou noivo não entra', () => {
    sessao.atual = { estado: 'logado', email: 'x@t.com', papel: null }
    render(<Portaria />)
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument()
  })
  it('sair da tela enquanto a câmera abre não deixa a câmera ligada', async () => {
    let liberar!: () => void
    m.camera.atraso = new Promise<void>((r) => (liberar = r))
    const { unmount } = render(<Portaria />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir câmera' }))
    unmount()
    await act(async () => { liberar() })
    await waitFor(() => expect(m.camera.parar).toHaveBeenCalled())
  })
  it('clique duplo em "Abrir câmera" abre uma câmera só', async () => {
    m.camera.atraso = new Promise<void>((r) => setTimeout(r, 30))
    render(<Portaria />)
    const b = screen.getByRole('button', { name: 'Abrir câmera' })
    fireEvent.click(b)
    fireEvent.click(b)
    await screen.findByRole('button', { name: 'Fechar câmera' })
    expect(m.camera.aberturas).toBe(1)
  })
  it('quantidade vazia pede para informar, sem chamar o banco', async () => {
    await lerQR(`AT1:${ID1}`)
    const cartao = await screen.findByRole('region', { name: 'Ingresso' })
    fireEvent.change(within(cartao).getByLabelText('Quantas pessoas entram agora'), { target: { value: '' } })
    fireEvent.click(within(cartao).getByRole('button', { name: 'Registrar entrada' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Informe quantas pessoas/)
    expect(m.registrarEntrada).not.toHaveBeenCalled()
  })
  it('QR lido antes da lista carregar pede para ler de novo, não "não reconhecido"', async () => {
    m.ouvirPortaria.mockImplementation(() => () => {}) // lista nunca chega
    await lerQR(`AT1:${ID1}`)
    expect(await screen.findByText(/Carregando a lista/)).toBeInTheDocument()
    expect(screen.queryByText('Código não reconhecido')).toBeNull()
  })
  it('a câmera é desligada ao sair da tela', async () => {
    const { unmount } = render(<Portaria />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir câmera' }))
    await screen.findByRole('button', { name: 'Fechar câmera' })
    unmount()
    expect(m.camera.parar).toHaveBeenCalled()
  })
})
