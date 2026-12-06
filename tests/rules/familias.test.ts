// @vitest-environment node
import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment
const T = 'tokenAtivoInventado0000000000001'
const TOUT = 'tokenOutraFamilia00000000000002'
const TOFF = 'tokenDesativado0000000000000003'
const NOME80 = 'a'.repeat(80)

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-casamento-teste',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(async () => env.cleanup())

const google = (email: string, extra: Record<string, unknown> = {}) =>
  env.authenticatedContext(email, {
    email,
    email_verified: true,
    firebase: { sign_in_provider: 'google.com' },
    ...extra,
  })

const pessoa = (o: Record<string, unknown> = {}) => ({
  nome: 'Ana Teste',
  nomeNaPlanilha: 'Ana Teste',
  tipo: 'adulto',
  presenca: 'aguardando',
  situacao: 'aprovada',
  removida: false,
  origem: 'planilha',
  ...o,
})

async function semear(dataLimite?: Date) {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    const cfg: Record<string, unknown> = { dataCivil: '2028-10-21', igrejaData: '2028-10-28T11:00:00-03:00', festaHora: '12:00', roteiro: [], mensagem: 'x' }
    if (dataLimite) cfg.dataLimite = Timestamp.fromDate(dataLimite)
    await setDoc(doc(db, 'config/publico'), cfg)
    await setDoc(doc(db, `familias/${T}`), { codigo: 'F001', nome: 'Família Teste', ingressoId: 'ing1', ativa: true })
    await setDoc(doc(db, `familias/${TOUT}`), { codigo: 'F002', nome: 'Outra', ingressoId: 'ing2', ativa: true })
    await setDoc(doc(db, `familias/${TOFF}`), { codigo: 'F003', nome: 'Velha', ingressoId: 'ing3', ativa: false })
    await setDoc(doc(db, `familias/${T}/pessoas/C0001`), pessoa())
    await setDoc(doc(db, `familias/${T}/pessoas/C0002`), pessoa({ nome: 'Bia Teste', situacao: 'pendente' }))
    await setDoc(doc(db, `familias/${T}/pessoas/C0003`), pessoa({ nome: 'Caio Teste', removida: true }))
    await setDoc(doc(db, `familias/${T}/pessoas/C0004`), pessoa({ nome: 'Duda Teste', situacao: 'recusada' }))
    await setDoc(doc(db, `familias/${TOUT}/pessoas/C0900`), pessoa({ nome: 'Eli Teste' }))
    await setDoc(doc(db, `familias/${TOFF}/pessoas/C0950`), pessoa({ nome: 'Fa Teste' }))
    await setDoc(doc(db, 'privado/F001'), { token: T, telefone: '000', mesa: '1' })
    await setDoc(doc(db, 'ingressos/ing1'), { token: T, nomeFamilia: 'Família Teste', entraram: 0 })
    await setDoc(doc(db, 'autorizados/noivo@teste.com'), { papel: 'noivo' })
    await setDoc(doc(db, 'autorizados/porta@teste.com'), { papel: 'portaria' })
  })
}

beforeEach(() => semear())

const anon = () => env.unauthenticatedContext().firestore()
const pessoaRef = (db: ReturnType<typeof anon>, id = 'C0001', t = T) => doc(db, `familias/${t}/pessoas/${id}`)
const novoId = 'P' + 'a1B2c3D4e5F6g7H8i9J0'

describe('sem login', () => {
  it('get familias/{token} permitido', async () => {
    await assertSucceeds(getDoc(doc(anon(), `familias/${T}`)))
  })
  it('get de família inexistente negado', async () => {
    await assertFails(getDoc(doc(anon(), 'familias/naoexiste')))
  })
  it('list familias negado', async () => {
    await assertFails(getDocs(collection(anon(), 'familias')))
  })
  it('get privado/F001 negado', async () => {
    await assertFails(getDoc(doc(anon(), 'privado/F001')))
  })
  it('consulta de grupo pessoas negada', async () => {
    await assertFails(getDocs(collectionGroup(anon(), 'pessoas')))
  })
  it('get ingressos/{id} negado', async () => {
    await assertFails(getDoc(doc(anon(), 'ingressos/ing1')))
  })
  it('lê config/publico, mas não grava', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'config/publico')))
    await assertFails(setDoc(doc(anon(), 'config/publico'), { mensagem: 'x' }))
  })
  it('caminho não listado negado', async () => {
    await assertFails(getDoc(doc(anon(), 'outra/x')))
  })
  it('lista as pessoas da própria família', async () => {
    await assertSucceeds(getDocs(collection(anon(), `familias/${T}/pessoas`)))
  })
})

