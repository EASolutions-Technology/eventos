// @vitest-environment node
import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { corrigirEntradaEm, registrarEntradaEm } from '../../src/data/entrada'

let env: RulesTestEnvironment
const T = 'tokenAtivoInventado0000000000001'
const ING = 'ingressoInventado000000000000001'

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-casamento-ingressos',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(async () => env.cleanup())

const google = (email: string) =>
  env.authenticatedContext(email, { email, email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore()
const portaria = (n = 1) => google(`porta${n}@teste.com`)
const noivo = () => google('noivo@teste.com')
const anon = () => env.unauthenticatedContext().firestore()

const pessoa = (o: Record<string, unknown> = {}) => ({
  nome: 'Fulano', nomeNaPlanilha: 'Fulano', tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'planilha',
  eventoId: 'casamento', ...o,
})

async function semear(confirmados = 4) {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, `eventos/casamento/familias/${T}`), { codigo: 'F001', nome: 'Família Teste', ingressoId: ING, ativa: true })
    await setDoc(doc(db, `eventos/casamento/ingressos/${ING}`), { token: T, nomeFamilia: 'Família Teste', mesa: 'Mesa 1', entraram: 0 })
    for (let i = 0; i < confirmados; i++) await setDoc(doc(db, `eventos/casamento/familias/${T}/pessoas/C000${i}`), pessoa({ nome: `Pessoa ${i}` }))
    await setDoc(doc(db, `eventos/casamento/familias/${T}/pessoas/C0099`), pessoa({ nome: 'Pendente', situacao: 'pendente' }))
    await setDoc(doc(db, `eventos/casamento/familias/${T}/pessoas/C0098`), pessoa({ nome: 'Não vai', presenca: 'nao' }))
    await setDoc(doc(db, 'eventos/casamento/acessos/noivo@teste.com'), { papel: 'noivo', email: 'noivo@teste.com' })
    for (const n of [1, 2]) await setDoc(doc(db, `eventos/casamento/acessos/porta${n}@teste.com`), { papel: 'portaria', email: `porta${n}@teste.com` })
  })
}
beforeEach(() => semear())

const ref = (db: ReturnType<typeof anon>) => doc(db, `eventos/casamento/ingressos/${ING}`)

describe('regras do ingresso', () => {
  it('sem login e convidado não leem nem gravam', async () => {
    await assertFails(getDoc(ref(anon())))
    await assertFails(updateDoc(ref(anon()), { entraram: 1 }))
    await assertFails(setDoc(doc(anon(), 'eventos/casamento/ingressos/novo'), { entraram: 0 }))
  })
  it('portaria lê o ingresso e as pessoas', async () => {
    await assertSucceeds(getDoc(ref(portaria())))
    await assertSucceeds(getDocs(collection(portaria(), `eventos/casamento/familias/${T}/pessoas`)))
  })
  it('portaria aumenta entraram e grava primeiraEntrada só na primeira vez', async () => {
    const db = portaria()
    await assertSucceeds(updateDoc(ref(db), { entraram: 2, primeiraEntrada: serverTimestamp() }))
    await assertSucceeds(updateDoc(ref(db), { entraram: 4 }))
    await assertFails(updateDoc(ref(db), { entraram: 5, primeiraEntrada: serverTimestamp() }))
  })
  it('primeira entrada exige primeiraEntrada igual ao horário do servidor', async () => {
    await assertFails(updateDoc(ref(portaria()), { entraram: 1, primeiraEntrada: new Date('2020-01-01') }))
    await assertFails(updateDoc(ref(portaria()), { entraram: 1 }))
  })
  it('portaria não diminui, não mantém e não passa de +30', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), `eventos/casamento/ingressos/${ING}`), { entraram: 3, primeiraEntrada: new Date() }))
    await assertFails(updateDoc(ref(portaria()), { entraram: 2 }))
    await assertFails(updateDoc(ref(portaria()), { entraram: 3 }))
    await assertFails(updateDoc(ref(portaria()), { entraram: 34 }))
    await assertSucceeds(updateDoc(ref(portaria()), { entraram: 4 }))
  })
  it('portaria não mexe em outros campos, não cria nem apaga', async () => {
    await assertFails(updateDoc(ref(portaria()), { entraram: 1, primeiraEntrada: serverTimestamp(), token: 'x' }))
    await assertFails(updateDoc(ref(portaria()), { nomeFamilia: 'Outra' }))
    await assertFails(updateDoc(ref(portaria()), { mesa: 'Mesa 9' }))
    await assertFails(setDoc(doc(portaria(), 'eventos/casamento/ingressos/novo'), { token: 'x', nomeFamilia: 'y', entraram: 0 }))
    await assertFails(deleteDoc(ref(portaria())))
  })
  it('noivo corrige para baixo e cria ingresso', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), `eventos/casamento/ingressos/${ING}`), { entraram: 3 }))
    await assertSucceeds(updateDoc(ref(noivo()), { entraram: 1 }))
    await assertSucceeds(setDoc(doc(noivo(), 'eventos/casamento/ingressos/novo'), { token: 'x', nomeFamilia: 'y', entraram: 0 }))
    await assertSucceeds(deleteDoc(ref(noivo()))) // o noivo apaga ao substituir a importação
  })
})

