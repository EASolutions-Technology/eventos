import type { ConfigPublica, Familia, Pessoa } from './tipos'
import { novoToken } from './token'

export interface LinhaPlanilha {
  linha: number
  codigo: string
  codigoFamilia: string
  nome: string
  familia?: string
  convidadoDe?: string
  telefone?: string
  mesa?: string
  adultos: number
  criancas: number
  /** Problema ao ler a mesa (fórmula): sem valor calculado ou erro do Excel. */
  mesaProblema?: 'sem_valor' | 'erro'
  /** Idade da criança (0 a 17). Texto da planilha que não deu para entender fica em idadeTexto. */
  idade?: number
  idadeTexto?: string
}

export interface PessoaAtual extends Pessoa {
  token: string
}
export interface FamiliaAtual extends Familia {
  token: string
  pessoas: PessoaAtual[]
}
export interface PrivadoAtual {
  token: string
  telefone?: string
  convidadoDe?: string
  mesa?: string
}
export interface IngressoAtual {
  token: string
  nomeFamilia: string
  mesa?: string
  entraram?: number
  primeiraEntrada?: unknown
}
export interface EstadoAtual {
  familias: FamiliaAtual[]
  privado: Record<string, PrivadoAtual>
  ingressos: Record<string, IngressoAtual>
  config: Partial<ConfigPublica> | null
  /** Só para "substituir tudo": caminhos das reservas (familias/{token}/reservas/{id}) e das vagas ocupadas. */
  reservas?: string[]
  vagas?: string[]
  /** Quantas dessas reservas já estão marcadas como pagas. */
  reservasPagas?: number
}

/** Uma gravação com merge: campos de `dados` são escritos, os de `apagarCampos` removidos. */
export interface Operacao {
  caminho: string
  dados: Record<string, unknown>
  apagarCampos?: string[]
  /** Apaga o documento inteiro (só no modo "substituir tudo"). */
  excluir?: boolean
}

/** O que a substituição vai apagar, para o noivo ver antes de confirmar. */
export interface PerdasSubstituicao {
  familias: number
  pessoas: number
  /** Pessoas que já responderam "vou" ou "não vou". */
  respostas: number
  pedidosDoPortal: number
  reservas: number
  /** Das reservas, quantas já foram marcadas como pagas. */
  reservasPagas: number
  vagas: number
  /** Soma das pessoas que já entraram na festa. */
  entradas: number
}

export interface PessoaPrevia {
  codigo: string
  nome: string
  tipo: 'adulto' | 'crianca'
  idade?: number
  mudanca: 'nova' | 'alterada' | 'igual'
}
export interface FamiliaPrevia {
  codigo: string
  nome: string
  situacao: 'nova' | 'alterada' | 'igual'
  mesa?: string
  convidadoDe?: string
  /** Só diz se há telefone; o número nunca vai para a prévia. */
  temTelefone: boolean
  pessoas: PessoaPrevia[]
}
export interface ResumoPrevia {
  pessoas: number
  familias: number
  adultos: number
  criancas: number
  criancasSemIdade: number
  comTelefone: number
  semTelefone: number
  convidadoDe: Record<string, number>
  removidas: number
}

export interface PlanoImportacao {
  erros: string[]
  avisos: string[]
  novas: string[]
  alteradas: { codigo: string; campos: string[] }[]
  removidas: string[]
  familiasNovas: string[]
  familiasAlteradas: string[]
  privadoAlterado: string[]
  eventoAlterado: boolean
  operacoes: Operacao[]
  /** Para a tela de prévia: totais, famílias com nomes e quem será marcado como removido. */
  resumo: ResumoPrevia
  familias: FamiliaPrevia[]
  /** Presente só no modo "substituir tudo". */
  substituicao?: { perdas: PerdasSubstituicao }
  removidasDetalhe: { codigo: string; nome: string; familia: string }[]
}

/** Datas do casamento, usadas se a planilha não tiver aba Portal na primeira importação. */
export const EVENTO_PADRAO: Partial<ConfigPublica> = {
  dataCivil: '2028-10-21',
  igrejaData: '2028-10-28T11:00:00-03:00',
  festaHora: '12:00',
  roteiro: [],
}

const RE_COD = /^C\d{4}$/
const RE_FAM = /^F\d{3}$/

