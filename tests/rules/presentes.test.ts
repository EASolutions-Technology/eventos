// @vitest-environment node
import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collectionGroup, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { reservarEm } from '../../src/data/reservar'

let env: RulesTestEnvironment
const T = 'tokenAtivoInventado0000000000001'
const TOUT = 'tokenOutraFamilia00000000000002'
const TOFF = 'tokenDesativado0000000000000003'

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-casamento-presentes',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(async () => env.cleanup())

const noivo = () =>
  env.authenticatedContext('noivo@teste.com', { email: 'noivo@teste.com', email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore()
const anon = () => env.unauthenticatedContext().firestore()

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    for (const [t, c, n, ativa] of [[T, 'F001', 'Família Teste', true], [TOUT, 'F002', 'Outra', true], [TOFF, 'F003', 'Velha', false]] as const) {
      await setDoc(doc(db, `eventos/casamento/familias/${t}`), { codigo: c, nome: n, ingressoId: `ing${c}`, ativa })
      await setDoc(doc(db, `eventos/casamento/privado/${c}`), { token: t })
    }
    await setDoc(doc(db, 'eventos/casamento/presentes/p1'), { titulo: 'Liquidificador', tipo: 'item', quantidade: 1, ativo: true })
    await setDoc(doc(db, 'eventos/casamento/presentes/p2'), { titulo: 'Cota lua de mel', tipo: 'cota', quantidade: 2, valorCota: 100, ativo: true })
    await setDoc(doc(db, 'eventos/casamento/presentes/p3'), { titulo: 'Inativo', tipo: 'item', quantidade: 1, ativo: false })
    await setDoc(doc(db, 'eventos/casamento/acessos/noivo@teste.com'), { papel: 'noivo', email: 'noivo@teste.com' })
    await setDoc(doc(db, 'eventos/casamento'), { titulo: 'Casamento', tipo: 'casamento' })
  })
})

type Extra = Record<string, unknown>
function lote(db: ReturnType<typeof anon>, token: string, codigo: string, presenteId: string, n: string, res: Extra = {}, vaga: Extra = {}, so?: 'vaga' | 'reserva') {
  const b = writeBatch(db)
  if (so !== 'reserva') b.set(doc(db, `eventos/casamento/presentes/${presenteId}/vagas/${n}`), { ocupada: true, familia: codigo, eventoId: 'casamento', ...vaga })
  if (so !== 'vaga') {
    b.set(doc(db, `eventos/casamento/familias/${token}/reservas/${presenteId}_${n}`), {
      presenteId, vaga: Number(n), nomeConvidado: 'Ana Teste', pago: false, criadoEm: serverTimestamp(), eventoId: 'casamento', ...res,
    })
  }
  return b.commit()
}

describe('presentes: imagem e valor', () => {
  const valido = { titulo: 'Liquidificador', tipo: 'item', quantidade: 1, ativo: true }
  const IMG = 'https://http2.mlstatic.com/D_NQ_NP_123-F.webp'
  it('imagem do mlstatic, valor e link são aceitos', async () => {
    await assertSucceeds(setDoc(doc(noivo(), 'eventos/casamento/presentes/n1'), { ...valido, imagem: IMG, valor: 199.9, link: 'https://produto.mercadolivre.com.br/MLB-1', valorAtualizadoEm: serverTimestamp() }))
  })
  it('imagem http, de outro host, parecida, javascript ou longa é negada', async () => {
    for (const imagem of ['http://http2.mlstatic.com/a.jpg', 'https://exemplo.com/a.jpg', 'https://mlstatic.com.golpe.com/a.jpg', 'javascript:alert(1)', 'https://http2.mlstatic.com/' + 'a'.repeat(500)]) {
      await assertFails(setDoc(doc(noivo(), 'eventos/casamento/presentes/n2'), { ...valido, imagem }))
    }
  })
  it('valor zero, negativo, acima de 1.000.000 ou texto é negado; valor em item é aceito', async () => {
    for (const valor of [0, -5, 1_000_001, '10']) await assertFails(setDoc(doc(noivo(), 'eventos/casamento/presentes/n3'), { ...valido, valor }))
    await assertSucceeds(setDoc(doc(noivo(), 'eventos/casamento/presentes/n4'), { ...valido, valor: 1_000_000 }))
  })
  it('valorCota em item continua negado e campo extra é negado', async () => {
    await assertFails(setDoc(doc(noivo(), 'eventos/casamento/presentes/n5'), { ...valido, valorCota: 10 }))
    await assertFails(setDoc(doc(noivo(), 'eventos/casamento/presentes/n6'), { ...valido, extra: 1 }))
  })
  it('presente antigo, sem os campos novos, ainda pode ser desativado e editado', async () => {
    await assertSucceeds(updateDoc(doc(noivo(), 'eventos/casamento/presentes/p1'), { ativo: false }))
    await assertSucceeds(updateDoc(doc(noivo(), 'eventos/casamento/presentes/p1'), { imagem: IMG }))
  })
  it('convidado não grava presente', async () => {
    await assertFails(setDoc(doc(anon(), 'eventos/casamento/presentes/n7'), { ...valido, imagem: IMG }))
  })
})

