// @vitest-environment node
import { readFileSync } from 'node:fs'
import { assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, setDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { copiarListaEm } from '../../src/data/copia'

// a cópia recebe a conexão; o módulo do app não deve abrir o Firebase do navegador
vi.mock('../../src/data/firebase', () => ({ db: null, auth: null }))

const NOIVO = 'noivo@teste.com'
const PORTA = 'porta@teste.com'
const SO_HELENA = 'helena@teste.com'
const ORIGEM = 'casamento'
const DESTINO = 'helena-3-anos'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-casamento-copia',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(async () => env.cleanup())

const logado = (email: string) =>
  env.authenticatedContext(email, { email, email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore() as unknown as Firestore

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore
    await setDoc(doc(db, `eventos/${ORIGEM}`), { titulo: 'Casamento', tipo: 'casamento' })
    await setDoc(doc(db, `eventos/${DESTINO}`), { titulo: 'Helena', tipo: 'aniversario' })
    await setDoc(doc(db, `eventos/${ORIGEM}/acessos/${NOIVO}`), { papel: 'noivo', email: NOIVO })
    await setDoc(doc(db, `eventos/${ORIGEM}/acessos/${PORTA}`), { papel: 'portaria', email: PORTA })
    await setDoc(doc(db, `eventos/${DESTINO}/acessos/${NOIVO}`), { papel: 'noivo', email: NOIVO })
    await setDoc(doc(db, `eventos/${DESTINO}/acessos/${SO_HELENA}`), { papel: 'noivo', email: SO_HELENA })

    // origem: uma família ativa com uma pessoa removida, uma família desativada e uma repetida no destino
    await setDoc(doc(db, `eventos/${ORIGEM}/familias/TOKA`), { codigo: 'F001', nome: 'Família Silva', ingressoId: 'ingA', ativa: true })
    await setDoc(doc(db, `eventos/${ORIGEM}/familias/TOKA/pessoas/C0001`), {
      nome: 'Ana Silva', tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'planilha', eventoId: ORIGEM,
    })
    await setDoc(doc(db, `eventos/${ORIGEM}/familias/TOKA/pessoas/C0002`), {
      nome: 'Saiu', tipo: 'adulto', presenca: 'nao', situacao: 'aprovada', removida: true, origem: 'planilha', eventoId: ORIGEM,
    })
    await setDoc(doc(db, `eventos/${ORIGEM}/privado/F001`), { token: 'TOKA', telefone: '14 99999-0000' })
    await setDoc(doc(db, `eventos/${ORIGEM}/familias/TOKB`), { codigo: 'F002', nome: 'Família Velha', ingressoId: 'ingB', ativa: false })
    await setDoc(doc(db, `eventos/${ORIGEM}/familias/TOKB/pessoas/C0003`), {
      nome: 'Velha', tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha', eventoId: ORIGEM,
    })
    await setDoc(doc(db, `eventos/${ORIGEM}/familias/TOKC`), { codigo: 'F003', nome: 'Família Souza', ingressoId: 'ingC', ativa: true })
    await setDoc(doc(db, `eventos/${ORIGEM}/familias/TOKC/pessoas/C0004`), {
      nome: 'Lia Souza', tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha', eventoId: ORIGEM,
    })

    // destino: já tem a família Souza, então ela é pulada
    await setDoc(doc(db, `eventos/${DESTINO}/familias/helena.TOKX`), { codigo: 'F003', nome: 'Família Souza', ingressoId: 'ingX', ativa: true })
    await setDoc(doc(db, `eventos/${DESTINO}/familias/helena.TOKX/pessoas/C0004`), {
      nome: 'Lia Souza', tipo: 'adulto', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'painel', eventoId: DESTINO,
    })
  })
})

describe('copiar a lista de convidados entre eventos', () => {
  it('copia as famílias ativas que faltam no destino, com pessoas, telefone e sem respostas', async () => {
    const resumo = await copiarListaEm(logado(NOIVO), ORIGEM, DESTINO)
    expect(resumo.copiadas).toBe(1)
    expect(resumo.puladas).toEqual(['Família Souza'])
    expect(resumo.pessoas).toBe(1)

    const db = logado(NOIVO)
    const familias = (await getDocs(collection(db, `eventos/${DESTINO}/familias`))).docs
    const nova = familias.find((f) => f.data().nome === 'Família Silva')!
    expect(nova).toBeDefined()
    expect(nova.id).not.toBe('TOKA')
    expect(nova.data()).toMatchObject({ ativa: true, codigo: 'F004' })

    const pessoas = (await getDocs(collection(db, `eventos/${DESTINO}/familias/${nova.id}/pessoas`))).docs
    expect(pessoas).toHaveLength(1)
    expect(pessoas[0].data()).toMatchObject({ nome: 'Ana Silva', presenca: 'aguardando', situacao: 'aprovada', origem: 'painel', eventoId: DESTINO })

    const privado = await getDoc(doc(db, `eventos/${DESTINO}/privado/F004`))
    expect(privado.data()).toMatchObject({ telefone: '14 99999-0000' })
  })

  it('repetir a cópia não duplica nada', async () => {
    await copiarListaEm(logado(NOIVO), ORIGEM, DESTINO)
    const segunda = await copiarListaEm(logado(NOIVO), ORIGEM, DESTINO)
    expect(segunda.copiadas).toBe(0)
    const familias = (await getDocs(collection(logado(NOIVO), `eventos/${DESTINO}/familias`))).docs
    expect(familias.filter((f) => f.data().nome === 'Família Silva')).toHaveLength(1)
  })

  it('quem não administra a origem não consegue copiar (a lista é protegida)', async () => {
    await expect(copiarListaEm(logado(SO_HELENA), ORIGEM, DESTINO)).rejects.toThrow()
  })

  it('a portaria do destino não copia para o evento', async () => {
    await expect(copiarListaEm(logado(PORTA), ORIGEM, DESTINO)).rejects.toThrow()
  })

  it('não copia um evento para ele mesmo', async () => {
    await expect(copiarListaEm(logado(NOIVO), ORIGEM, ORIGEM)).rejects.toThrow(/outro evento/)
  })

  it('a leitura da origem e a escrita no destino são permitidas ao noivo dos dois', async () => {
    await assertSucceeds(getDocs(collection(logado(NOIVO), `eventos/${ORIGEM}/familias`)))
  })
})