describe('convidado altera pessoa', () => {
  it('altera presenca', async () => {
    await assertSucceeds(updateDoc(pessoaRef(anon()), { presenca: 'confirmado' }))
  })
  it('presenca inválida ou voltar a aguardando negado', async () => {
    await assertFails(updateDoc(pessoaRef(anon()), { presenca: 'talvez' }))
    await assertSucceeds(updateDoc(pessoaRef(anon()), { presenca: 'confirmado' }))
    await assertFails(updateDoc(pessoaRef(anon()), { presenca: 'aguardando' }))
  })
  it('altera nome só com nomeAnterior igual ao nome antigo', async () => {
    await assertSucceeds(updateDoc(pessoaRef(anon()), { nome: 'Ana Maria Teste', nomeAnterior: 'Ana Teste' }))
  })
  it('nome sem nomeAnterior, ou com nomeAnterior errado, negado', async () => {
    await assertFails(updateDoc(pessoaRef(anon()), { nome: 'Ana Maria' }))
    await assertFails(updateDoc(pessoaRef(anon()), { nome: 'Ana Maria', nomeAnterior: 'Outra' }))
  })
  it('nomeAnterior sem mudar nome negado', async () => {
    await assertFails(updateDoc(pessoaRef(anon()), { nomeAnterior: 'Ana Teste' }))
  })
  it('nome vazio, só espaços ou com mais de 80 caracteres negado', async () => {
    for (const n of ['', '   ', 'a'.repeat(81)]) {
      await assertFails(updateDoc(pessoaRef(anon()), { nome: n, nomeAnterior: 'Ana Teste' }))
    }
    await assertSucceeds(updateDoc(pessoaRef(anon()), { nome: NOME80, nomeAnterior: 'Ana Teste' }))
  })
  it('situacao, tipo ou removida negado, mesmo junto com presenca', async () => {
    await assertFails(updateDoc(pessoaRef(anon()), { situacao: 'pendente' }))
    await assertFails(updateDoc(pessoaRef(anon()), { tipo: 'crianca' }))
    await assertFails(updateDoc(pessoaRef(anon()), { removida: true }))
    await assertFails(updateDoc(pessoaRef(anon()), { presenca: 'confirmado', situacao: 'pendente' }))
  })
  it('pessoa removida ou recusada não pode ser alterada', async () => {
    await assertFails(updateDoc(pessoaRef(anon(), 'C0003'), { presenca: 'confirmado' }))
    await assertFails(updateDoc(pessoaRef(anon(), 'C0004'), { presenca: 'confirmado' }))
  })
  it('apagar negado', async () => {
    await assertFails(deleteDoc(pessoaRef(anon())))
  })
})

describe('convidado cria pessoa', () => {
  const pedido = (o: Record<string, unknown> = {}) => ({
    nome: 'Gui Teste',
    tipo: 'adulto',
    presenca: 'confirmado',
    situacao: 'pendente',
    removida: false,
    origem: 'portal',
    ...o,
  })
  it('pendente e confirmado permitido', async () => {
    await assertSucceeds(setDoc(pessoaRef(anon(), novoId), pedido()))
  })
  it('situacao aprovada negado', async () => {
    await assertFails(setDoc(pessoaRef(anon(), novoId), pedido({ situacao: 'aprovada' })))
  })
  it('código existente (sobrescrever) ou fora do padrão P… negado', async () => {
    await assertFails(setDoc(pessoaRef(anon(), 'C0001'), pedido()))
    await assertFails(setDoc(pessoaRef(anon(), 'C0405'), pedido()))
  })
  it('campo extra, tipo inválido ou removida:true negado', async () => {
    await assertFails(setDoc(pessoaRef(anon(), novoId), pedido({ nomeNaPlanilha: 'x' })))
    await assertFails(setDoc(pessoaRef(anon(), novoId), pedido({ tipo: 'bebe' })))
    await assertFails(setDoc(pessoaRef(anon(), novoId), pedido({ removida: true })))
    await assertFails(setDoc(pessoaRef(anon(), novoId), pedido({ nomeAnterior: 'x' })))
  })
  it('nome vazio ou longo negado', async () => {
    await assertFails(setDoc(pessoaRef(anon(), novoId), pedido({ nome: '  ' })))
    await assertFails(setDoc(pessoaRef(anon(), novoId), pedido({ nome: 'a'.repeat(81) })))
  })
})