const primeiro = <T>(xs: (T | undefined)[]): T | undefined => xs.find((x) => x !== undefined && x !== '')
const unicos = (xs: (string | undefined)[]): string[] => [...new Set(xs.filter((x): x is string => !!x))]
/** Comparação profunda sem depender da ordem das chaves. */
export function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a as object), kb = Object.keys(b as object)
  return ka.length === kb.length && ka.every((k) => igual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}
const listaLinhas = (ls: LinhaPlanilha[]) => ls.map((l) => l.linha).join(' e ')

export function dividirEmLotes<T>(itens: T[], tamanho = 400): T[][] {
  const lotes: T[][] = []
  for (let i = 0; i < itens.length; i += tamanho) lotes.push(itens.slice(i, i + tamanho))
  return lotes
}

function planoVazio(erros: string[], avisos: string[]): PlanoImportacao {
  return {
    erros, avisos, novas: [], alteradas: [], removidas: [], familiasNovas: [],
    familiasAlteradas: [], privadoAlterado: [], eventoAlterado: false, operacoes: [],
    resumo: { pessoas: 0, familias: 0, adultos: 0, criancas: 0, criancasSemIdade: 0, comTelefone: 0, semTelefone: 0, convidadoDe: {}, removidas: 0 },
    familias: [], removidasDetalhe: [],
  }
}

interface FamPlano {
  codigo: string
  nome: string
  linhas: LinhaPlanilha[]
  token: string
  ingressoId: string
  existente?: FamiliaAtual
}

