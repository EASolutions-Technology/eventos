import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ErroGeral from '../../src/ErroGeral'

function Quebra(): never {
  throw new Error('falha de teste')
}

describe('ErroGeral', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))
  afterEach(() => vi.restoreAllMocks())

  it('mostra os filhos quando nada quebra', () => {
    render(<ErroGeral><p>tudo certo</p></ErroGeral>)
    expect(screen.getByText('tudo certo')).toBeInTheDocument()
  })
  it('quando uma tela quebra, mostra mensagem e botão de recarregar, nunca tela em branco', () => {
    render(<ErroGeral><Quebra /></ErroGeral>)
    expect(screen.getByRole('alert')).toHaveTextContent(/Algo deu errado/)
    expect(screen.getByRole('button', { name: 'Recarregar a página' })).toBeInTheDocument()
  })
  it('a mensagem não mostra o texto técnico do erro', () => {
    render(<ErroGeral><Quebra /></ErroGeral>)
    expect(document.body.textContent).not.toContain('falha de teste')
  })
  it('o botão recarrega a página', () => {
    const recarregar = vi.fn()
    render(<ErroGeral aoRecarregar={recarregar}><Quebra /></ErroGeral>)
    fireEvent.click(screen.getByRole('button', { name: 'Recarregar a página' }))
    expect(recarregar).toHaveBeenCalled()
  })
})