describe('registrarEntradaEm', () => {
  const lerEntraram = async () => {
    let valor: number | undefined
    await env.withSecurityRulesDisabled(async (ctx) => {
      valor = (await getDoc(doc(ctx.firestore(), `eventos/casamento/ingressos/${ING}`))).data()?.entraram as number
    })
    return valor
  }

  it('registra e devolve quantos ainda restam; pendentes e quem não vai não contam', async () => {
    expect(await registrarEntradaEm(portaria() as never, ING, 3)).toEqual({ ok: true, restam: 1 })
    expect(await registrarEntradaEm(portaria() as never, ING, 2)).toEqual({ ok: false, restam: 1 })
    expect(await registrarEntradaEm(portaria() as never, ING, 1)).toEqual({ ok: true, restam: 0 })
    expect(await lerEntraram()).toBe(4)
  })
  it('quantidade inválida não grava', async () => {
    for (const q of [0, -1, 1.5, NaN]) expect((await registrarEntradaEm(portaria() as never, ING, q)).ok).toBe(false)
    expect(await lerEntraram()).toBe(0)
  })
  it('duas portarias lendo o mesmo QR ao mesmo tempo: entraram nunca passa do confirmado', async () => {
    for (let i = 0; i < 5; i++) {
      await semear(4)
      const r = await Promise.all([registrarEntradaEm(portaria(1) as never, ING, 4), registrarEntradaEm(portaria(2) as never, ING, 4)])
      expect(r.filter((x) => x.ok)).toHaveLength(1)
      expect(await lerEntraram()).toBe(4)
    }
  })
  it('várias portarias com quantidades parciais nunca passam do total', async () => {
    await semear(4)
    await Promise.allSettled([1, 2, 1, 2].map((n, i) => registrarEntradaEm(portaria((i % 2) + 1) as never, ING, n)))
    expect(await lerEntraram()).toBeLessThanOrEqual(4)
  })
  it('se a pessoa passa a "não vai", restam diminui', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), `eventos/casamento/familias/${T}/pessoas/C0003`), { presenca: 'nao' }))
    expect(await registrarEntradaEm(portaria() as never, ING, 4)).toEqual({ ok: false, restam: 3 })
  })
  it('depois de trocar o link (token novo no ingresso), o registro ainda funciona', async () => {
    const NOVO = 'tokenNovoInventado00000000000009'
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await updateDoc(doc(db, `eventos/casamento/familias/${T}`), { ativa: false })
      await setDoc(doc(db, `eventos/casamento/familias/${NOVO}`), { codigo: 'F001', nome: 'Família Teste', ingressoId: ING, ativa: true })
      await updateDoc(doc(db, `eventos/casamento/ingressos/${ING}`), { token: NOVO })
      for (let i = 0; i < 4; i++) await setDoc(doc(db, `eventos/casamento/familias/${NOVO}/pessoas/C000${i}`), pessoa())
    })
    expect((await registrarEntradaEm(portaria() as never, ING, 4)).ok).toBe(true)
  })
  it('com o token do ingresso atrasado, acha a família ativa pelo ingressoId', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), `eventos/casamento/ingressos/${ING}`), { token: 'tokenVelho000000000000000000000001' }))
    expect((await registrarEntradaEm(portaria() as never, ING, 1)).ok).toBe(true)
  })
  it('ingresso inexistente dá erro', async () => {
    await expect(registrarEntradaEm(portaria() as never, 'naoexiste00000000000000000000000', 1)).rejects.toThrow()
  })
  it('só noivo corrige a entrada', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => updateDoc(doc(ctx.firestore(), `eventos/casamento/ingressos/${ING}`), { entraram: 3 }))
    await expect(corrigirEntradaEm(portaria() as never, ING, 1)).rejects.toThrow()
    await corrigirEntradaEm(noivo() as never, ING, 1)
    expect(await lerEntraram()).toBe(1)
  })
})
