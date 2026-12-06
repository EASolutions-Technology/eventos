import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import type { LinhaPlanilha } from '../domain/importacao'
import { interpretarIdade } from '../domain/idade'
import type { ConfigPublica } from '../domain/tipos'

const PRIMEIRA = 5
const ULTIMA = 404

type Valor = ExcelJS.CellValue

const limpar = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Texto de uma célula (fórmula usa o valor calculado). Números viram texto sem ".0". */
function texto(v: Valor): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'string') return limpar(v)
  if (typeof v === 'number') return String(v)
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não'
  if (v instanceof Date) return ''
  if (typeof v === 'object') {
    if ('richText' in v) return limpar(v.richText.map((r) => r.text).join(''))
    if ('result' in v && v.result !== undefined && v.result !== null) return texto(v.result as Valor)
    if ('text' in v) return limpar(String(v.text))
  }
  return ''
}

const numero = (v: Valor): number => {
  const t = texto(v)
  if (t === '') return 0
  const n = Number(t.replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

function mesaDe(v: Valor): { mesa?: string; problema?: 'sem_valor' | 'erro' } {
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    if ('error' in v) return { problema: 'erro' }
    if ('formula' in v || 'sharedFormula' in v) {
      const r = (v as { result?: unknown }).result
      if (r === undefined || r === null) return { problema: 'sem_valor' }
      if (typeof r === 'object' && r !== null && 'error' in r) return { problema: 'erro' }
    }
  }
  const t = texto(v)
  if (/^#(REF!|N\/A|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!)/i.test(t)) return { problema: 'erro' }
  return t ? { mesa: t } : {}
}

/** Fórmulas chegam como {formula, result}: usa o valor calculado. */
const desembrulhar = (v: Valor): Valor =>
  v && typeof v === 'object' && !(v instanceof Date) && 'result' in v ? ((v as { result?: Valor }).result ?? null) : v

const pad = (n: number) => String(n).padStart(2, '0')

/** Aceita Date, "dd/mm/aaaa" ou "aaaa-mm-dd". Devolve "aaaa-mm-dd" ou undefined. */
export function converterData(bruto: Valor): string | undefined {
  const v = desembrulhar(bruto)
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return undefined
    return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`
  }
  const t = texto(v)
  let a: number, m: number, d: number
  let r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t)
  if (r) [d, m, a] = [Number(r[1]), Number(r[2]), Number(r[3])]
  else if ((r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) [a, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])]
  else return undefined
  const x = new Date(Date.UTC(a, m - 1, d))
  if (x.getUTCFullYear() !== a || x.getUTCMonth() !== m - 1 || x.getUTCDate() !== d) return undefined
  return `${a}-${pad(m)}-${pad(d)}`
}

/** Aceita Date (base 1899-12-30), fração do dia (0,5 = 12:00) ou "H:MM". Devolve "HH:MM". */
export function converterHora(bruto: Valor): string | undefined {
  const v = desembrulhar(bruto)
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return undefined
    return `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`
  }
  if (typeof v === 'number') {
    if (v < 0 || v >= 1) return undefined
    const min = Math.round(v * 1440)
    return `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`
  }
  const r = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(texto(v))
  if (!r || Number(r[1]) > 23 || Number(r[2]) > 59) return undefined
  return `${pad(Number(r[1]))}:${r[2]}`
}

export interface PlanilhaLida {
  linhas: LinhaPlanilha[]
  /** Ausente quando a planilha não tem aba Portal (o evento fica como está no portal). */
  evento?: Partial<ConfigPublica>
  avisos: string[]
}

/**
 * Remove gráficos e imagens do arquivo antes de ler. Planilhas com gráfico gerado por outras ferramentas
 * quebram o exceljs ("reading 'anchors'"), e o portal só precisa dos valores das células.
 */
export async function semDesenhos(arquivo: ArrayBuffer): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(arquivo)
  for (const nome of Object.keys(zip.files)) {
    if (/^xl\/(drawings|charts)\//.test(nome)) {
      zip.remove(nome) // o exceljs lê todo xl/drawings e quebra com esses gráficos
    } else if (/^xl\/worksheets\/_rels\/.+\.rels$/.test(nome)) {
      const xml = await zip.file(nome)!.async('string')
      zip.file(nome, xml.replace(/<Relationship [^>]*\/(drawing|vmlDrawing)"[^>]*\/>/g, ''))
    } else if (/^xl\/worksheets\/[^/]+\.xml$/.test(nome)) {
      const xml = await zip.file(nome)!.async('string')
      zip.file(nome, xml.replace(/<drawing [^>]*\/>/g, '').replace(/<legacyDrawing [^>]*\/>/g, ''))
    }
  }
  return zip.generateAsync({ type: 'arraybuffer' })
}

export async function lerPlanilha(arquivo: ArrayBuffer): Promise<PlanilhaLida> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await semDesenhos(arquivo))

  const ws = wb.getWorksheet('Convidados')
  if (!ws) throw new Error('A planilha não tem a aba "Convidados".')
  const avisos: string[] = []
  const linhas: LinhaPlanilha[] = []
  // Colunas pelo título (linha 4); sem título, valem as posições padrão O, P e Q.
  const titulos = new Map<number, string>()
  for (let c = 1; c <= 40; c++) {
    const t = texto(ws.getRow(4).getCell(c).value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    if (t) titulos.set(c, t)
  }
  const achar = (aceita: (t: string) => boolean) => [...titulos].find(([, t]) => aceita(t))?.[0]
  // Só vale a coluna que tem o título certo (nada de posição fixa: o usuário põe colunas onde quiser).
  const COL_CODIGO = achar((t) => t === 'codigo')
  const COL_COD_FAM = achar((t) => t === 'codigo da familia')
  const colIdade = achar((t) => t.startsWith('idade'))
  const COL_GRUPO = achar((t) => t.startsWith('grupo do convite'))
  const COL_IDADE = colIdade ?? 0
  const temColunaIdade = colIdade !== undefined
  for (let r = PRIMEIRA; r <= ULTIMA; r++) {
    const row = ws.getRow(r)
    const nome = texto(row.getCell(1).value)
    const codigo = COL_CODIGO ? texto(row.getCell(COL_CODIGO).value) : ''
    if (!nome && !codigo) continue
    const mesa = mesaDe(row.getCell(12).value)
    const l: LinhaPlanilha = {
      linha: r,
      codigo,
      codigoFamilia: COL_COD_FAM ? texto(row.getCell(COL_COD_FAM).value) : '',
      nome,
      adultos: numero(row.getCell(4).value),
      criancas: numero(row.getCell(5).value),
    }
    const extras: Partial<LinhaPlanilha> = {
      // Com a coluna "Grupo do convite (mesmo link)", a família é o grupo do convite (quem não tem grupo
      // fica com link individual). Sem ela, vale a coluna C (família / grupo).
      familia: (COL_GRUPO ? texto(row.getCell(COL_GRUPO).value) : texto(row.getCell(3).value)) || undefined,
      convidadoDe: texto(row.getCell(2).value) || undefined,
      telefone: texto(row.getCell(7).value) || undefined,
      mesa: mesa.mesa,
      mesaProblema: mesa.problema,
    }
    const bruto = temColunaIdade ? row.getCell(COL_IDADE).value : null
    if (temColunaIdade) {
      const t = texto(desembrulhar(bruto))
      const idade = interpretarIdade(t)
      if (idade === 'invalida') extras.idadeTexto = t
      else if (idade !== undefined) extras.idade = idade
    }
    for (const [k, v] of Object.entries(extras)) if (v !== undefined) (l as unknown as Record<string, unknown>)[k] = v
    linhas.push(l)
  }

  // Fórmula de mesa sem valor guardado só é problema se a planilha NUNCA foi calculada (nenhuma linha
  // tem mesa). Se foi, uma fórmula vazia só quer dizer que aquele grupo ainda não tem mesa.
  if (linhas.some((l) => l.mesa !== undefined)) {
    for (const l of linhas) if (l.mesaProblema === 'sem_valor') delete l.mesaProblema
  }

  let evento: Partial<ConfigPublica> | undefined
  const portal = wb.getWorksheet('Portal')
  if (portal) {
    evento = {}
    const p: Record<string, Valor> = {}
    portal.eachRow((row) => {
      const k = texto(row.getCell(1).value)
      if (k) p[k] = row.getCell(2).value
    })
    const dataCivil = converterData(p.dataCivil)
    const igrejaDia = converterData(p.igrejaData)
    const igrejaHora = converterHora(p.igrejaHora)
    if (dataCivil) evento.dataCivil = dataCivil
    const horaCivil = converterHora(p.horaCivil)
    if (horaCivil) evento.horaCivil = horaCivil
    if (igrejaDia && igrejaHora) evento.igrejaData = `${igrejaDia}T${igrejaHora}:00-03:00`
    const festaHora = converterHora(p.festaHora)
    if (festaHora) evento.festaHora = festaHora
    for (const k of ['igrejaNome', 'igrejaEndereco', 'festaLocal', 'festaEndereco'] as const) {
      const t = texto(p[k])
      if (t) evento[k] = t
    }
  }

  // Roteiro: só se a aba Portal existe e a aba "Roteiro do dia" tem a coluna "Mostrar no site" (E).
  const ro = wb.getWorksheet('Roteiro do dia')
  const temColunaRoteiro = !!ro && texto(ro.getRow(4).getCell(5).value).toLowerCase().includes('mostrar')
  if (evento && ro && temColunaRoteiro) {
    const itens: { hora: string; texto: string }[] = []
    for (let r = 5; r <= ro.rowCount; r++) {
      const row = ro.getRow(r)
      if (texto(row.getCell(5).value).toLowerCase() !== 'sim') continue
      const hora = converterHora(row.getCell(1).value)
      const t = texto(row.getCell(2).value)
      if (hora && t) itens.push({ hora, texto: t })
      else avisos.push(`Roteiro do dia, linha ${r}: marcada "Sim", mas sem horário válido ou sem texto; não entra no site.`)
    }
    evento.roteiro = itens
  }

  return { linhas, evento, avisos }
}
