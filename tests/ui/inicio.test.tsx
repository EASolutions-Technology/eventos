import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Inicio from '../../src/paginas/convidado/Inicio'
import type { ConfigPublica } from '../../src/domain/tipos'

const base: ConfigPublica = {
  dataCivil: '2028-10-21',
  igrejaData: '2028-10-28T11:00:00-03:00',
  festaHora: '12:00',
  roteiro: [],
  mensagem: 'Mensagem inventada',
}

describe('Inicio', () => {
  it('sem igrejaNome mostra "Igreja a confirmar"', () => {
    render(<Inicio config={base} />)
    expect(screen.getByText('Igreja a confirmar')).toBeInTheDocument()
  })
  it('sem festaLocal mostra "Local a confirmar"', () => {
    render(<Inicio config={base} />)
    expect(screen.getByText('Local a confirmar')).toBeInTheDocument()
  })
  it('mostra nomes quando existem', () => {
    render(<Inicio config={{ ...base, igrejaNome: 'Igreja Teste', festaLocal: 'Salão Teste' }} />)
    expect(screen.getByText('Igreja Teste')).toBeInTheDocument()
    expect(screen.getByText('Salão Teste')).toBeInTheDocument()
  })
  it('roteiro aparece na ordem recebida', () => {
    const roteiro = [
      { hora: '13:00', texto: 'Segundo' },
      { hora: '11:00', texto: 'Primeiro recebido' },
    ]
    render(<Inicio config={{ ...base, roteiro }} />)
    const itens = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(itens[0]).toContain('Segundo')
    expect(itens[1]).toContain('Primeiro recebido')
  })
  it('mostra a contagem de dias', () => {
    render(<Inicio config={base} agora={new Date('2026-12-05T12:00:00-03:00')} />)
    expect(screen.getByText(/693/)).toBeInTheDocument()
  })
  it('mostra a foto do casal quando existe', () => {
    render(<Inicio config={{ ...base, fotoDataUrl: 'data:image/jpeg;base64,AAAA' }} />)
    expect(screen.getByRole('img', { name: /Alisson e Thais/ })).toHaveAttribute('src', 'data:image/jpeg;base64,AAAA')
  })
  it('sem foto não mostra imagem', () => {
    render(<Inicio config={base} />)
    expect(screen.queryByRole('img')).toBeNull()
  })
  it('conta os dias para o civil e para a igreja', () => {
    render(<Inicio config={base} agora={new Date('2026-12-05T12:00:00-03:00')} />)
    expect(screen.getByText(/686 dias para o civil/)).toBeInTheDocument()
    expect(screen.getByText(/693/)).toBeInTheDocument()
  })
  it('depois do civil, só a igreja continua contando', () => {
    render(<Inicio config={base} agora={new Date('2028-10-25T12:00:00-03:00')} />)
    expect(screen.queryByText(/dias para o civil/)).toBeNull()
    expect(screen.getByText(/dias para o casamento/)).toBeInTheDocument()
  })
})
