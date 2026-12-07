// @vitest-environment node
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDocs, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

const NOIVO = 'alissonlp@gmail.com'
const PORTA = 'porta@x.com'
const OUTRO = 'outro@x.com'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-casamento-administradores',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(async () => env.cleanup())

// o ambiente de regras devolve o tipo "compat"; o app usa o modular
const logado = (email: string) =>
  env.authenticatedContext(email, { email, email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore() as unknown as Firestore
const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore
    await setDoc(doc(db, 'eventos/casamento'), { titulo: 'Casamento', tipo: 'casamento' })
    await setDoc(doc(db, `eventos/casamento/acessos/${NOIVO}`), { papel: 'noivo', email: NOIVO })
    await setDoc(doc(db, `eventos/casamento/acessos/${PORTA}`), { papel: 'portaria', email: PORTA })
    await setDoc(doc(db, 'eventos/helena'), { titulo: 'Helena', tipo: 'aniversario' })
    await setDoc(doc(db, `eventos/helena/acessos/${OUTRO}`), { papel: 'noivo', email: OUTRO })
  })
})

describe('quem administra o evento', () => {
  it('noivo lista, dá, muda e retira acessos do próprio evento', async () => {
    const db = logado(NOIVO)
    await assertSucceeds(getDocs(collection(db, 'eventos/casamento/acessos')))
    await assertSucceeds(setDoc(doc(db, `eventos/casamento/acessos/nova@x.com`), { papel: 'noivo', email: 'nova@x.com' }))
    await assertSucceeds(updateDoc(doc(db, `eventos/casamento/acessos/${PORTA}`), { papel: 'noivo' }))
    await assertSucceeds(deleteDoc(doc(db, `eventos/casamento/acessos/nova@x.com`)))
  })

  it('noivo do casamento não administra a festa da Helena', async () => {
    const db = logado(NOIVO)
    await assertFails(getDocs(collection(db, 'eventos/helena/acessos')))
    await assertFails(setDoc(doc(db, `eventos/helena/acessos/${NOIVO}`), { papel: 'noivo', email: NOIVO }))
  })

  it('noivo de um evento pode dar acesso a quem ainda não tinha, nesse evento', async () => {
    const db = logado(OUTRO)
    await assertSucceeds(setDoc(doc(db, `eventos/helena/acessos/${NOIVO}`), { papel: 'noivo', email: NOIVO }))
  })

  it('portaria não lista nem altera acessos', async () => {
    const db = logado(PORTA)
    await assertFails(getDocs(collection(db, 'eventos/casamento/acessos')))
    await assertFails(setDoc(doc(db, `eventos/casamento/acessos/${OUTRO}`), { papel: 'noivo', email: OUTRO }))
    await assertFails(deleteDoc(doc(db, `eventos/casamento/acessos/${NOIVO}`)))
  })

  it('visitante sem login não lista nem altera acessos', async () => {
    await assertFails(getDocs(collection(anon(), 'eventos/casamento/acessos')))
    await assertFails(setDoc(doc(anon(), `eventos/casamento/acessos/${OUTRO}`), { papel: 'noivo', email: OUTRO }))
  })

  it('o e-mail do documento tem de ser o próprio id, e o papel só pode ser noivo ou portaria', async () => {
    const db = logado(NOIVO)
    await assertFails(setDoc(doc(db, 'eventos/casamento/acessos/pessoa@x.com'), { papel: 'noivo', email: 'outra@x.com' }))
    await assertFails(setDoc(doc(db, 'eventos/casamento/acessos/pessoa@x.com'), { papel: 'dono', email: 'pessoa@x.com' }))
    await assertFails(setDoc(doc(db, 'eventos/casamento/acessos/pessoa@x.com'), { papel: 'noivo', email: 'pessoa@x.com', extra: 1 }))
  })
})
