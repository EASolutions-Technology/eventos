// @vitest-environment node
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { planejarEdicaoFamilia, planejarNovaFamilia, type FamiliaEditavel } from '../../src/domain/cadastro'
import { dadosDaOperacao } from '../../src/data/escopo'

const NOIVO = 'noivo@teste.com'
const PORTA = 'porta@teste.com'
const FOTO = 'data:image/jpeg;base64,AAAA'
const T = 'tokenExistente0000000000000000001'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-casamento-cadastro',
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
    await setDoc(doc(db, 'eventos/casamento'), { dataCivil: '2028-10-21', festaHora: '12:00', roteiro: [], mensagem: 'x' })
    await setDoc(doc(db, 'eventos/casamento/acessos/' + NOIVO), { papel: 'noivo', email: NOIVO })
    await setDoc(doc(db, 'eventos/casamento/acessos/' + PORTA), { papel: 'portaria', email: PORTA })
    await setDoc(doc(db, `eventos/casamento/familias/${T}`), { codigo: 'F001', nome: 'Família Teste', ingressoId: 'ing1', ativa: true })
    await setDoc(doc(db, `eventos/casamento/familias/${T}/pessoas/C0001`), {
      nome: 'Ana', tipo: 'adulto', presenca: 'confirmado', situacao: 'aprovada', removida: false, origem: 'painel', eventoId: 'casamento', foto: FOTO,
    })
    await setDoc(doc(db, `eventos/casamento/familias/${T}/pessoas/C0002`), {
      nome: 'Bia', tipo: 'crianca', idade: 4, presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'painel', eventoId: 'casamento',
    })
    await setDoc(doc(db, 'eventos/casamento/privado/F001'), { token: T })
    await setDoc(doc(db, 'eventos/casamento/ingressos/ing1'), { token: T, nomeFamilia: 'Família Teste', entraram: 0 })
  })
})

/** Grava as operações como o app faz (data/cadastro.ts): caminho do evento, eventoId, campos apagados e exclusões. */
async function gravar(db: Firestore, ops: ReturnType<typeof planejarNovaFamilia>) {
  const batch = writeBatch(db)
  for (const op of ops) {
    const ref = doc(db, `eventos/casamento/${op.caminho}`)
    if (op.excluir) {
      batch.delete(ref)
      continue
    }
    const apagar = Object.fromEntries((op.apagarCampos ?? []).map((c) => [c, deleteField()]))
    batch.set(ref, { ...dadosDaOperacao('casamento', op.caminho, op.dados), ...apagar }, { merge: true })
  }
  return batch.commit()
}

const familia = (o: Partial<FamiliaEditavel> = {}): FamiliaEditavel => ({
  nome: 'Família Nova',
  telefone: '(14) 99999-0000',
  pessoas: [{ nome: 'Caio', tipo: 'adulto' }, { nome: 'Helena', tipo: 'crianca', idade: 2, foto: FOTO }],
  ...o,
})

describe('cadastro de família pelo noivo', () => {
  it('família, link, ingresso, dados privados e pessoas, num lote só', async () => {
    let n = 0
    const ops = planejarNovaFamilia(familia(), { familias: ['F001'], pessoas: ['C0001', 'C0002'] }, () => `tokNovo${String(++n).padStart(26, '0')}`)
    await assertSucceeds(gravar(logado(NOIVO), ops))
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore
      const fam = (await getDoc(doc(db, `eventos/casamento/familias/tokNovo${'0'.repeat(25)}1`))).data()
      expect(fam).toMatchObject({ codigo: 'F002', nome: 'Família Nova', ativa: true })
    })
  })

  it('a pessoa criada no painel leva eventoId (as consultas de grupo dependem disso)', async () => {
    const ops = planejarNovaFamilia(familia(), { familias: [], pessoas: [] }, () => 'tokA'.padEnd(32, 'x'))
    await assertSucceeds(gravar(logado(NOIVO), ops))
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore
      const pessoas = await getDocs(collection(db, `eventos/casamento/familias/${'tokA'.padEnd(32, 'x')}/pessoas`))
      expect(pessoas.docs.every((d) => d.data().eventoId === 'casamento')).toBe(true)
    })
  })

  it('portaria e visitante não cadastram', async () => {
    const ops = planejarNovaFamilia(familia(), { familias: [], pessoas: [] }, () => 'tokB'.padEnd(32, 'y'))
    await assertFails(gravar(logado(PORTA), ops))
    await assertFails(gravar(anon(), ops))
  })
})

describe('edição pelo noivo', () => {
  it('troca a foto por nada e exclui uma pessoa', async () => {
    const atual = { token: T, codigo: 'F001', ingressoId: 'ing1', pessoas: [{ codigo: 'C0001' }, { codigo: 'C0002' }] }
    const ops = planejarEdicaoFamilia(atual, familia({ nome: 'Família Teste', pessoas: [{ codigo: 'C0001', nome: 'Ana', tipo: 'adulto' }] }), {
      familias: ['F001'],
      pessoas: ['C0001', 'C0002'],
    })
    await assertSucceeds(gravar(logado(NOIVO), ops))
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore
      const ana = (await getDoc(doc(db, `eventos/casamento/familias/${T}/pessoas/C0001`))).data()!
      expect(ana).not.toHaveProperty('foto')
      expect(ana.presenca).toBe('confirmado')
      expect((await getDoc(doc(db, `eventos/casamento/familias/${T}/pessoas/C0002`))).exists()).toBe(false)
    })
  })

  it('a portaria não edita pessoas', async () => {
    await assertFails(updateDoc(doc(logado(PORTA), `eventos/casamento/familias/${T}/pessoas/C0001`), { nome: 'X' }))
    await assertFails(deleteDoc(doc(logado(PORTA), `eventos/casamento/familias/${T}/pessoas/C0001`)))
  })
})
