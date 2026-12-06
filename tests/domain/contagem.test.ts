import { describe, expect, it } from 'vitest'
import { faltam } from '../../src/domain/contagem'

const agora = new Date('2026-12-05T12:00:00-03:00')

describe('faltam', () => {
  it('conta dias até a igreja', () => {
    expect(faltam({ data: '2028-10-28', hora: '11:00' }, agora).dias).toBe(693)
  })
  it('conta dias até o civil, sem hora', () => {
    expect(faltam({ data: '2028-10-21' }, agora).dias).toBe(686)
  })
  it('no próprio dia: hoje, zero dias', () => {
    const r = faltam({ data: '2028-10-28', hora: '11:00' }, new Date('2028-10-28T15:00:00-03:00'))
    expect(r).toEqual({ passou: false, hoje: true, dias: 0 })
  })
  it('no dia seguinte: passou', () => {
    const r = faltam({ data: '2028-10-28' }, new Date('2028-10-29T09:00:00-03:00'))
    expect(r.passou).toBe(true)
    expect(r.hoje).toBe(false)
  })
  it('23:30 da véspera ainda é 1 dia (calendário de São Paulo)', () => {
    expect(faltam({ data: '2028-10-28', hora: '11:00' }, new Date('2028-10-27T23:30:00-03:00')).dias).toBe(1)
  })
  it('00:30 UTC do dia seguinte ainda é a véspera em São Paulo', () => {
    expect(faltam({ data: '2028-10-28' }, new Date('2028-10-28T02:30:00Z')).dias).toBe(1)
  })
})