describe('reservar (vaga + reserva no mesmo lote)', () => {
  it('vaga e reserva juntas são aceitas', async () => {
    await assertSucceeds(lote(anon(), T, 'F001', 'p1', '0'))
  })
  it('vaga sozinha ou reserva sozinha é negada', async () => {
    await assertFails(lote(anon(), T, 'F001', 'p1', '0', {}, {}, 'vaga'))
    await assertFails(lote(anon(), T, 'F001', 'p1', '0', {}, {}, 'reserva'))
  })
  it('vaga ocupada não pode ser recriada por outra família', async () => {
    await assertSucceeds(lote(anon(), T, 'F001', 'p1', '0'))
    await assertFails(lote(anon(), TOUT, 'F002', 'p1', '0'))
  })
  it('reserva apontando para uma vaga que já existe é negada', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'eventos/casamento/presentes/p1/vagas/0'), { ocupada: true, familia: 'F002' }))
    await assertFails(lote(anon(), T, 'F001', 'p1', '0', {}, {}, 'reserva'))
  })
  it('números de vaga inválidos ou fora da quantidade são negados', async () => {
    for (const n of ['01', '-1', 'abc', '1']) await assertFails(lote(anon(), T, 'F001', 'p1', n, { vaga: Number(n) || 0 }))
    await assertSucceeds(lote(anon(), T, 'F001', 'p2', '1'))
    await assertFails(lote(anon(), T, 'F001', 'p2', '2'))
  })
  it('vaga em nome de outra família é negada', async () => {
    await assertFails(lote(anon(), T, 'F002', 'p1', '0'))
  })
  it('presente inativo ou inexistente é negado', async () => {
    await assertFails(lote(anon(), T, 'F001', 'p3', '0'))
    await assertFails(lote(anon(), T, 'F001', 'pxx', '0'))
  })
  it('família desativada não reserva', async () => {
    await assertFails(lote(anon(), TOFF, 'F003', 'p1', '0'))
  })
  it('família sem privado não reserva', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(ctx.firestore(), 'eventos/casamento/privado/F001')))
    await assertFails(lote(anon(), T, 'F001', 'p1', '0'))
  })
  it('pago:true, criadoEm do cliente, campo extra e nome longo são negados', async () => {
    await assertFails(lote(anon(), T, 'F001', 'p1', '0', { pago: true }))
    await assertFails(lote(anon(), T, 'F001', 'p1', '0', { criadoEm: new Date() }))
    await assertFails(lote(anon(), T, 'F001', 'p1', '0', { extra: 1 }))
    await assertFails(lote(anon(), T, 'F001', 'p1', '0', { nomeConvidado: 'a'.repeat(81) }))
    await assertFails(lote(anon(), T, 'F001', 'p1', '0', { nomeConvidado: '   ' }))
  })
  it('o prazo da resposta não vale para presentes', async () => {
    await env.withSecurityRulesDisabled(async (ctx) =>
      setDoc(doc(ctx.firestore(), 'eventos/casamento'), { dataLimite: new Date('2020-01-01'), mensagem: '' }),
    )
    await assertSucceeds(lote(anon(), T, 'F001', 'p1', '0'))
  })
})