describe('família desativada', () => {
  it('get da família, leitura de pessoas e escrita negados', async () => {
    await assertFails(getDoc(doc(anon(), `familias/${TOFF}`)))
    await assertFails(getDocs(collection(anon(), `familias/${TOFF}/pessoas`)))
    await assertFails(updateDoc(pessoaRef(anon(), 'C0950', TOFF), { presenca: 'confirmado' }))
  })
})

describe('idade da criança', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `familias/${T}/pessoas/C0010`), pessoa({ nome: 'Duda Criança', tipo: 'crianca', idade: 5, idadeNaPlanilha: 5 }))
    })
  })
  it('convidado altera a idade da criança, de 0 a 17', async () => {
    for (const i of [0, 17, 8]) await assertSucceeds(updateDoc(pessoaRef(anon(), 'C0010'), { idade: i }))
  })
  it('idade fora de 0–17, decimal ou texto é negada', async () => {
    for (const i of [-1, 18, 2.5, '5']) await assertFails(updateDoc(pessoaRef(anon(), 'C0010'), { idade: i }))
  })
  it('idade em adulto é negada, apagar idade é negado, idadeNaPlanilha é negado', async () => {
    await assertFails(updateDoc(pessoaRef(anon(), 'C0001'), { idade: 30 }))
    await assertFails(updateDoc(pessoaRef(anon(), 'C0010'), { idade: deleteField() }))
    await assertFails(updateDoc(pessoaRef(anon(), 'C0010'), { idadeNaPlanilha: 9 }))
  })
  it('pedido de criança exige idade; pedido de adulto não pode ter idade', async () => {
    const base = { nome: 'Gui', presenca: 'confirmado', situacao: 'pendente', removida: false, origem: 'portal' }
    await assertSucceeds(setDoc(pessoaRef(anon(), novoId), { ...base, tipo: 'crianca', idade: 4 }))
    await assertFails(setDoc(pessoaRef(anon(), 'Pbbbbbbbbbbbbbbbbbbbb'), { ...base, tipo: 'crianca' }))
    await assertFails(setDoc(pessoaRef(anon(), 'Pcccccccccccccccccccc'), { ...base, tipo: 'adulto', idade: 4 }))
    await assertFails(setDoc(pessoaRef(anon(), 'Pdddddddddddddddddddd'), { ...base, tipo: 'crianca', idade: 18 }))
  })
})

describe('config e pedidos repetidos', () => {
  it('sem config/publico a escrita do convidado continua permitida (sem prazo)', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(ctx.firestore(), 'config/publico')))
    await assertSucceeds(updateDoc(pessoaRef(anon()), { presenca: 'confirmado' }))
  })
  it('regravar o mesmo pedido, com o mesmo código, é aceito', async () => {
    const pedido = { nome: 'Gui Teste', tipo: 'adulto', presenca: 'confirmado', situacao: 'pendente', removida: false, origem: 'portal' }
    await assertSucceeds(setDoc(pessoaRef(anon(), novoId), pedido))
    await assertSucceeds(setDoc(pessoaRef(anon(), novoId), pedido))
  })
})

describe('data limite', () => {
  it('sem dataLimite a escrita é permitida (já coberto acima)', async () => {
    await assertSucceeds(updateDoc(pessoaRef(anon()), { presenca: 'confirmado' }))
  })
  it('antes do prazo permitida', async () => {
    await semear(new Date('2099-01-01T00:00:00Z'))
    await assertSucceeds(updateDoc(pessoaRef(anon()), { presenca: 'confirmado' }))
  })
  it('depois do prazo toda escrita do convidado é negada, a leitura segue', async () => {
    await semear(new Date('2020-01-01T00:00:00Z'))
    await assertFails(updateDoc(pessoaRef(anon()), { presenca: 'confirmado' }))
    await assertFails(updateDoc(pessoaRef(anon()), { nome: 'Novo', nomeAnterior: 'Ana Teste' }))
    await assertFails(
      setDoc(pessoaRef(anon(), novoId), { nome: 'Gui', tipo: 'adulto', presenca: 'confirmado', situacao: 'pendente', removida: false, origem: 'portal' }),
    )
    await assertSucceeds(getDoc(pessoaRef(anon())))
  })
  it('depois do prazo o noivo ainda escreve', async () => {
    await semear(new Date('2020-01-01T00:00:00Z'))
    await assertSucceeds(updateDoc(pessoaRef(google('noivo@teste.com').firestore()), { presenca: 'nao' }))
  })
})