export function planejarImportacao(
  linhasBrutas: LinhaPlanilha[],
  atual: EstadoAtual,
  evento?: Partial<ConfigPublica>,
  gerar: () => string = novoToken,
): PlanoImportacao {
  const erros: string[] = []
  const avisos: string[] = []

  // ---------- validação ----------
  const linhas: LinhaPlanilha[] = []
  for (const l of linhasBrutas) {
    if (!l.nome && !l.codigo) continue
    if (!l.nome) {
      avisos.push(`Linha ${l.linha}: código ${l.codigo} sem nome; a linha foi ignorada.`)
      continue
    }
    if (!l.codigo) {
      erros.push(`Linha ${l.linha}: "${l.nome}" sem código. Rode a preparação da planilha.`)
      continue
    }
    linhas.push(l)
  }

  const porCodigo = new Map<string, LinhaPlanilha[]>()
  for (const l of linhas) porCodigo.set(l.codigo, [...(porCodigo.get(l.codigo) ?? []), l])
  for (const [c, ls] of porCodigo) {
    if (ls.length > 1) erros.push(`Código ${c} repetido nas linhas ${listaLinhas(ls)}.`)
  }
  const mesasSemValor: number[] = []
  for (const l of linhas) {
    if (!RE_COD.test(l.codigo)) erros.push(`Linha ${l.linha}: código "${l.codigo}" fora do formato C0000.`)
    if (!l.codigoFamilia) erros.push(`Linha ${l.linha}: sem código de família.`)
    else if (!RE_FAM.test(l.codigoFamilia)) erros.push(`Linha ${l.linha}: código de família fora do formato F000.`)
    if (!Number.isInteger(l.adultos) || !Number.isInteger(l.criancas) || l.adultos + l.criancas !== 1) {
      erros.push(`Linha ${l.linha}: cada linha deve ter uma pessoa (adultos + crianças = 1).`)
    }
    if (l.idadeTexto !== undefined) erros.push(`Linha ${l.linha}: idade inválida (use um número de 0 a 17, "5 anos" ou "6 meses").`)
    if (l.criancas === 0 && l.idade !== undefined) avisos.push(`Linha ${l.linha}: idade informada para um adulto; foi ignorada.`)
    if (l.mesaProblema === 'erro') avisos.push(`Linha ${l.linha}: a mesa tem erro no Excel e foi tratada como vazia.`)
    if (l.mesaProblema === 'sem_valor') mesasSemValor.push(l.linha)
  }

  if (mesasSemValor.length) {
    avisos.push(`Mesa sem valor calculado em ${mesasSemValor.length} linhas: abra a planilha no Excel e salve (Ctrl+S) antes de importar, senão as mesas entram vazias.`)
  }
  const semIdade = linhas.filter((l) => l.criancas === 1 && l.idade === undefined && l.idadeTexto === undefined)
  if (semIdade.length) {
    avisos.push(`${semIdade.length} ${semIdade.length === 1 ? 'criança' : 'crianças'} sem idade na planilha (linhas ${semIdade.map((l) => l.linha).join(', ')}); o convidado pode informar.`)
  }

  const porFamilia = new Map<string, LinhaPlanilha[]>()
  for (const l of linhas) {
    if (RE_FAM.test(l.codigoFamilia)) porFamilia.set(l.codigoFamilia, [...(porFamilia.get(l.codigoFamilia) ?? []), l])
  }
  const grupoParaCodigos = new Map<string, Set<string>>()
  for (const [f, ls] of [...porFamilia].sort()) {
    const grupos = unicos(ls.map((l) => l.familia))
    if (grupos.length > 1) {
      erros.push(`${f} junta grupos diferentes: ${grupos.map((g) => `"${g}"`).join(' e ')} (linhas ${ls.map((l) => l.linha).join(', ')}).`)
    }
    for (const g of grupos) grupoParaCodigos.set(g, (grupoParaCodigos.get(g) ?? new Set()).add(f))
    if (unicos(ls.map((l) => l.telefone)).length > 1) avisos.push(`${f}: telefones diferentes nas linhas ${ls.map((l) => l.linha).join(', ')}.`)
    if (unicos(ls.map((l) => l.convidadoDe)).length > 1) avisos.push(`${f}: "convidado de" diferente nas linhas ${ls.map((l) => l.linha).join(', ')}.`)
    if (unicos(ls.map((l) => l.mesa)).length > 1) avisos.push(`${f}: mesas diferentes nas linhas ${ls.map((l) => l.linha).join(', ')}.`)
  }
  for (const [g, cods] of grupoParaCodigos) {
    if (cods.size > 1) avisos.push(`O grupo "${g}" aparece com mais de um código de família (${[...cods].sort().join(', ')}); serão links separados.`)
  }

  const ativas = new Map<string, FamiliaAtual>()
  for (const f of atual.familias.filter((x) => x.ativa)) {
    if (ativas.has(f.codigo)) erros.push(`Há duas famílias ativas com o código ${f.codigo} no portal.`)
    ativas.set(f.codigo, f)
  }

  if (evento) {
    const faltando = (['dataCivil', 'igrejaData', 'festaHora'] as const).filter((k) => !evento[k])
    if (faltando.length) erros.push(`Aba Portal: preencha ou corrija ${faltando.join(', ')}.`)
  }

  if (erros.length) return planoVazio(erros, avisos)

  // ---------- plano ----------
  const plano = planoVazio(erros, avisos)
  const fam1: Operacao[] = [], ing2: Operacao[] = [], pes3: Operacao[] = [], marc4: Operacao[] = [], priv5: Operacao[] = [], cfg6: Operacao[] = []

  const familias: FamPlano[] = []
  for (const [codigo, ls] of [...porFamilia].sort(([a], [b]) => a.localeCompare(b))) {
    const existente = ativas.get(codigo)
    const ordenadas = [...ls].sort((a, b) => a.linha - b.linha)
    const nome = primeiro(ordenadas.map((l) => l.familia)) ?? ordenadas[0].nome
    familias.push({
      codigo, nome, linhas: ordenadas,
      token: existente?.token ?? gerar(),
      ingressoId: existente?.ingressoId ?? gerar(),
      existente,
    })
  }
  const famPorCodigo = new Map(familias.map((f) => [f.codigo, f]))

  for (const f of familias) {
    const mesa = unicos(f.linhas.map((l) => l.mesa)).join(', ') || undefined
    const telefone = primeiro(f.linhas.map((l) => l.telefone))
    const convidadoDe = primeiro(f.linhas.map((l) => l.convidadoDe))

    if (!f.existente) {
      plano.familiasNovas.push(f.codigo)
      fam1.push({ caminho: `familias/${f.token}`, dados: { codigo: f.codigo, nome: f.nome, ingressoId: f.ingressoId, ativa: true } })
    } else if (f.existente.nome !== f.nome) {
      plano.familiasAlteradas.push(f.codigo)
      fam1.push({ caminho: `familias/${f.token}`, dados: { nome: f.nome } })
    }

    const ing = atual.ingressos[f.ingressoId]
    if (!ing) {
      ing2.push({ caminho: `ingressos/${f.ingressoId}`, dados: { token: f.token, nomeFamilia: f.nome, ...(mesa ? { mesa } : {}), entraram: 0 } })
    } else {
      const dados: Record<string, unknown> = {}
      const apagar: string[] = []
      if (ing.nomeFamilia !== f.nome) dados.nomeFamilia = f.nome
      if (mesa && ing.mesa !== mesa) dados.mesa = mesa
      if (!mesa && ing.mesa !== undefined) apagar.push('mesa')
      if (Object.keys(dados).length || apagar.length) ing2.push({ caminho: `ingressos/${f.ingressoId}`, dados, apagarCampos: apagar })
    }

    const desejado: Record<string, string | undefined> = { token: f.token, telefone, convidadoDe, mesa }
    const cur = atual.privado[f.codigo] as unknown as Record<string, string | undefined> | undefined
    if (cur?.token && cur.token !== f.token) avisos.push(`${f.codigo}: o link guardado em "privado" não era o da família ativa e foi corrigido.`)
    const dados: Record<string, unknown> = {}
    const apagar: string[] = []
    for (const k of ['token', 'telefone', 'convidadoDe', 'mesa']) {
      if (desejado[k] !== undefined && desejado[k] !== cur?.[k]) dados[k] = desejado[k]
      if (desejado[k] === undefined && cur?.[k] !== undefined) apagar.push(k)
    }
    if (Object.keys(dados).length || apagar.length) {
      plano.privadoAlterado.push(f.codigo)
      priv5.push({ caminho: `privado/${f.codigo}`, dados, apagarCampos: apagar })
    }
  }

  for (const [codigo, f] of ativas) {
    if (!famPorCodigo.has(codigo) && f.pessoas.some((p) => p.origem !== 'portal' && !p.removida)) {
      avisos.push(`${codigo}: ficou sem pessoas na planilha; todas serão marcadas como removidas.`)
    }
  }

  // pessoas (apenas as que vieram da planilha; as do portal nunca são tocadas)
  const copias = new Map<string, PessoaAtual[]>()
  for (const f of atual.familias) {
    for (const p of f.pessoas) {
      if (p.origem === 'portal') continue
      copias.set(p.codigo, [...(copias.get(p.codigo) ?? []), { ...p, token: f.token }])
    }
  }

  const tokensAtivos = new Set(atual.familias.filter((f) => f.ativa).map((f) => f.token))
  const linhasOrdenadas = [...linhas].sort((a, b) => a.codigo.localeCompare(b.codigo))
  for (const l of linhasOrdenadas) {
    const fam = famPorCodigo.get(l.codigoFamilia)!
    const tipo = l.criancas === 1 ? 'crianca' : 'adulto'
    const idadePlan = tipo === 'crianca' ? l.idade : undefined
    const cs = copias.get(l.codigo) ?? []
    const semMarca = cs.filter((c) => !c.movidaPara)
    // Cópias em famílias desativadas (link trocado) só valem se não houver outra.
    const viva = (c: PessoaAtual) => tokensAtivos.has(c.token)
    const ativa =
      semMarca.find((c) => c.token === fam.token) ??
      semMarca.find(viva) ??
      semMarca[0] ??
      cs.find((c) => c.token === fam.token) ??
      cs.find(viva) ??
      cs[0]

    if (!ativa) {
      plano.novas.push(l.codigo)
      pes3.push({
        caminho: `familias/${fam.token}/pessoas/${l.codigo}`,
        dados: {
          nome: l.nome, nomeNaPlanilha: l.nome, tipo, presenca: 'aguardando', situacao: 'aprovada', removida: false, origem: 'planilha',
          ...(idadePlan !== undefined ? { idade: idadePlan, idadeNaPlanilha: idadePlan } : {}),
        },
      })
      continue
    }

    const corrigido = ativa.nomeNaPlanilha !== undefined && ativa.nome !== ativa.nomeNaPlanilha
    if (corrigido && ativa.nome !== l.nome) {
      avisos.push(`${l.codigo}: nome corrigido no portal mantido ("${ativa.nome}"); a planilha diz "${l.nome}".`)
    }
    const nomeFinal = corrigido ? ativa.nome : l.nome

    if (ativa.token === fam.token) {
      const dados: Record<string, unknown> = {}
      const campos: string[] = []
      if (ativa.nomeNaPlanilha !== l.nome) {
        dados.nomeNaPlanilha = l.nome
        if (corrigido) campos.push('nomeNaPlanilha')
      }
      if (!corrigido && ativa.nome !== l.nome) {
        dados.nome = l.nome
        campos.push('nome')
      }
      if (ativa.tipo !== tipo) { dados.tipo = tipo; campos.push('tipo') }
      if (ativa.removida) { dados.removida = false; campos.push('removida') }
      const apagar = ativa.movidaPara !== undefined ? ['movidaPara'] : []
      const idadeCorrigida = ativa.idade !== undefined && ativa.idade !== ativa.idadeNaPlanilha
      if (tipo === 'adulto') {
        if (ativa.idade !== undefined) apagar.push('idade')
        if (ativa.idadeNaPlanilha !== undefined) apagar.push('idadeNaPlanilha')
      } else {
        if (ativa.idadeNaPlanilha !== idadePlan) {
          if (idadePlan === undefined) apagar.push('idadeNaPlanilha')
          else dados.idadeNaPlanilha = idadePlan
          if (idadeCorrigida) campos.push('idadeNaPlanilha')
        }
        if (!idadeCorrigida && ativa.idade !== idadePlan) {
          if (idadePlan === undefined) apagar.push('idade')
          else dados.idade = idadePlan
          campos.push('idade')
        } else if (idadeCorrigida && idadePlan !== undefined && ativa.idade !== idadePlan) {
          avisos.push(`${l.codigo}: idade informada no portal mantida (${ativa.idade}); a planilha diz ${idadePlan}.`)
        }
      }
      if (Object.keys(dados).length || apagar.length) {
        pes3.push({ caminho: `familias/${fam.token}/pessoas/${l.codigo}`, dados, apagarCampos: apagar })
        if (campos.length) plano.alteradas.push({ codigo: l.codigo, campos })
      }
    } else {
      const dados: Record<string, unknown> = {
        nome: nomeFinal, nomeNaPlanilha: l.nome, tipo, presenca: ativa.presenca,
        situacao: ativa.situacao, removida: false, origem: 'planilha',
      }
      if (ativa.nomeAnterior !== undefined) dados.nomeAnterior = ativa.nomeAnterior
      const apagarMov = ['movidaPara']
      const corrigidaMov = ativa.idade !== undefined && ativa.idade !== ativa.idadeNaPlanilha
      const idadeFinal = tipo === 'adulto' ? undefined : corrigidaMov ? ativa.idade : idadePlan
      if (idadeFinal !== undefined) dados.idade = idadeFinal
      else apagarMov.push('idade')
      if (idadePlan !== undefined) dados.idadeNaPlanilha = idadePlan
      else apagarMov.push('idadeNaPlanilha')
      pes3.push({ caminho: `familias/${fam.token}/pessoas/${l.codigo}`, dados, apagarCampos: apagarMov })
      plano.alteradas.push({ codigo: l.codigo, campos: ['familia'] })
    }

    for (const c of cs) {
      if (c.token === fam.token) continue
      if (c.removida && c.movidaPara === fam.codigo) continue
      marc4.push({ caminho: `familias/${c.token}/pessoas/${l.codigo}`, dados: { removida: true, movidaPara: fam.codigo } })
    }
  }

  const codigosNaPlanilha = new Set(linhas.map((l) => l.codigo))
  for (const [codigo, cs] of [...copias].sort(([a], [b]) => a.localeCompare(b))) {
    if (codigosNaPlanilha.has(codigo)) continue
    let removeu = false
    for (const c of cs) {
      if (c.movidaPara || c.removida) continue
      marc4.push({ caminho: `familias/${c.token}/pessoas/${codigo}`, dados: { removida: true } })
      removeu = true
    }
    if (removeu) plano.removidas.push(codigo)
  }

  // evento: só os campos que a planilha manda. Sem aba Portal: usa as datas padrão só na primeira
  // importação (depois o evento fica como está e é editado no painel).
  const cfgAtual = atual.config as Record<string, unknown> | null
  const faltamDatas = !cfgAtual || !cfgAtual.dataCivil || !cfgAtual.igrejaData || !cfgAtual.festaHora
  const eventoUsado = evento ?? (faltamDatas ? EVENTO_PADRAO : undefined)
  if (!evento && faltamDatas) {
    avisos.push('A planilha não tem a aba Portal: usei as datas padrão (civil 21/10/2028, igreja 28/10/2028 às 11:00, festa às 12:00). O nome e o endereço dos locais ficam em Evento, no painel.')
  }
  if (eventoUsado) {
    const desejado: Record<string, unknown> = {
      dataCivil: eventoUsado.dataCivil, horaCivil: eventoUsado.horaCivil, igrejaData: eventoUsado.igrejaData,
      igrejaNome: eventoUsado.igrejaNome, igrejaEndereco: eventoUsado.igrejaEndereco, festaHora: eventoUsado.festaHora,
      festaLocal: eventoUsado.festaLocal, festaEndereco: eventoUsado.festaEndereco, roteiro: eventoUsado.roteiro,
    }
    const cfg = atual.config as Record<string, unknown> | null
    const dados: Record<string, unknown> = {}
    const apagar: string[] = []
    // locais e horário do civil também são editados no painel (tela Evento): a planilha só grava quando
    // vêm preenchidos e nunca apaga. Sem datas gravadas, o padrão entra campo a campo.
    const SO_GRAVA = ['igrejaNome', 'igrejaEndereco', 'festaLocal', 'festaEndereco', 'horaCivil']
    const soPadrao = !evento
    for (const [k, v] of Object.entries(desejado)) {
      if (k === 'roteiro' && v === undefined) continue // sem a coluna "Mostrar no site": não mexe no roteiro
      if (soPadrao && cfg?.[k] !== undefined && cfg?.[k] !== null && k !== 'roteiro') continue // não troca datas já gravadas
      if (soPadrao && k === 'roteiro' && cfg?.roteiro !== undefined) continue
      if (v === undefined && SO_GRAVA.includes(k)) continue
      if (v !== undefined && !igual(v, cfg?.[k])) dados[k] = v
      if (v === undefined && cfg?.[k] !== undefined) apagar.push(k)
    }
    if (!cfg) dados.mensagem = ''
    if (Object.keys(dados).length || apagar.length) {
      plano.eventoAlterado = true
      cfg6.push({ caminho: 'config/publico', dados, apagarCampos: apagar })
    }
  }

  plano.operacoes = [...fam1, ...ing2, ...pes3, ...marc4, ...priv5, ...cfg6]

  // ---------- dados para a tela de prévia (sem telefones) ----------
  const novasSet = new Set(plano.novas)
  const alteradasSet = new Set(plano.alteradas.map((a) => a.codigo))
  const convidadoDe: Record<string, number> = {}
  for (const l of linhas) {
    const k = l.convidadoDe ?? 'Não informado'
    convidadoDe[k] = (convidadoDe[k] ?? 0) + 1
  }
  plano.familias = familias.map((f) => {
    const pessoas: PessoaPrevia[] = f.linhas.map((l) => ({
      codigo: l.codigo,
      nome: l.nome,
      tipo: l.criancas === 1 ? 'crianca' : 'adulto',
      ...(l.criancas === 1 && l.idade !== undefined ? { idade: l.idade } : {}),
      mudanca: novasSet.has(l.codigo) ? 'nova' : alteradasSet.has(l.codigo) ? 'alterada' : 'igual',
    }))
    const mexeu = pessoas.some((x) => x.mudanca !== 'igual') || plano.familiasAlteradas.includes(f.codigo) || plano.privadoAlterado.includes(f.codigo)
    return {
      codigo: f.codigo,
      nome: f.nome,
      situacao: !f.existente ? 'nova' : mexeu ? 'alterada' : 'igual',
      mesa: unicos(f.linhas.map((l) => l.mesa)).join(', ') || undefined,
      convidadoDe: primeiro(f.linhas.map((l) => l.convidadoDe)),
      temTelefone: f.linhas.some((l) => !!l.telefone),
      pessoas,
    }
  })
  plano.resumo = {
    pessoas: linhas.length,
    familias: familias.length,
    adultos: linhas.filter((l) => l.criancas === 0).length,
    criancas: linhas.filter((l) => l.criancas === 1).length,
    criancasSemIdade: linhas.filter((l) => l.criancas === 1 && l.idade === undefined).length,
    comTelefone: plano.familias.filter((f) => f.temTelefone).length,
    semTelefone: plano.familias.filter((f) => !f.temTelefone).length,
    convidadoDe,
    removidas: plano.removidas.length,
  }
  plano.removidasDetalhe = plano.removidas.map((codigo) => {
    const copia = (copias.get(codigo) ?? [])[0]
    const fam = atual.familias.find((x) => x.token === copia?.token)
    return { codigo, nome: copia?.nome ?? codigo, familia: fam?.nome ?? '' }
  })
  return plano
}

