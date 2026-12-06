import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const sessao = vi.hoisted(() => ({ atual: { estado: 'logado', email: 'n@t.com', papel: 'noivo' } as any }))
const cfg = vi.hoisted(() => ({ valor: undefined as unknown }))

vi.mock('../../src/data/auth', () => ({ usarSessao: () => sessao.atual, entrarComGoogle: vi.fn(), sair: vi.fn() }))
vi.mock('../../src/data/convidado', () => ({
  ouvirConfigPublica: (cb: (c: unknown) => void) => { cb(cfg.valor); return () => {} },
  ouvirConvidado: () => () => {},
}))
vi.mock('../../src/data/firebase', () => ({ db: {}, auth: {} }))

vi.mock('../../src/paginas/convidado/Confirmacao', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub Confirmacao') }
})
vi.mock('../../src/paginas/convidado/Presentes', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub Presentes') }
})
vi.mock('../../src/paginas/convidado/Ingresso', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub Ingresso') }
})
vi.mock('../../src/paginas/portaria/Portaria', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub Portaria') }
})
vi.mock('../../src/paginas/painel/Presenca', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub Presenca') }
})
vi.mock('../../src/paginas/painel/Convidados', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub Convidados') }
})
vi.mock('../../src/paginas/painel/Aprovacoes', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub Aprovacoes') }
})
vi.mock('../../src/paginas/painel/PresentesAdmin', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub PresentesAdmin') }
})
vi.mock('../../src/paginas/painel/Importar', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub Importar') }
})
vi.mock('../../src/paginas/painel/Evento', async () => {
  const { createElement } = await import('react')
  return { default: () => createElement('h1', null, 'stub Evento') }
})

import App from '../../src/App'

const TOKEN = 'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cF0hJ'
const ir = (hash: string) => { window.location.hash = hash }

beforeEach(() => {
  sessao.atual = { estado: 'logado', email: 'n@t.com', papel: 'noivo' }
  cfg.valor = { dataCivil: '2028-10-21', igrejaData: '2028-10-28T11:00:00-03:00', festaHora: '12:00', roteiro: [], mensagem: 'Oi' }
})

describe('rotas', () => {
  it.each([
    [`#/c/${TOKEN}`, 'stub Confirmacao'],
    [`#/c/${TOKEN}/presentes`, 'stub Presentes'],
    [`#/c/${TOKEN}/ingresso`, 'stub Ingresso'],
    ['#/portaria', 'stub Portaria'],
  ])('%s abre a página certa', async (hash, titulo) => {
    ir(hash)
    render(<App />)
    expect(await screen.findByRole('heading', { name: titulo })).toBeInTheDocument()
  })
  it.each([
    ['#/painel/presenca', 'stub Presenca'],
    ['#/painel/convidados', 'stub Convidados'],
    ['#/painel/aprovacoes', 'stub Aprovacoes'],
    ['#/painel/presentes', 'stub PresentesAdmin'],
    ['#/painel/importar', 'stub Importar'],
    ['#/painel/evento', 'stub Evento'],
  ])('%s (noivo) abre a tela do painel', async (hash, titulo) => {
    ir(hash)
    render(<App />)
    expect(await screen.findByRole('heading', { name: titulo })).toBeInTheDocument()
  })
  it('/painel sozinho vai para a Presença', async () => {
    ir('#/painel')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'stub Presenca' })).toBeInTheDocument()
  })
  it('/painel sem login pede entrada com Google', async () => {
    sessao.atual = { estado: 'deslogado' }
    ir('#/painel/presenca')
    render(<App />)
    expect(await screen.findByRole('button', { name: 'Entrar com Google' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'stub Presenca' })).toBeNull()
  })
  it('conta Google sem permissão vê "Acesso não autorizado" no painel', async () => {
    sessao.atual = { estado: 'logado', email: 'x@t.com', papel: null }
    ir('#/painel/presenca')
    render(<App />)
    expect(await screen.findByText('Acesso não autorizado')).toBeInTheDocument()
  })
  it('rota desconhecida mostra a página inicial', async () => {
    ir('#/qualquer-coisa')
    render(<App />)
    expect(await screen.findByText('Igreja a confirmar')).toBeInTheDocument()
  })
  it('página inicial sem config ainda mostra "Em breve", nunca tela em branco', async () => {
    cfg.valor = null
    ir('#/')
    render(<App />)
    expect(await screen.findByText(/Em breve/)).toBeInTheDocument()
  })
})
