import { beforeEach, describe, expect, it } from 'vitest'
import {
  dividirEmLotes,
  planejarImportacao,
  planejarSubstituicao,
  type EstadoAtual,
  type LinhaPlanilha,
} from '../../src/domain/importacao'
import { Banco } from './simulador'

// Só dados inventados.
const linha = (n: number, codigo: string, fam: string, nome: string, extra: Partial<LinhaPlanilha> = {}): LinhaPlanilha => ({
  linha: n,
  codigo,
  codigoFamilia: fam,
  nome,
  adultos: 1,
  criancas: 0,
  ...extra,
})

const vazio = (): EstadoAtual => ({ familias: [], privado: {}, ingressos: {}, config: null })

let seq = 0
const gerar = () => `tok${String(++seq).padStart(29, '0')}`
beforeEach(() => {
  seq = 0
})

const evento = {
  dataCivil: '2028-10-21',
  igrejaData: '2028-10-28T11:00:00-03:00',
  festaHora: '12:00',
  roteiro: [{ hora: '11:00', texto: 'Cerimônia' }],
}

const base = [
  linha(5, 'C0001', 'F001', 'Ana Teste', { familia: 'Família Silva', telefone: '11900000001', convidadoDe: 'Alisson', mesa: 'Mesa 1' }),
  linha(6, 'C0002', 'F001', 'Bruno Teste', { familia: 'Família Silva', telefone: '11900000001', mesa: 'Mesa 1' }),
  linha(7, 'C0003', 'F002', 'Carla Teste', { criancas: 1, adultos: 0 }),
]

/** Importa e grava num banco simulado; devolve o banco e o plano. */
function importar(banco: Banco, linhas: LinhaPlanilha[], ev: any = evento) {
  const plano = planejarImportacao(linhas, banco.paraEstado(), ev, gerar)
  banco.aplicar(plano.operacoes)
  return plano
}

describe('erros que bloqueiam', () => {
  it('código repetido cita as duas linhas', () => {
    const p = planejarImportacao([linha(5, 'C0001', 'F001', 'A'), linha(9, 'C0001', 'F002', 'B')], vazio(), undefined, gerar)
    expect(p.erros.join(' ')).toMatch(/C0001.*5.*9/)
    expect(p.operacoes).toEqual([])
  })
  it('linha com nome e sem código', () => {
    const p = planejarImportacao([linha(8, '', 'F001', 'Sem Código')], vazio(), undefined, gerar)
    expect(p.erros.join(' ')).toMatch(/Linha 8.*sem código/)
  })
  it('adultos + crianças diferente de 1', () => {
    const p = planejarImportacao(
      [linha(5, 'C0001', 'F001', 'A', { adultos: 1, criancas: 1 }), linha(6, 'C0002', 'F001', 'B', { adultos: 0, criancas: 0 })],
      vazio(),
      undefined,
      gerar,
    )
    expect(p.erros.filter((e) => e.includes('cada linha deve ter uma pessoa'))).toHaveLength(2)
  })
  it('sem código de família e formatos inválidos', () => {
    const p = planejarImportacao([linha(5, 'C0001', '', 'A'), linha(6, 'x1', 'F001', 'B'), linha(7, 'C0003', 'fam', 'C')], vazio(), undefined, gerar)
    expect(p.erros.length).toBeGreaterThanOrEqual(3)
  })
  it('um código de família com dois grupos diferentes', () => {
    const p = planejarImportacao(
      [linha(5, 'C0001', 'F003', 'A', { familia: 'Silva' }), linha(6, 'C0002', 'F003', 'B', { familia: 'Souza' })],
      vazio(),
      undefined,
      gerar,
    )
    expect(p.erros.join(' ')).toMatch(/F003/)
  })
  it('evento sem data do civil bloqueia', () => {
    const p = planejarImportacao(base, vazio(), { ...evento, dataCivil: undefined }, gerar)
    expect(p.erros.join(' ')).toMatch(/Portal/)
  })
  it('linhas totalmente vazias são ignoradas', () => {
    const p = planejarImportacao([linha(5, 'C0001', 'F001', 'A'), linha(6, '', '', '')], vazio(), undefined, gerar)
    expect(p.erros).toEqual([])
  })
  it('mensagens não vazam telefone nem mesa', () => {
    const p = planejarImportacao(
      [
        linha(5, 'C0001', 'F001', 'A', { telefone: '11977776666', mesa: 'MesaSecreta', adultos: 3 }),
        linha(6, 'C0002', 'F001', 'B', { telefone: '11955554444', mesa: 'OutraMesa' }),
      ],
      vazio(),
      undefined,
      gerar,
    )
    const tudo = [...p.erros, ...p.avisos].join('|')
    expect(tudo).not.toMatch(/11977776666|11955554444|MesaSecreta|OutraMesa/)
  })
})