/**
 * "Substituir tudo": apaga a importação anterior (famílias, pessoas, telefones, ingressos, reservas
 * e vagas) e grava a planilha como se fosse a primeira vez. Não mexe em evento, presentes, acessos.
 * Todos os links antigos deixam de valer e as famílias recebem links novos.
 * Se a planilha tem erros, nada é apagado.
 */
export function planejarSubstituicao(
  linhas: LinhaPlanilha[],
  atual: EstadoAtual,
  evento?: Partial<ConfigPublica>,
  gerar: () => string = novoToken,
): PlanoImportacao {
  const plano = planejarImportacao(linhas, { familias: [], privado: {}, ingressos: {}, config: atual.config }, evento, gerar)
  if (plano.erros.length) return plano
  if (plano.resumo.pessoas === 0) {
    plano.erros.push('A planilha não tem nenhuma pessoa. Por segurança, nada será apagado.')
    plano.operacoes = []
    return plano
  }
  const pessoasAtuais = atual.familias.reduce((n, f) => n + f.pessoas.filter((p) => !p.removida).length, 0)
  if (pessoasAtuais > 0 && plano.resumo.pessoas < pessoasAtuais / 2) {
    plano.avisos.push(`A planilha tem bem menos pessoas (${plano.resumo.pessoas}) do que o portal hoje (${pessoasAtuais}). Confira se é o arquivo certo antes de substituir.`)
  }

  const excluir = (caminho: string): Operacao => ({ caminho, dados: {}, excluir: true })
  const pessoas = atual.familias.flatMap((f) => f.pessoas.map((p) => `familias/${f.token}/pessoas/${p.codigo}`))
  const reservas = atual.reservas ?? []
  const vagas = atual.vagas ?? []
  // filhos antes dos pais; o que a planilha vai recriar por último
  const exclusoes = [
    ...reservas.map(excluir),
    ...vagas.map(excluir),
    ...pessoas.map(excluir),
    ...atual.familias.map((f) => excluir(`familias/${f.token}`)),
    ...Object.keys(atual.privado).map((c) => excluir(`privado/${c}`)),
    ...Object.keys(atual.ingressos).map((i) => excluir(`ingressos/${i}`)),
  ]
  const todas = atual.familias.flatMap((f) => f.pessoas)
  plano.operacoes = [...exclusoes, ...plano.operacoes]
  plano.substituicao = {
    perdas: {
      familias: atual.familias.length,
      pessoas: todas.length,
      respostas: todas.filter((p) => p.presenca !== 'aguardando').length,
      pedidosDoPortal: todas.filter((p) => p.origem === 'portal').length,
      reservas: reservas.length,
      reservasPagas: atual.reservasPagas ?? 0,
      vagas: vagas.length,
      entradas: Object.values(atual.ingressos).reduce((n, i) => n + (i.entraram ?? 0), 0),
    },
  }
  return plano
}

