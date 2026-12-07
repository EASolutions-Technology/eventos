import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Inicio from '../../src/paginas/convidado/Inicio'
import type { ConfigPublica } from '../../src/domain/tipos'

const casamento: ConfigPublica = {
  dataCivil: '2028-10-21',
  igrejaData: '2028-10-28T11:00:00-03:00',
  festaHora: '12:00',
  roteiro: [],
  mensagem: 'Oi',
  tipo: 'casamento',
}

// Evento de aniversário: não tem cerimônias nem datas do casamento.
const aniversario: ConfigPublica = {
  dataCivil: undefined as unknown as string,
  igrejaData: undefined as unknown as string,
  festaHora: undefined as unknown as string,
  roteiro: [],
  mensagem: 'Vamos celebrar os 3 anos da Helena!',
  tipo: 'aniversario',
  titulo: 'Festa da Helena 3 anos',
  inicio: new Date('2026-12-19T17:00:00-03:00'),
  festaLocal: 'Salão do clube',
  festaEndereco: 'Rua das Flores, 100',
}

describe('convite de evento que não é casamento', () => {
  it('mostra o título e o rótulo do tipo, sem textos do casamento', () => {
    render(<Inicio config={aniversario} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Festa da Helena 3 anos' })).toBeInTheDocument()
    expect(screen.getByText('Aniversário')).toBeInTheDocument()
    expect(screen.queryByText(/Alisson/)).toBeNull()
    expect(screen.queryByText(/Thais/)).toBeNull()
    expect(screen.queryByText(/2028/)).toBeNull()
    expect(screen.queryByText(/casamento/i)).toBeNull()
    expect(screen.queryByText('Cerimônia civil')).toBeNull()
    expect(screen.queryByText(/dias para/)).toBeNull()
  })

  it('mostra o local e o horário cadastrados', () => {
    render(<Inicio config={aniversario} />)
    expect(screen.getByText('Salão do clube')).toBeInTheDocument()
    expect(screen.getByText('Rua das Flores, 100')).toBeInTheDocument()
    expect(screen.getByText(/19 de dezembro de 2026/)).toBeInTheDocument()
  })

  it('sem data e sem local avisa que está a confirmar', () => {
    render(<Inicio config={{ ...aniversario, inicio: null, festaLocal: undefined, festaEndereco: undefined }} />)
    expect(screen.getByText('Local a confirmar')).toBeInTheDocument()
    expect(screen.getByText('Horário a confirmar')).toBeInTheDocument()
  })

  it('a mensagem da organização aparece', () => {
    render(<Inicio config={aniversario} />)
    expect(screen.getByText('Vamos celebrar os 3 anos da Helena!')).toBeInTheDocument()
  })
})

describe('convite de casamento continua igual', () => {
  it('mostra as cerimônias e a contagem para o casamento', () => {
    render(<Inicio config={casamento} agora={new Date('2026-12-05T12:00:00-03:00')} />)
    expect(screen.getByText('Cerimônia civil')).toBeInTheDocument()
    expect(screen.getByText(/dias para o casamento/)).toBeInTheDocument()
  })

  it('config sem tipo também é tratada como casamento', () => {
    const { tipo: _tipo, ...antigo } = casamento
    render(<Inicio config={antigo} agora={new Date('2026-12-05T12:00:00-03:00')} />)
    expect(screen.getByText('Cerimônia civil')).toBeInTheDocument()
  })
})