describe('noivos e portaria', () => {
  it('noivo lê privado, lista famílias e aprova pessoa', async () => {
    const db = google('noivo@teste.com').firestore()
    await assertSucceeds(getDoc(doc(db, 'privado/F001')))
    await assertSucceeds(getDocs(collection(db, 'familias')))
    await assertSucceeds(updateDoc(pessoaRef(db, 'C0002'), { situacao: 'aprovada' }))
    await assertSucceeds(getDocs(collectionGroup(db, 'pessoas')))
  })
  it('portaria lista famílias e lê ingressos, mas não lê privado nem grava famílias', async () => {
    const db = google('porta@teste.com').firestore()
    await assertSucceeds(getDocs(collection(db, 'familias')))
    await assertSucceeds(getDoc(doc(db, 'ingressos/ing1')))
    await assertFails(getDoc(doc(db, 'privado/F001')))
    await assertFails(updateDoc(doc(db, `familias/${T}`), { nome: 'x' }))
    await assertFails(setDoc(doc(db, 'autorizados/outro@teste.com'), { papel: 'noivo' }))
    await assertFails(setDoc(doc(db, 'config/publico'), { mensagem: 'x' }))
  })
  it('e-mail fora de autorizados não tem acesso', async () => {
    const db = google('intruso@teste.com').firestore()
    await assertFails(getDoc(doc(db, 'privado/F001')))
    await assertFails(getDocs(collection(db, 'familias')))
    await assertFails(getDoc(doc(db, 'autorizados/noivo@teste.com')))
  })
  it('e-mail autorizado mas não verificado, ou fora do Google, é negado', async () => {
    const nv = google('noivo@teste.com', { email_verified: false }).firestore()
    await assertFails(getDoc(doc(nv, 'privado/F001')))
    const outro = env
      .authenticatedContext('x', { email: 'noivo@teste.com', email_verified: true, firebase: { sign_in_provider: 'password' } })
      .firestore()
    await assertFails(getDoc(doc(outro, 'privado/F001')))
  })
  it('cada pessoa lê o próprio registro em autorizados', async () => {
    await assertSucceeds(getDoc(doc(google('porta@teste.com').firestore(), 'autorizados/porta@teste.com')))
    await assertFails(getDoc(doc(google('porta@teste.com').firestore(), 'autorizados/noivo@teste.com')))
  })
  it('noivo revoga um acesso apagando o registro em autorizados', async () => {
    const db = google('noivo@teste.com').firestore()
    await assertSucceeds(deleteDoc(doc(db, 'autorizados/porta@teste.com')))
    await assertFails(deleteDoc(doc(google('porta@teste.com').firestore(), 'autorizados/noivo@teste.com')))
  })
  it('convidado e portaria não gravam onde não devem', async () => {
    const porta = google('porta@teste.com').firestore()
    await assertFails(updateDoc(pessoaRef(porta), { situacao: 'pendente' }))
    await assertFails(setDoc(doc(anon(), 'ingressos/ing1'), { entraram: 9 }))
    await assertFails(setDoc(doc(anon(), 'privado/F001'), { telefone: '1' }))
    await assertFails(setDoc(doc(anon(), `familias/${T}/reservas/x_1`), { presenteId: 'x', vaga: 1 }))
    const intruso = google('intruso@teste.com').firestore()
    await assertFails(setDoc(doc(intruso, 'autorizados/intruso@teste.com'), { papel: 'noivo' }))
  })
  it('só o noivo apaga família e pessoa (substituir a importação); portaria e convidado não', async () => {
    await assertFails(deleteDoc(doc(anon(), `familias/${T}`)))
    await assertFails(deleteDoc(doc(google('porta@teste.com').firestore(), `familias/${T}`)))
    await assertFails(deleteDoc(pessoaRef(google('porta@teste.com').firestore(), 'C0001')))
    await assertSucceeds(deleteDoc(pessoaRef(google('noivo@teste.com').firestore(), 'C0001')))
    await assertSucceeds(deleteDoc(doc(google('noivo@teste.com').firestore(), `familias/${T}`)))
  })
})