const norm = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const numeroDe = (codigo: string, prefixo: string) => {
  const m = new RegExp(`^${prefixo}(\\d+)$`).exec(codigo)
  return m ? Number(m[1]) : 0
}

/**
 * Dá códigos às linhas de uma planilha "crua" (sem colunas de código), sem precisar prepará-la.
 * Quem já existe no portal é reconhecido pelo nome + grupo (ou só pelo nome, se for único dos dois
 * lados e não estiver removido) e mantém o código e a resposta; quem é novo recebe o próximo código
 * livre. Linhas que já têm código não são mexidas. Códigos de pessoas removidas nunca são dados a
 * outra pessoa. Se um grupo é renomeado, a família (e o link) continua a mesma.
 */
export function atribuirCodigos(
  linhas: LinhaPlanilha[],
  atual: EstadoAtual,
): { linhas: LinhaPlanilha[]; novos: number; reaproveitados: number; avisos: string[] } {
  interface Existente { codigo: string; nome: string; grupo: string; familia: string; removida: boolean; sozinha: boolean }
  const existentes = new Map<string, Existente>()
  for (const f of atual.familias) {
    for (const p of f.pessoas) {
      if (p.origem === 'portal') continue
      if (existentes.has(p.codigo) && p.movidaPara) continue // cópia antiga de quem foi movido
      const nome = norm(p.nomeNaPlanilha ?? p.nome)
      existentes.set(p.codigo, { codigo: p.codigo, nome, grupo: norm(f.nome), familia: f.codigo, removida: p.removida, sozinha: norm(f.nome) === nome })
    }
  }
  let maxC = 0
  let maxF = 0
  for (const f of atual.familias) {
    maxF = Math.max(maxF, numeroDe(f.codigo, 'F'))
    for (const p of f.pessoas) maxC = Math.max(maxC, numeroDe(p.codigo, 'C'))
  }
  for (const l of linhas) {
    maxC = Math.max(maxC, numeroDe(l.codigo, 'C'))
    maxF = Math.max(maxF, numeroDe(l.codigoFamilia, 'F'))
  }

  const usados = new Set(linhas.map((l) => l.codigo).filter(Boolean))
  const grupoDe = (l: LinhaPlanilha) => norm(l.familia ?? l.nome)
  const resultado = linhas.map((l) => ({ ...l }))
  const pendentes = resultado.filter((l) => !l.codigo && l.nome)
  const livres = () => [...existentes.values()].filter((e) => !usados.has(e.codigo))
  let reaproveitados = 0

  // 1ª passada: nome + grupo (prefere quem não está removido; quem volta ao mesmo grupo é reconhecido)
  for (const l of pendentes) {
    const iguais = livres().filter((e) => e.nome === norm(l.nome) && e.grupo === grupoDe(l))
    const achado = iguais.find((e) => !e.removida) ?? iguais[0]
    if (achado) {
      l.codigo = achado.codigo
      usados.add(achado.codigo)
      reaproveitados++
    }
  }
  // 2ª passada: só o nome, quando é único dos dois lados e a pessoa NÃO está removida (mudou de grupo).
  // Quem foi removido nunca passa a sua resposta para outra pessoa que apenas tem o mesmo nome.
  for (const l of pendentes.filter((x) => !x.codigo)) {
    const doMesmoNome = livres().filter((e) => e.nome === norm(l.nome))
    const linhasDoNome = pendentes.filter((x) => !x.codigo && norm(x.nome) === norm(l.nome))
    if (doMesmoNome.length === 1 && !doMesmoNome[0].removida && linhasDoNome.length === 1) {
      l.codigo = doMesmoNome[0].codigo
      usados.add(l.codigo)
      reaproveitados++
    }
  }
  let novos = 0
  for (const l of pendentes.filter((x) => !x.codigo)) {
    l.codigo = `C${String(++maxC).padStart(4, '0')}`
    novos++
  }

  // famílias ---------------------------------------------------------------------------------
  const avisos: string[] = []
  const porNome = new Map<string, string>()
  const repetidos = new Set<string>()
  for (const f of atual.familias.filter((x) => x.ativa)) {
    const chave = norm(f.nome)
    if (porNome.has(chave) && porNome.get(chave) !== f.codigo) repetidos.add(f.nome)
    porNome.set(chave, f.codigo)
  }
  if (repetidos.size) avisos.push(`Há famílias com o mesmo nome no portal (${[...repetidos].join(', ')}): confira se os grupos não ficaram juntos.`)

  const doGrupo = new Map<string, string>()
  const reservadas = new Set<string>() // famílias já ligadas a algum grupo desta planilha
  for (const l of resultado) if (l.familia && porNome.has(norm(l.familia))) reservadas.add(porNome.get(norm(l.familia))!)
  const grupos = new Map<string, LinhaPlanilha[]>()
  for (const l of resultado) if (!l.codigoFamilia && l.nome && l.familia) grupos.set(norm(l.familia), [...(grupos.get(norm(l.familia)) ?? []), l])
  // grupo renomeado: herda a família onde estava a maioria dos membros reconhecidos
  for (const [chave, membros] of grupos) {
    if (porNome.has(chave)) {
      doGrupo.set(`g:${chave}`, porNome.get(chave)!)
      continue
    }
    const contagem = new Map<string, number>()
    for (const m of membros) {
      const e = existentes.get(m.codigo)
      if (e && !e.removida && !e.sozinha) contagem.set(e.familia, (contagem.get(e.familia) ?? 0) + 1)
    }
    const [melhor, votos] = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
    if (melhor && votos * 2 >= membros.length && !reservadas.has(melhor)) {
      doGrupo.set(`g:${chave}`, melhor)
      reservadas.add(melhor)
    }
  }
  for (const l of resultado) {
    if (l.codigoFamilia || !l.nome) continue
    const chave = l.familia ? `g:${norm(l.familia)}` : `s:${l.codigo}`
    let codigoF = doGrupo.get(chave)
    if (!codigoF) {
      // sozinho: só reaproveita a família se ela já era dele (e não de um grupo de que ele saiu)
      const e = l.familia ? undefined : existentes.get(l.codigo)
      codigoF = e && e.sozinha && !e.removida ? e.familia : undefined
      if (!codigoF) codigoF = `F${String(++maxF).padStart(3, '0')}`
      doGrupo.set(chave, codigoF)
    }
    l.codigoFamilia = codigoF
  }
  return { linhas: resultado, novos, reaproveitados, avisos }
}
