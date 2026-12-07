import { act, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  ouvirConvidado: vi.fn(),
  toDataURL: vi.fn(),
  emitir: (_: unknown) => {},
}))
vi.mock('../../src/data/convidado', () => ({
  ouvirConvidado: m.ouvirConvidado,
  // sem configuração: o ingresso cai no cabeçalho do casamento original
  ouvirConfigPublica: (cb: (c: unknown) => void) => { cb(null); return () => {} },
}))
vi.mock('qrcode', () => ({ toDataURL: m.toDataURL, default: { toDataURL: m.toDataURL } }))

import Ingresso from '../../src/paginas/convidado/Ingresso'

const TOKEN = 'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cF0hJ'
const ING = 'ingressoInventado000000000000001'
const pes = (codigo: string, nome: string, o: Record<string, unknown> = {}) =>
  ({ codigo, nome, tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'planilha', ...o }) as any
const ok = (pessoas: unknown[]) => ({ estado: 'ok', nome: 'Família Teste', ingressoId: ING, pessoas })

function abrir(token = TOKEN) {
  return render(
    <MemoryRouter initialEntries={[`/c/${token}/ingresso`]}>
      <Routes><Route path="/c/:token/ingresso" element={<Ingresso />} /></Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  m.ouvirConvidado.mockReset().mockImplementation((_t: string, cb: (e: unknown) => void) => { m.emitir = cb; return () => {} })
  m.toDataURL.mockReset().mockResolvedValue('data:image/png;base64,AAAA')
})

describe('Ingresso (convidado)', () => {
  it('com pessoas confirmadas e aprovadas mostra o QR com o código AT1:<id>, a família e o número', async () => {
    abrir()
    act(() => m.emitir(ok([pes('C1', 'Ana'), pes('C2', 'Bia'), pes('C3', 'Caio', { presenca: 'nao' })])))
    const img = await screen.findByRole('img', { name: /QR/ })
    expect(img).toHaveAttribute('src', 'data:image/png;base64,AAAA')
    expect(m.toDataURL).toHaveBeenCalledWith(`AT1:${ING}`, expect.anything())
    expect(screen.getByText('Família Teste')).toBeInTheDocument()
    expect(screen.getByText(/2 pessoas/)).toBeInTheDocument()
  })
  it('o texto do QR não leva o token nem dados pessoais', async () => {
    abrir()
    act(() => m.emitir(ok([pes('C1', 'Ana')])))
    await screen.findByRole('img', { name: /QR/ })
    const texto = m.toDataURL.mock.calls[0][0] as string
    expect(texto).not.toContain(TOKEN)
    expect(texto).not.toMatch(/Ana|Família/)
  })
  it('sem ninguém confirmado não mostra QR e convida a confirmar', () => {
    abrir()
    act(() => m.emitir(ok([pes('C1', 'Ana', { presenca: 'aguardando' }), pes('C2', 'Bia', { situacao: 'pendente' })])))
    expect(screen.queryByRole('img', { name: /QR/ })).toBeNull()
    expect(screen.getByText(/Confirme a presença/)).toBeInTheDocument()
    expect(m.toDataURL).not.toHaveBeenCalled()
  })
  it('se a resposta muda, o número mostrado muda', async () => {
    abrir()
    act(() => m.emitir(ok([pes('C1', 'Ana'), pes('C2', 'Bia')])))
    expect(await screen.findByText(/2 pessoas/)).toBeInTheDocument()
    act(() => m.emitir(ok([pes('C1', 'Ana'), pes('C2', 'Bia', { presenca: 'nao' })])))
    await waitFor(() => expect(screen.getByText(/1 pessoa\b/)).toBeInTheDocument())
  })
  it('link inválido mostra a mensagem', () => {
    abrir()
    act(() => m.emitir({ estado: 'invalido' }))
    expect(screen.getByText('Este link não é válido. Peça um novo aos noivos.')).toBeInTheDocument()
  })
  it('link com formato errado não consulta o banco', () => {
    abrir('curto')
    expect(m.ouvirConvidado).not.toHaveBeenCalled()
  })
})