describe('primeira importação', () => {
  it('cria famílias, pessoas, privado, ingresso e evento', () => {
    const b = new Banco()
    const p = importar(b, base)
    expect(p.erros).toEqual([])
    expect(p.novas).toEqual(['C0001', 'C0002', 'C0003'])
    expect(p.familiasNovas).toEqual(['F001', 'F002'])
    const e = b.paraEstado()
    const f1 = e.familias.find((f) => f.codigo === 'F001')!
    expect(f1.ativa).toBe(true)
    expect(f1.nome).toBe('Família Silva')
    expect(f1.token).toMatch(/^tok/)
    expect(f1.ingressoId).not.toBe(f1.token)
    expect(f1.pessoas.map((x) => x.codigo).sort()).toEqual(['C0001', 'C0002'])
    const c = e.familias.find((f) => f.codigo === 'F002')!.pessoas[0]
    expect(c).toMatchObject({ tipo: 'crianca', presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha' })
    expect(e.privado.F001).toEqual({ token: f1.token, telefone: '11900000001', convidadoDe: 'Alisson', mesa: 'Mesa 1' })
    expect(e.ingressos[f1.ingressoId]).toMatchObject({ token: f1.token, nomeFamilia: 'Família Silva', mesa: 'Mesa 1', entraram: 0 })
    expect(e.config).toMatchObject({ dataCivil: '2028-10-21', mensagem: '' })
  })
  it('família sem grupo usa o nome da pessoa', () => {
    const b = new Banco()
    importar(b, [linha(5, 'C0003', 'F002', 'Carla Teste')])
    expect(b.paraEstado().familias[0].nome).toBe('Carla Teste')
  })
  it('família nova recebe token e ingressoId diferentes', () => {
    const b = new Banco()
    importar(b, base)
    const [f1, f2] = b.paraEstado().familias
    expect(new Set([f1.token, f1.ingressoId, f2.token, f2.ingressoId]).size).toBe(4)
  })
})

describe('reimportação', () => {
  it('o mesmo arquivo não muda nada', () => {
    const b = new Banco()
    importar(b, base)
    const p = importar(b, base)
    expect(p).toMatchObject({ erros: [], novas: [], alteradas: [], removidas: [], familiasNovas: [], operacoes: [], eventoAlterado: false })
  })
  it('espaços extras e células vazias não geram alterações', () => {
    const b = new Banco()
    importar(b, base)
    const p = importar(b, base.map((l) => ({ ...l, telefone: l.telefone ?? undefined })))
    expect(p.alteradas).toEqual([])
  })
  it('presença confirmada permanece após mudar nome e família na planilha', () => {
    const b = new Banco()
    importar(b, base)
    const antes = b.paraEstado().familias.find((f) => f.codigo === 'F001')!
    b.docs.set(`familias/${antes.token}/pessoas/C0001`, { ...b.docs.get(`familias/${antes.token}/pessoas/C0001`)!, presenca: 'confirmado' })
    const novo = [
      linha(5, 'C0001', 'F002', 'Ana T. Teste', { familia: 'Família Souza' }),
      base[1],
      base[2],
    ]
    const p = importar(b, novo)
    expect(p.erros).toEqual([])
    const e = b.paraEstado()
    const f2 = e.familias.find((f) => f.codigo === 'F002')!
    const ana = f2.pessoas.find((x) => x.codigo === 'C0001')!
    expect(ana).toMatchObject({ presenca: 'confirmado', nome: 'Ana T. Teste', removida: false })
    const velha = e.familias.find((f) => f.codigo === 'F001')!.pessoas.find((x) => x.codigo === 'C0001')!
    expect(velha).toMatchObject({ removida: true, movidaPara: 'F002' })
    expect(p.alteradas.find((a) => a.codigo === 'C0001')?.campos).toContain('familia')
  })
  it('mudar de família, voltar e mudar de novo preserva a presença', () => {
    const b = new Banco()
    importar(b, base)
    const tok = (cod: string) => b.paraEstado().familias.find((f) => f.codigo === cod)!.token
    b.docs.set(`familias/${tok('F001')}/pessoas/C0001`, { ...b.docs.get(`familias/${tok('F001')}/pessoas/C0001`)!, presenca: 'nao' })
    const em = (fam: string) => [linha(5, 'C0001', fam, 'Ana Teste'), base[1], base[2]]
    importar(b, em('F002'))
    importar(b, em('F001'))
    importar(b, em('F002'))
    const e = b.paraEstado()
    const ativas = e.familias.flatMap((f) => f.pessoas.filter((p) => p.codigo === 'C0001' && !p.removida))
    expect(ativas).toHaveLength(1)
    expect(ativas[0]).toMatchObject({ token: tok('F002'), presenca: 'nao' })
    expect(importar(b, em('F002')).operacoes).toEqual([])
  })
  it('pessoa ausente vira removida, sem apagar nada', () => {
    const b = new Banco()
    importar(b, base)
    const p = importar(b, [base[0], base[2]])
    expect(p.removidas).toEqual(['C0002'])
    const e = b.paraEstado()
    const bruno = e.familias.flatMap((f) => f.pessoas).find((x) => x.codigo === 'C0002')!
    expect(bruno.removida).toBe(true)
    expect(bruno.nome).toBe('Bruno Teste')
  })
  it('pessoa removida que volta é reativada com a presença de antes', () => {
    const b = new Banco()
    importar(b, base)
    const tok = b.paraEstado().familias.find((f) => f.codigo === 'F001')!.token
    b.docs.set(`familias/${tok}/pessoas/C0002`, { ...b.docs.get(`familias/${tok}/pessoas/C0002`)!, presenca: 'confirmado' })
    importar(b, [base[0], base[2]])
    const p = importar(b, base)
    expect(p.alteradas.find((a) => a.codigo === 'C0002')?.campos).toContain('removida')
    expect(b.docs.get(`familias/${tok}/pessoas/C0002`)).toMatchObject({ removida: false, presenca: 'confirmado' })
  })
  it('nome corrigido no portal é mantido e gera aviso', () => {
    const b = new Banco()
    importar(b, [linha(5, 'C0001', 'F001', 'Carlos')])
    const tok = b.paraEstado().familias[0].token
    const ref = `familias/${tok}/pessoas/C0001`
    b.docs.set(ref, { ...b.docs.get(ref)!, nome: 'Carlos Renato', nomeAnterior: 'Carlos' })
    const p = importar(b, [linha(5, 'C0001', 'F001', 'Carlos')])
    expect(p.avisos.join(' ')).toMatch(/C0001.*Carlos Renato/)
    expect(b.docs.get(ref)).toMatchObject({ nome: 'Carlos Renato', nomeAnterior: 'Carlos', nomeNaPlanilha: 'Carlos' })
    expect(p.operacoes).toEqual([])
  })
  it('nome mudado na planilha, sem correção no portal, atualiza o nome', () => {
    const b = new Banco()
    importar(b, [linha(5, 'C0001', 'F001', 'Carlos')])
    const p = importar(b, [linha(5, 'C0001', 'F001', 'Carlos Alberto')])
    expect(p.alteradas).toEqual([{ codigo: 'C0001', campos: ['nome'] }])
    const tok = b.paraEstado().familias[0].token
    expect(b.docs.get(`familias/${tok}/pessoas/C0001`)).toMatchObject({ nome: 'Carlos Alberto', nomeNaPlanilha: 'Carlos Alberto' })
  })
  it('pessoa adicionada pelo portal nunca vira removida nem é alterada', () => {
    const b = new Banco()
    importar(b, base)
    const tok = b.paraEstado().familias.find((f) => f.codigo === 'F001')!.token
    const ref = `familias/${tok}/pessoas/Pabcdefghijklmnopqrst`
    b.docs.set(ref, { nome: 'Gui Teste', tipo: 'adulto', presenca: 'confirmado', situacao: 'pendente', removida: false, origem: 'portal' })
    const p = importar(b, base)
    expect(p.removidas).toEqual([])
    expect(p.operacoes).toEqual([])
    expect(b.docs.get(ref)).toMatchObject({ removida: false })
  })
  it('família mantém token e ingressoId; entraram e primeiraEntrada não são tocados', () => {
    const b = new Banco()
    importar(b, base)
    const f = b.paraEstado().familias.find((x) => x.codigo === 'F001')!
    b.docs.set(`ingressos/${f.ingressoId}`, { ...b.docs.get(`ingressos/${f.ingressoId}`)!, entraram: 3, primeiraEntrada: 'x' })
    importar(b, [{ ...base[0], mesa: 'Mesa 9' }, { ...base[1], mesa: 'Mesa 9' }, base[2]])
    const f2 = b.paraEstado().familias.find((x) => x.codigo === 'F001')!
    expect(f2.token).toBe(f.token)
    expect(f2.ingressoId).toBe(f.ingressoId)
    expect(b.docs.get(`ingressos/${f.ingressoId}`)).toMatchObject({ entraram: 3, primeiraEntrada: 'x', mesa: 'Mesa 9' })
  })
  it('link trocado: família antiga inativa é ignorada', () => {
    const b = new Banco()
    importar(b, base)
    const antiga = b.paraEstado().familias.find((f) => f.codigo === 'F001')!
    b.docs.set(`familias/${antiga.token}`, { ...b.docs.get(`familias/${antiga.token}`)!, ativa: false })
    b.docs.set('familias/tokNOVO', { codigo: 'F001', nome: 'Família Silva', ingressoId: antiga.ingressoId, ativa: true })
    const p = importar(b, base)
    expect(p.familiasNovas).toEqual([])
    expect(p.erros).toEqual([])
  })
  it('duas famílias ativas com o mesmo código dão erro', () => {
    const b = new Banco()
    importar(b, base)
    b.docs.set('familias/tokDUP', { codigo: 'F001', nome: 'x', ingressoId: 'i', ativa: true })
    const p = planejarImportacao(base, b.paraEstado(), evento, gerar)
    expect(p.erros.join(' ')).toMatch(/F001/)
  })
})

describe('link trocado e mudança de família', () => {
  it('prefere a cópia da família ativa, não a da família desativada', () => {
    const b = new Banco()
    importar(b, base)
    const velha = b.paraEstado().familias.find((f) => f.codigo === 'F001')!
    // trocarLink: nova pasta ativa com as respostas atuais; a antiga fica inativa, mas com cópia desatualizada
    b.docs.set(`familias/${velha.token}`, { ...b.docs.get(`familias/${velha.token}`)!, ativa: false })
    b.docs.set('familias/tokNOVO', { codigo: 'F001', nome: 'Família Silva', ingressoId: velha.ingressoId, ativa: true })
    const antiga = b.docs.get(`familias/${velha.token}/pessoas/C0001`)!
    b.docs.set(`familias/${velha.token}/pessoas/C0001`, { ...antiga, presenca: 'confirmado' })
    b.docs.set('familias/tokNOVO/pessoas/C0001', { ...antiga, presenca: 'nao' })
    b.docs.set('familias/tokNOVO/pessoas/C0002', { ...b.docs.get(`familias/${velha.token}/pessoas/C0002`)! })
    importar(b, [linha(5, 'C0001', 'F002', 'Ana Teste'), base[1], base[2]])
    const f2 = b.paraEstado().familias.find((f) => f.codigo === 'F002')!
    expect(f2.pessoas.find((p) => p.codigo === 'C0001')).toMatchObject({ presenca: 'nao', removida: false })
  })
})

describe('idade da criança', () => {
  const crianca = (idade?: number, extra: Partial<LinhaPlanilha> = {}) =>
    linha(7, 'C0003', 'F002', 'Carla Teste', { adultos: 0, criancas: 1, ...(idade !== undefined ? { idade } : {}), ...extra })
  const ref = (b: Banco) => {
    const tok = b.paraEstado().familias.find((f) => f.codigo === 'F002')!.token
    return `familias/${tok}/pessoas/C0003`
  }

  it('pessoa nova grava idade e idadeNaPlanilha', () => {
    const b = new Banco()
    importar(b, [crianca(5)])
    expect(b.docs.get(ref(b))).toMatchObject({ idade: 5, idadeNaPlanilha: 5 })
  })
  it('criança sem idade: um aviso agregado, sem erro', () => {
    const p = planejarImportacao([crianca(), linha(8, 'C0004', 'F003', 'Davi Teste', { adultos: 0, criancas: 1 })], vazio(), undefined, gerar)
    expect(p.erros).toEqual([])
    expect(p.avisos.filter((a) => /sem idade/.test(a))).toHaveLength(1)
    expect(p.avisos.join(' ')).toMatch(/2 crianças/)
  })
  it('idade inválida é erro e bloqueia', () => {
    const p = planejarImportacao([crianca(undefined, { idadeTexto: 'cinco' })], vazio(), undefined, gerar)
    expect(p.erros.join(' ')).toMatch(/Linha 7.*idade/)
    expect(p.operacoes).toEqual([])
  })
  it('adulto com idade: aviso e o valor é ignorado', () => {
    const b = new Banco()
    const p = importar(b, [linha(5, 'C0001', 'F001', 'Ana Teste', { idade: 30 })])
    expect(p.avisos.join(' ')).toMatch(/Linha 5.*adulto/)
    const tok = b.paraEstado().familias[0].token
    expect(b.docs.get(`familias/${tok}/pessoas/C0001`)).not.toHaveProperty('idade')
  })
  it('planilha muda e o convidado não corrigiu: atualiza', () => {
    const b = new Banco()
    importar(b, [crianca(5)])
    const p = importar(b, [crianca(6)])
    expect(p.alteradas).toEqual([{ codigo: 'C0003', campos: ['idade'] }])
    expect(b.docs.get(ref(b))).toMatchObject({ idade: 6, idadeNaPlanilha: 6 })
  })
  it('convidado corrigiu a idade: é mantida e a planilha avisa', () => {
    const b = new Banco()
    importar(b, [crianca(5)])
    b.docs.set(ref(b), { ...b.docs.get(ref(b))!, idade: 7 })
    const p = importar(b, [crianca(5)])
    expect(p.operacoes).toEqual([])
    const p2 = importar(b, [crianca(4)])
    expect(p2.avisos.join(' ')).toMatch(/C0003.*idade informada no portal mantida/)
    expect(b.docs.get(ref(b))).toMatchObject({ idade: 7, idadeNaPlanilha: 4 })
  })
  it('convidado informou a idade e a planilha está vazia: nada muda, sem ruído', () => {
    const b = new Banco()
    importar(b, [crianca()])
    b.docs.set(ref(b), { ...b.docs.get(ref(b))!, idade: 3 })
    const p = importar(b, [crianca()])
    expect(p.operacoes).toEqual([])
    expect(p.avisos.join(' ')).not.toMatch(/mantida/)
  })
  it('planilha passa a dizer o mesmo valor do convidado: convergem', () => {
    const b = new Banco()
    importar(b, [crianca(5)])
    b.docs.set(ref(b), { ...b.docs.get(ref(b))!, idade: 7 })
    importar(b, [crianca(7)])
    expect(b.docs.get(ref(b))).toMatchObject({ idade: 7, idadeNaPlanilha: 7 })
    expect(importar(b, [crianca(8)]).alteradas).toEqual([{ codigo: 'C0003', campos: ['idade'] }])
  })
  it('mudar para adulto apaga idade e idadeNaPlanilha', () => {
    const b = new Banco()
    importar(b, [crianca(5)])
    importar(b, [linha(7, 'C0003', 'F002', 'Carla Teste', { idade: 5 })])
    expect(b.docs.get(ref(b))).not.toHaveProperty('idade')
    expect(b.docs.get(ref(b))).not.toHaveProperty('idadeNaPlanilha')
  })
  it('mudar de família leva a idade', () => {
    const b = new Banco()
    importar(b, [crianca(5), linha(5, 'C0001', 'F001', 'Ana Teste')])
    importar(b, [crianca(5, { codigoFamilia: 'F001' }), linha(5, 'C0001', 'F001', 'Ana Teste')])
    const tok = b.paraEstado().familias.find((f) => f.codigo === 'F001')!.token
    expect(b.docs.get(`familias/${tok}/pessoas/C0003`)).toMatchObject({ idade: 5, idadeNaPlanilha: 5, removida: false })
  })
})

describe('prévia detalhada', () => {
  const linhas = [
    linha(5, 'C0001', 'F001', 'Ana Teste', { familia: 'Família Silva', telefone: '11900000001', convidadoDe: 'Alisson', mesa: 'Mesa 1' }),
    linha(6, 'C0002', 'F001', 'Bruno Teste', { familia: 'Família Silva', convidadoDe: 'Alisson' }),
    linha(7, 'C0003', 'F002', 'Carla Teste', { adultos: 0, criancas: 1, idade: 6, convidadoDe: 'Thais' }),
    linha(8, 'C0004', 'F003', 'Davi Teste', { adultos: 0, criancas: 1, convidadoDe: 'Casal' }),
  ]
  it('traz totais: pessoas, famílias, adultos, crianças e crianças sem idade', () => {
    const p = planejarImportacao(linhas, vazio(), evento, gerar)
    expect(p.resumo).toMatchObject({ pessoas: 4, familias: 3, adultos: 2, criancas: 2, criancasSemIdade: 1, comTelefone: 1, semTelefone: 2 })
    expect(p.resumo.convidadoDe).toEqual({ Alisson: 2, Thais: 1, Casal: 1 })
  })
  it('lista cada família com os nomes das pessoas, tipo, idade e situação', () => {
    const p = planejarImportacao(linhas, vazio(), evento, gerar)
    const silva = p.familias.find((f) => f.codigo === 'F001')!
    expect(silva).toMatchObject({ nome: 'Família Silva', situacao: 'nova', mesa: 'Mesa 1', convidadoDe: 'Alisson' })
    expect(silva.pessoas.map((x) => x.nome)).toEqual(['Ana Teste', 'Bruno Teste'])
    expect(silva.pessoas[0]).toMatchObject({ codigo: 'C0001', tipo: 'adulto', mudanca: 'nova' })
    const carla = p.familias.find((f) => f.codigo === 'F002')!.pessoas[0]
    expect(carla).toMatchObject({ tipo: 'crianca', idade: 6 })
  })
  it('nunca leva o número de telefone para a prévia', () => {
    const p = planejarImportacao(linhas, vazio(), evento, gerar)
    expect(JSON.stringify({ r: p.resumo, f: p.familias, d: p.removidasDetalhe })).not.toContain('11900000001')
    expect(p.familias.find((f) => f.codigo === 'F001')!.temTelefone).toBe(true)
  })
  it('reimportar o mesmo arquivo marca tudo como "igual"', () => {
    const b = new Banco()
    importar(b, linhas)
    const p = planejarImportacao(linhas, b.paraEstado(), evento, gerar)
    expect(p.familias.every((f) => f.situacao === 'igual' && f.pessoas.every((x) => x.mudanca === 'igual'))).toBe(true)
  })
  it('mudanças aparecem: nome mudado é "alterada", ausente vai para removidasDetalhe com nome', () => {
    const b = new Banco()
    importar(b, linhas)
    const novo = [{ ...linhas[0], nome: 'Ana T. Teste' }, linhas[2], linhas[3]]
    const p = planejarImportacao(novo, b.paraEstado(), evento, gerar)
    expect(p.familias.find((f) => f.codigo === 'F001')!.pessoas[0].mudanca).toBe('alterada')
    expect(p.removidasDetalhe).toEqual([{ codigo: 'C0002', nome: 'Bruno Teste', familia: 'Família Silva' }])
  })
  it('família nova numa reimportação aparece como "nova"', () => {
    const b = new Banco()
    importar(b, linhas.slice(0, 2))
    const p = planejarImportacao(linhas, b.paraEstado(), evento, gerar)
    expect(p.familias.find((f) => f.codigo === 'F002')!.situacao).toBe('nova')
    expect(p.familias.find((f) => f.codigo === 'F001')!.situacao).toBe('igual')
  })
  it('mesa sem valor calculado vira um aviso só, com a quantidade de linhas', () => {
    const muitas = Array.from({ length: 5 }, (_, i) => linha(5 + i, `C000${i + 1}`, `F00${i + 1}`, `P${i}`, { mesaProblema: 'sem_valor' as const }))
    const p = planejarImportacao(muitas, vazio(), undefined, gerar)
    const avisosMesa = p.avisos.filter((a) => /mesa/i.test(a))
    expect(avisosMesa).toHaveLength(1)
    expect(avisosMesa[0]).toMatch(/5 linhas/)
    expect(avisosMesa[0]).toMatch(/Ctrl\+S|salve/)
  })
})

describe('evento quando a planilha não tem aba Portal', () => {
  it('primeira importação (sem config): grava as datas padrão e avisa', () => {
    const p = planejarImportacao(base, vazio(), undefined, gerar)
    expect(p.eventoAlterado).toBe(true)
    const cfg = p.operacoes.find((o) => o.caminho === 'config/publico')!
    expect(cfg.dados).toMatchObject({ dataCivil: '2028-10-21', igrejaData: '2028-10-28T11:00:00-03:00', festaHora: '12:00', mensagem: '' })
    expect(p.avisos.join(' ')).toMatch(/aba Portal/i)
  })
  it('com evento já gravado, não mexe em nada do evento', () => {
    const b = new Banco()
    importar(b, base)
    b.docs.set('config/publico', { ...b.docs.get('config/publico')!, igrejaNome: 'Igreja Teste', roteiro: [{ hora: '11:00', texto: 'x' }] })
    const p = planejarImportacao(base, b.paraEstado(), undefined, gerar)
    expect(p.eventoAlterado).toBe(false)
    expect(p.operacoes).toEqual([])
  })
  it('evento da planilha sem roteiro (sem coluna "Mostrar no site") não apaga o roteiro gravado', () => {
    const b = new Banco()
    importar(b, base)
    b.docs.set('config/publico', { ...b.docs.get('config/publico')!, roteiro: [{ hora: '11:00', texto: 'Cerimônia' }] })
    const { roteiro: _r, ...semRoteiro } = evento
    const p = planejarImportacao(base, b.paraEstado(), semRoteiro as never, gerar)
    expect(p.operacoes.find((o) => o.caminho === 'config/publico')?.apagarCampos ?? []).not.toContain('roteiro')
    expect(b.docs.get('config/publico')).toMatchObject({ roteiro: [{ hora: '11:00', texto: 'Cerimônia' }] })
  })
})

describe('evento: locais e datas', () => {
  it('com aba Portal, campos de local vazios NÃO apagam o que foi salvo no painel', () => {
    const b = new Banco()
    importar(b, base)
    b.docs.set('config/publico', { ...b.docs.get('config/publico')!, igrejaNome: 'Igreja Teste', igrejaEndereco: 'Rua A', festaLocal: 'Salão', festaEndereco: 'Rua B', horaCivil: '09:30' })
    const p = planejarImportacao(base, b.paraEstado(), { ...evento, igrejaData: '2028-10-28T10:00:00-03:00' }, gerar)
    const op = p.operacoes.find((o) => o.caminho === 'config/publico')!
    for (const k of ['igrejaNome', 'igrejaEndereco', 'festaLocal', 'festaEndereco', 'horaCivil']) expect(op.apagarCampos ?? []).not.toContain(k)
    expect(op.dados).toMatchObject({ igrejaData: '2028-10-28T10:00:00-03:00' })
  })
  it('com aba Portal, local preenchido na planilha manda', () => {
    const b = new Banco()
    importar(b, base)
    const p = planejarImportacao(base, b.paraEstado(), { ...evento, igrejaNome: 'Igreja da Planilha' }, gerar)
    expect(p.operacoes.find((o) => o.caminho === 'config/publico')!.dados).toMatchObject({ igrejaNome: 'Igreja da Planilha' })
  })
  it('config criada só com mensagem e Pix (antes da primeira importação) ainda recebe as datas padrão', () => {
    const estado: EstadoAtual = { ...vazio(), config: { mensagem: 'Oi', pixChave: 'k' } as never }
    const p = planejarImportacao(base, estado, undefined, gerar)
    const op = p.operacoes.find((o) => o.caminho === 'config/publico')!
    expect(op.dados).toMatchObject({ dataCivil: '2028-10-21', igrejaData: '2028-10-28T11:00:00-03:00', festaHora: '12:00' })
    expect(op.dados).not.toHaveProperty('mensagem')
    expect(op.dados).not.toHaveProperty('pixChave')
  })
})

describe('substituir a importação anterior', () => {
  const antigas = [
    linha(5, 'C0001', 'F001', 'Ana Antiga', { familia: 'Grupo Velho', telefone: '11900000001' }),
    linha(6, 'C0002', 'F002', 'Bruno Antigo', { familia: 'Outro Velho' }),
    linha(7, 'C0003', 'F003', 'Carla Antiga', { adultos: 0, criancas: 1 }),
  ]
  const novas = [
    linha(5, 'C0001', 'F001', 'Thais Nova', { familia: 'Noivos' }),
    linha(6, 'C0002', 'F001', 'Alisson Novo', { familia: 'Noivos' }),
  ]
  const estadoComDados = () => {
    const b = new Banco()
    importar(b, antigas)
    const e = b.paraEstado()
    // respostas, reserva e vaga já existentes
    e.familias[0].pessoas[0].presenca = 'confirmado'
    e.reservas = [`familias/${e.familias[0].token}/reservas/p1_0`]
    e.vagas = ['presentes/p1/vagas/0']
    e.ingressos[e.familias[0].ingressoId] = { ...e.ingressos[e.familias[0].ingressoId], entraram: 2 }
    return e
  }

  it('apaga famílias, pessoas, privado, ingressos, reservas e vagas antigos e grava só a planilha nova', () => {
    const atual = estadoComDados()
    const plano = planejarSubstituicao(novas, atual, evento, gerar)
    expect(plano.erros).toEqual([])
    const b = Banco.de(atual)
    b.aplicar(plano.operacoes)
    const e = b.paraEstado()
    expect(e.familias).toHaveLength(1)
    expect(e.familias[0]).toMatchObject({ codigo: 'F001', nome: 'Noivos' })
    expect(e.familias[0].pessoas.map((p) => p.nome).sort()).toEqual(['Alisson Novo', 'Thais Nova'])
    expect(Object.keys(e.privado)).toEqual(['F001'])
    expect(Object.keys(e.ingressos)).toHaveLength(1)
    expect([...b.docs.keys()].some((k) => k.includes('reservas') || k.includes('vagas'))).toBe(false)
    for (const p of e.familias[0].pessoas) expect(p).toMatchObject({ presenca: 'aguardando', situacao: 'aprovada', removida: false })
  })
  it('famílias novas ganham links novos, diferentes dos antigos (os antigos deixam de valer)', () => {
    const atual = estadoComDados()
    const antigos = new Set(atual.familias.flatMap((f) => [f.token, f.ingressoId]))
    const plano = planejarSubstituicao(novas, atual, evento, gerar)
    const b = Banco.de(atual)
    b.aplicar(plano.operacoes)
    const f = b.paraEstado().familias[0]
    expect(antigos.has(f.token)).toBe(false)
    expect(antigos.has(f.ingressoId)).toBe(false)
  })
  it('conta o que será perdido: respostas, pedidos do portal, reservas, vagas e entradas', () => {
    const atual = estadoComDados()
    atual.familias[1].pessoas.push({ codigo: 'Pabcdefghijklmnopqrs', nome: 'Gui', tipo: 'adulto', presenca: 'confirmado', situacao: 'pendente', removida: false, origem: 'portal', token: atual.familias[1].token } as never)
    const p = planejarSubstituicao(novas, atual, evento, gerar)
    expect(p.substituicao!.perdas).toEqual({ familias: 3, pessoas: 4, respostas: 2, pedidosDoPortal: 1, reservas: 1, reservasPagas: 0, vagas: 1, entradas: 2 })
  })
  it('as exclusões vêm antes das gravações, e filhos antes dos pais', () => {
    const atual = estadoComDados()
    const ops = planejarSubstituicao(novas, atual, evento, gerar).operacoes
    const ultimaExclusao = ops.map((o) => !!o.excluir).lastIndexOf(true)
    const primeiraGravacao = ops.findIndex((o) => !o.excluir)
    expect(ultimaExclusao).toBeLessThan(primeiraGravacao)
    const pos = (frag: string) => ops.findIndex((o) => o.excluir && o.caminho.includes(frag))
    expect(pos('/pessoas/')).toBeLessThan(ops.findIndex((o) => o.excluir && /^familias\/[^/]+$/.test(o.caminho)))
    expect(pos('/reservas/')).toBeLessThan(ops.findIndex((o) => o.excluir && /^familias\/[^/]+$/.test(o.caminho)))
  })
  it('não apaga o evento (mensagem, foto, Pix) nem nada fora da importação', () => {
    const atual = estadoComDados()
    atual.config = { mensagem: 'Oi', pixChave: 'k', dataCivil: '2028-10-21', igrejaData: '2028-10-28T11:00:00-03:00', festaHora: '12:00', roteiro: [] }
    const ops = planejarSubstituicao(novas, atual, evento, gerar).operacoes
    expect(ops.filter((o) => o.excluir).every((o) => /^(familias|privado|ingressos)\//.test(o.caminho) || /^presentes\/[^/]+\/vagas\//.test(o.caminho))).toBe(true)
    expect(ops.some((o) => o.excluir && (o.caminho.startsWith('config') || o.caminho.startsWith('autorizados') || /^presentes\/[^/]+$/.test(o.caminho)))).toBe(false)
    const b = Banco.de(atual)
    b.aplicar(ops)
    expect(b.docs.get('config/publico')).toMatchObject({ mensagem: 'Oi', pixChave: 'k' })
  })
  it('planilha sem nenhuma pessoa é erro e nada é apagado', () => {
    const atual = estadoComDados()
    const plano = planejarSubstituicao([linha(5, '', '', ''), linha(6, '', '', '')], atual, evento, gerar)
    expect(plano.erros.join(' ')).toMatch(/nenhuma pessoa/i)
    expect(plano.operacoes).toEqual([])
    expect(plano.substituicao).toBeUndefined()
  })
  it('planilha com bem menos pessoas que a atual gera um aviso forte', () => {
    const atual = estadoComDados() // 3 pessoas
    const plano = planejarSubstituicao([novas[0]], atual, evento, gerar) // 1 pessoa: menos da metade
    expect(plano.avisos.join(' ')).toMatch(/bem menos pessoas/i)
    const normal = planejarSubstituicao(novas, atual, evento, gerar) // 2 de 3
    expect(normal.avisos.join(' ')).not.toMatch(/bem menos pessoas/i)
  })
  it('conta as reservas já pagas separadamente', () => {
    const atual = estadoComDados()
    atual.reservasPagas = 1
    expect(planejarSubstituicao(novas, atual, evento, gerar).substituicao!.perdas.reservasPagas).toBe(1)
  })
  it('com erros na planilha nada é apagado', () => {
    const atual = estadoComDados()
    const plano = planejarSubstituicao([linha(5, 'C0001', 'F001', 'A'), linha(9, 'C0001', 'F002', 'B')], atual, evento, gerar)
    expect(plano.erros.length).toBeGreaterThan(0)
    expect(plano.operacoes).toEqual([])
  })
  it('refazer depois de falha no meio converge para o mesmo resultado', () => {
    const atual = estadoComDados()
    const b = Banco.de(atual)
    const p1 = planejarSubstituicao(novas, b.paraEstado(), evento, gerar)
    b.aplicar(p1.operacoes.slice(0, Math.floor(p1.operacoes.length / 2)))
    const p2 = planejarSubstituicao(novas, b.paraEstado(), evento, gerar)
    b.aplicar(p2.operacoes)
    const e = b.paraEstado()
    expect(e.familias).toHaveLength(1)
    expect(e.familias[0].pessoas).toHaveLength(2)
  })
})

describe('evento', () => {
  it('não sobrescreve mensagem, foto, Pix nem dataLimite', () => {
    const b = new Banco()
    importar(b, base)
    b.docs.set('config/publico', { ...b.docs.get('config/publico')!, mensagem: 'Oi', pixChave: 'k', pixNome: 'n', fotoDataUrl: 'f', dataLimite: 'dl' })
    const p = importar(b, base, { ...evento, igrejaNome: 'Igreja Teste' })
    expect(p.eventoAlterado).toBe(true)
    expect(b.docs.get('config/publico')).toMatchObject({ mensagem: 'Oi', pixChave: 'k', pixNome: 'n', fotoDataUrl: 'f', dataLimite: 'dl', igrejaNome: 'Igreja Teste' })
  })
  it('campo de local apagado na planilha NÃO é removido do portal (também é editado no painel)', () => {
    const b = new Banco()
    importar(b, base, { ...evento, igrejaNome: 'Igreja Teste' })
    importar(b, base, evento)
    expect(b.docs.get('config/publico')).toHaveProperty('igrejaNome')
  })
})

describe('privado e telefones', () => {
  it('telefone e mesa nunca vão para familias nem pessoas', () => {
    const b = new Banco()
    importar(b, base)
    for (const [caminho, d] of b.docs) {
      if (caminho.startsWith('familias/')) {
        const json = JSON.stringify(d)
        expect(json).not.toMatch(/11900000001|Mesa 1|Alisson/)
      }
    }
  })
  it('telefones divergentes na família geram aviso sem o número', () => {
    const p = planejarImportacao(
      [linha(5, 'C0001', 'F001', 'A', { telefone: '11911110000' }), linha(6, 'C0002', 'F001', 'B', { telefone: '11922220000' })],
      vazio(),
      undefined,
      gerar,
    )
    expect(p.avisos.join(' ')).toMatch(/F001/)
    expect(p.avisos.join(' ')).not.toMatch(/1191111|1192222/)
  })
})

describe('falha parcial', () => {
  it('refazer o plano depois de gravar só parte completa o restante', () => {
    const completo = new Banco()
    importar(completo, base)
    seq = 0

    const plano = planejarImportacao(base, vazio(), evento, gerar)
    for (const corte of [1, 3, 5, plano.operacoes.length - 1]) {
      seq = 0
      const parcial = new Banco()
      const p1 = planejarImportacao(base, parcial.paraEstado(), evento, gerar)
      parcial.aplicar(p1.operacoes.slice(0, corte))
      const p2 = planejarImportacao(base, parcial.paraEstado(), evento, gerar)
      parcial.aplicar(p2.operacoes)
      const p3 = planejarImportacao(base, parcial.paraEstado(), evento, gerar)
      expect(p3.operacoes).toEqual([])
      expect(parcial.paraEstado().familias.length).toBe(2)
      expect(parcial.paraEstado().familias.flatMap((f) => f.pessoas).length).toBe(3)
    }
  })
})

describe('lotes', () => {
  it('401 operações viram 2 lotes de até 400', () => {
    const ops = Array.from({ length: 401 }, (_, i) => ({ caminho: `x/${i}`, dados: {} }))
    const lotes = dividirEmLotes(ops, 400)
    expect(lotes.map((l) => l.length)).toEqual([400, 1])
  })
})
