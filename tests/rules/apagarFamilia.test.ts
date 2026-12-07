// @vitest-environment node
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// apagarFamilia usa a conexão do emulador (e o evento "casamento") em vez do Firebase do navegador
const conexao = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('../../src/data/firebase', () => ({
  get db() {
    return conexao.db
  },
  auth: null,
}))
vi.mock('../../src/data/escopo', () => ({
  eventoAtual: () => 'casamento',
  caminhoAtual: (p: string) => `eventos/casamento/${p}`,
  caminhoOperacao: (evento: string, p: string) => `eventos/${evento}/${p}`,
  dadosDaOperacao: (_evento: string, _caminho: string, dados: unknown) => dados,
}))

import { apagarFamilia, FamiliaJaEntrou } from '../../src/data/cadastro'

let env: RulesTestEnvironment
const NOIVO = 'noivo@teste.com'
const T1 = 'tokenFamiliaApagada000000000001'
const T2 = 'tokenFamiliaQueFica00000000002'

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-casamento-apagar',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
  conexao.db = env.authenticatedContext(NOIVO, { email: NOIVO, email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore()
})
afterAll(async () => env.cleanup())

const familia1 = (entraram: number) => ({ token: T1, codigo: 'F001', ingressoId: 'ing1', nome: 'Família Um', pessoas: [] })

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore
    await setDoc(doc(db, 'eventos/casamento'), { titulo: 'Casamento', tipo: 'casamento' })
    await setDoc(doc(db, `eventos/casamento/acessos/${NOIVO}`), { papel: 'noivo', email: NOIVO })
    await setDoc(doc(db, `eventos/casamento/familias/${T1}`), { codigo: 'F001', nome: 'Família Um', ingressoId: 'ing1', ativa: true })
    await setDoc(doc(db, `eventos/casamento/familias/${T1}/pessoas/C0001`), { nome: 'Ana', tipo: 'adulto', removida: false })
    await setDoc(doc(db, `eventos/casamento/familias/${T1}/pessoas/C0002`), { nome: 'Bia', tipo: 'crianca', removida: true })
    await setDoc(doc(db, 'eventos/casamento/privado/F001'), { token: T1, telefone: '14999990000' })
    await setDoc(doc(db, 'eventos/casamento/ingressos/ing1'), { token: T1, nomeFamilia: 'Família Um', entraram: 0 })
    await setDoc(doc(db, 'eventos/casamento/presentes/p1'), { titulo: 'Liquidificador', tipo: 'item', quantidade: 1, ativo: true })
    await setDoc(doc(db, 'eventos/casamento/presentes/p1/vagas/0'), { ocupada: true, familia: 'F001', eventoId: 'casamento' })
    await setDoc(doc(db, `eventos/casamento/familias/${T1}/reservas/p1_0`), {
      presenteId: 'p1', vaga: 0, nomeConvidado: 'Ana', pago: false, criadoEm: new Date(), eventoId: 'casamento',
    })
    // outra família, que não pode ser tocada
    await setDoc(doc(db, `eventos/casamento/familias/${T2}`), { codigo: 'F002', nome: 'Família Dois', ingressoId: 'ing2', ativa: true })
    await setDoc(doc(db, `eventos/casamento/familias/${T2}/pessoas/C0100`), { nome: 'Caio', tipo: 'adulto', removida: false })
    await setDoc(doc(db, 'eventos/casamento/privado/F002'), { token: T2 })
    await setDoc(doc(db, 'eventos/casamento/ingressos/ing2'), { token: T2, nomeFamilia: 'Família Dois', entraram: 0 })
  })
})

describe('apagar família inteira', () => {
  it('apaga link, pessoas (inclusive removidas), telefone, ingresso e reserva; libera a vaga; não mexe na outra família', async () => {
    await apagarFamilia(familia1(0) as never)

    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore
      const existe = async (p: string) => (await getDoc(doc(db, p))).exists()
      expect(await existe(`eventos/casamento/familias/${T1}`)).toBe(false)
      expect(await existe(`eventos/casamento/familias/${T1}/pessoas/C0001`)).toBe(false)
      expect(await existe(`eventos/casamento/familias/${T1}/pessoas/C0002`)).toBe(false)
      expect(await existe(`eventos/casamento/familias/${T1}/reservas/p1_0`)).toBe(false)
      expect(await existe('eventos/casamento/presentes/p1/vagas/0')).toBe(false)
      expect(await existe('eventos/casamento/privado/F001')).toBe(false)
      expect(await existe('eventos/casamento/ingressos/ing1')).toBe(false)

      expect(await existe(`eventos/casamento/familias/${T2}`)).toBe(true)
      expect(await existe(`eventos/casamento/familias/${T2}/pessoas/C0100`)).toBe(true)
      expect(await existe('eventos/casamento/privado/F002')).toBe(true)
      expect(await existe('eventos/casamento/ingressos/ing2')).toBe(true)
      expect(await existe('eventos/casamento/presentes/p1')).toBe(true)
    })
  })

  it('se alguém já entrou na festa com o ingresso, não apaga nada', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as unknown as Firestore, 'eventos/casamento/ingressos/ing1'), { token: T1, nomeFamilia: 'Família Um', entraram: 1 })
    })
    await expect(apagarFamilia(familia1(1) as never)).rejects.toBeInstanceOf(FamiliaJaEntrou)

    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore
      expect((await getDoc(doc(db, `eventos/casamento/familias/${T1}`))).exists()).toBe(true)
      expect((await getDoc(doc(db, `eventos/casamento/familias/${T1}/reservas/p1_0`))).exists()).toBe(true)
      expect((await getDoc(doc(db, 'eventos/casamento/presentes/p1/vagas/0'))).exists()).toBe(true)
    })
  })
})
