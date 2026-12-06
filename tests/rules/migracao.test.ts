// @vitest-environment node
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, setDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { migrarCasamentoEm } from '../../src/data/migracao'

// a migração recebe a conexão; o módulo do app não deve abrir o Firebase do navegador
vi.mock('../../src/data/firebase', () => ({ db: null, auth: null }))

const T = 'tokenLegadoInventado00000000000001'
const NOIVO = 'noivo@teste.com'
const PORTA = 'porta@teste.com'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-casamento-migracao',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(async () => env.cleanup())

// o ambiente de regras devolve o tipo "compat" do Firestore; a migração usa o modular
const logado = (email: string) =>
  env.authenticatedContext(email, { email, email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore() as unknown as Firestore

/** Dados antes dos eventos: a árvore que a migração copia. */
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'config/publico'), { dataCivil: '2028-10-21', festaHora: '12:00', roteiro: [], mensagem: 'x' })
    await setDoc(doc(db, `autorizados/${NOIVO}`), { papel: 'noivo' })
    await setDoc(doc(db, `autorizados/${PORTA}`), { papel: 'portaria' })
    await setDoc(doc(db, `familias/${T}`), { codigo: 'F001', nome: 'Família Teste', ingressoId: 'ing1', ativa: true })
    await setDoc(doc(db, `familias/${T}/pessoas/C0001`), { nome: 'Ana Teste', tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false })
    await setDoc(doc(db, `familias/${T}/reservas/p1_0`), { presenteId: 'p1', vaga: 0, nomeConvidado: 'Ana', pago: false })
    await setDoc(doc(db, 'privado/F001'), { token: T, telefone: '000' })
    await setDoc(doc(db, 'ingressos/ing1'), { token: T, nomeFamilia: 'Família Teste', entraram: 0 })
    await setDoc(doc(db, 'presentes/p1'), { titulo: 'Liquidificador', tipo: 'item', quantidade: 1, ativo: true })
    await setDoc(doc(db, 'presentes/p1/vagas/0'), { ocupada: true, familia: 'F001' })
  })
})

describe('migração do casamento para eventos/casamento', () => {
  it('copia tudo, com eventoId, e cria o acesso de quem migra', async () => {
    const resumo = await migrarCasamentoEm(logado(NOIVO), NOIVO)

    expect(resumo).toMatchObject({ familias: 1, pessoas: 1, reservas: 1, presentes: 1, vagas: 1, ingressos: 1, privado: 1 })
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      expect((await getDoc(doc(db, 'eventos/casamento'))).data()).toMatchObject({ dataCivil: '2028-10-21', titulo: 'Casamento Alisson e Thais', tipo: 'casamento' })
      expect((await getDoc(doc(db, `eventos/casamento/acessos/${NOIVO}`))).data()).toEqual({ papel: 'noivo', email: NOIVO })
      expect((await getDoc(doc(db, `eventos/casamento/acessos/${PORTA}`))).data()).toEqual({ papel: 'portaria', email: PORTA })
      expect((await getDoc(doc(db, `eventos/casamento/familias/${T}/pessoas/C0001`))).data()).toMatchObject({ nome: 'Ana Teste', eventoId: 'casamento' })
      expect((await getDoc(doc(db, `eventos/casamento/familias/${T}/reservas/p1_0`))).data()).toMatchObject({ presenteId: 'p1', eventoId: 'casamento' })
      expect((await getDoc(doc(db, 'eventos/casamento/privado/F001'))).data()).toMatchObject({ token: T })
      expect((await getDoc(doc(db, 'eventos/casamento/ingressos/ing1'))).exists()).toBe(true)
      expect((await getDoc(doc(db, 'eventos/casamento/presentes/p1/vagas/0'))).data()).toEqual({ ocupada: true, familia: 'F001', eventoId: 'casamento' })
    })
  })

  it('não apaga os dados originais', async () => {
    await migrarCasamentoEm(logado(NOIVO), NOIVO)
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      expect((await getDoc(doc(db, `familias/${T}`))).exists()).toBe(true)
      expect((await getDoc(doc(db, `familias/${T}/pessoas/C0001`))).exists()).toBe(true)
      expect((await getDoc(doc(db, 'presentes/p1'))).exists()).toBe(true)
    })
  })

  it('pode ser repetida sem mudar o resultado', async () => {
    await migrarCasamentoEm(logado(NOIVO), NOIVO)
    const segunda = await migrarCasamentoEm(logado(NOIVO), NOIVO)
    expect(segunda.familias).toBe(1)
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      expect((await getDocs(collection(db, `eventos/casamento/familias/${T}/pessoas`))).size).toBe(1)
      expect((await getDocs(collection(db, `eventos/casamento/familias/${T}/reservas`))).size).toBe(1)
      expect((await getDocs(collection(db, 'eventos/casamento/presentes/p1/vagas'))).size).toBe(1)
    })
  })

  it('depois de migrar, a portaria lê as famílias do casamento', async () => {
    await migrarCasamentoEm(logado(NOIVO), NOIVO)
    await assertSucceeds(getDocs(collection(logado(PORTA), 'eventos/casamento/familias')))
  })
})