describe('modo sugestões: convidado não reserva', () => {
  const setModo = (modo: string | null) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      const dados = modo === null ? { titulo: 'Casamento', tipo: 'casamento' } : { titulo: 'Casamento', tipo: 'casamento', modoPresentes: modo }
      await setDoc(doc(ctx.firestore(), 'eventos/casamento'), dados)
    })

  it('em modo "sugestoes", a reserva do convidado é negada', async () => {
    await setModo('sugestoes')
    await assertFails(lote(anon(), T, 'F001', 'p1', '0'))
  })
  it('o noivo ainda registra reserva no modo "sugestoes"', async () => {
    await setModo('sugestoes')
    await assertSucceeds(lote(noivo(), T, 'F001', 'p1', '0'))
  })
  it('modo "reserva" ou ausente continua aceitando a reserva do convidado', async () => {
    await setModo('reserva')
    await assertSucceeds(lote(anon(), T, 'F001', 'p1', '0'))
    await setModo(null)
    await assertSucceeds(lote(anon(), TOUT, 'F002', 'p2', '0'))
  })
})

describe('leitura e alteração depois de reservado', () => {
  beforeEach(async () => {
    await assertSucceeds(lote(anon(), T, 'F001', 'p1', '0'))
  })
  it('vagas e presentes são públicos; reservas, só da própria família ou dos noivos', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'eventos/casamento/presentes/p1')))
    await assertSucceeds(getDoc(doc(anon(), 'eventos/casamento/presentes/p1/vagas/0')))
    await assertSucceeds(getDoc(doc(anon(), `eventos/casamento/familias/${T}/reservas/p1_0`)))
    await assertSucceeds(getDocs(collectionGroup(anon(), 'vagas'))) // uma consulta só para todas as vagas
    await assertFails(getDocs(query(collectionGroup(anon(), 'reservas'), where('eventoId', '==', 'casamento'))))
    await assertSucceeds(getDocs(query(collectionGroup(noivo(), 'reservas'), where('eventoId', '==', 'casamento'))))
  })
  it('convidado não altera pago, não apaga reserva nem vaga, não regrava a vaga', async () => {
    await assertFails(updateDoc(doc(anon(), `eventos/casamento/familias/${T}/reservas/p1_0`), { pago: true }))
    await assertFails(deleteDoc(doc(anon(), `eventos/casamento/familias/${T}/reservas/p1_0`)))
    await assertFails(deleteDoc(doc(anon(), 'eventos/casamento/presentes/p1/vagas/0')))
    await assertFails(setDoc(doc(anon(), 'eventos/casamento/presentes/p1/vagas/0'), { ocupada: true, familia: 'F001' }))
  })
  it('noivo marca pago, mas só o campo pago; e libera apagando reserva e vaga', async () => {
    const db = noivo()
    await assertSucceeds(updateDoc(doc(db, `eventos/casamento/familias/${T}/reservas/p1_0`), { pago: true }))
    await assertFails(updateDoc(doc(db, `eventos/casamento/familias/${T}/reservas/p1_0`), { nomeConvidado: 'Outro' }))
    await assertSucceeds(deleteDoc(doc(db, `eventos/casamento/familias/${T}/reservas/p1_0`)))
    await assertSucceeds(deleteDoc(doc(db, 'eventos/casamento/presentes/p1/vagas/0')))
    await assertSucceeds(lote(anon(), TOUT, 'F002', 'p1', '0')) // a vaga liberada pode ser reservada de novo
  })
  it('depois de trocar o link, o token novo reserva e o antigo não', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, `eventos/casamento/familias/${T}`), { codigo: 'F001', nome: 'Família Teste', ingressoId: 'ingF001', ativa: false })
      await setDoc(doc(db, 'eventos/casamento/familias/tokenNovoInventado00000000000009'), { codigo: 'F001', nome: 'Família Teste', ingressoId: 'ingF001', ativa: true })
      await setDoc(doc(db, 'eventos/casamento/privado/F001'), { token: 'tokenNovoInventado00000000000009' })
    })
    await assertSucceeds(lote(anon(), 'tokenNovoInventado00000000000009', 'F001', 'p2', '0'))
    await assertFails(lote(anon(), T, 'F001', 'p2', '1'))
  })
})

describe('presentes (noivos)', () => {
  const valido = { titulo: 'Jogo de panelas', tipo: 'item', quantidade: 1, ativo: true }
  it('noivo cria presente válido; convidado não', async () => {
    await assertSucceeds(setDoc(doc(noivo(), 'eventos/casamento/presentes/novo'), valido))
    await assertFails(setDoc(doc(anon(), 'eventos/casamento/presentes/novo2'), valido))
  })
  it('quantidade 101, item com quantidade 2, link http ou javascript são negados', async () => {
    const db = noivo()
    await assertFails(setDoc(doc(db, 'eventos/casamento/presentes/a'), { ...valido, tipo: 'cota', quantidade: 101 }))
    await assertFails(setDoc(doc(db, 'eventos/casamento/presentes/b'), { ...valido, quantidade: 2 }))
    await assertFails(setDoc(doc(db, 'eventos/casamento/presentes/c'), { ...valido, link: 'http://loja.com/x' }))
    await assertFails(setDoc(doc(db, 'eventos/casamento/presentes/d'), { ...valido, link: 'javascript:alert(1)' }))
    await assertSucceeds(setDoc(doc(db, 'eventos/casamento/presentes/e'), { ...valido, link: 'https://loja.com/x' }))
  })
  it('presente nunca é apagado, só desativado', async () => {
    await assertFails(deleteDoc(doc(noivo(), 'eventos/casamento/presentes/p1')))
    await assertSucceeds(updateDoc(doc(noivo(), 'eventos/casamento/presentes/p1'), { ativo: false }))
  })
})

describe('reservarEm (transação) e concorrência', () => {
  it('uma reserva simples devolve ok e grava vaga e reserva', async () => {
    expect(await reservarEm(anon() as never, T, 'p1', 'Ana Teste')).toBe('ok')
    await env.withSecurityRulesDisabled(async (ctx) => {
      expect((await getDoc(doc(ctx.firestore(), 'eventos/casamento/presentes/p1/vagas/0'))).data()).toEqual({ ocupada: true, familia: 'F001', eventoId: 'casamento' })
      expect((await getDoc(doc(ctx.firestore(), `eventos/casamento/familias/${T}/reservas/p1_0`))).exists()).toBe(true)
    })
  })
  it('duas famílias disputando a última vaga: exatamente um ok e um esgotado', async () => {
    for (let i = 0; i < 4; i++) {
      await env.clearFirestore()
      await env.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore()
        await setDoc(doc(db, `eventos/casamento/familias/${T}`), { codigo: 'F001', nome: 'A', ingressoId: 'i1', ativa: true })
        await setDoc(doc(db, `eventos/casamento/familias/${TOUT}`), { codigo: 'F002', nome: 'B', ingressoId: 'i2', ativa: true })
        await setDoc(doc(db, 'eventos/casamento/privado/F001'), { token: T })
        await setDoc(doc(db, 'eventos/casamento/privado/F002'), { token: TOUT })
        await setDoc(doc(db, 'eventos/casamento/presentes/p1'), { titulo: 'x', tipo: 'item', quantidade: 1, ativo: true })
        await setDoc(doc(db, 'eventos/casamento'), { titulo: 'Casamento', tipo: 'casamento' })
      })
      const r = await Promise.all([reservarEm(anon() as never, T, 'p1', 'Ana'), reservarEm(anon() as never, TOUT, 'p1', 'Bia')])
      expect([...r].sort()).toEqual(['esgotado', 'ok'])
      await env.withSecurityRulesDisabled(async (ctx) => {
        const vagas = await getDocs(collectionGroup(ctx.firestore(), 'vagas'))
        const reservas = await getDocs(collectionGroup(ctx.firestore(), 'reservas'))
        expect([vagas.size, reservas.size]).toEqual([1, 1])
      })
    }
  })
  it('quantidade 2 com 3 chamadas: dois ok e um esgotado', async () => {
    const r = await Promise.all(
      [T, TOUT, T].map((t, i) => reservarEm(anon() as never, t, 'p2', `Pessoa ${i}`)),
    )
    expect(r.filter((x) => x === 'ok')).toHaveLength(2)
    expect(r.filter((x) => x === 'esgotado')).toHaveLength(1)
  })
  it('presente inativo não é reservável (erro, não "esgotado")', async () => {
    await expect(reservarEm(anon() as never, T, 'p3', 'Ana')).rejects.toThrow()
  })
  it('nome vazio é recusado antes de gravar', async () => {
    await expect(reservarEm(anon() as never, T, 'p1', '   ')).rejects.toThrow()
  })
})
