import ExcelJS from 'exceljs'
import type { ItemLista } from '../domain/lista'

const COLUNAS = ['Código', 'Código da família', 'Nome', 'Família', 'Tipo', 'Idade', 'Presença', 'Nome anterior', 'Origem']
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/**
 * Gera o Excel das confirmações (famílias ativas; sem removidas nem recusadas).
 * Textos são gravados como string, nunca como fórmula; `numFmt '@'` mantém como texto se alguém editar a célula.
 */
export async function exportar(familias: ItemLista[]): Promise<Blob> {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Convidados', { views: [{ state: 'frozen', ySplit: 1 }] })
  ws.addRow(COLUNAS).font = { bold: true }
  const larguras = [14, 18, 32, 28, 10, 8, 22, 28, 10]
  larguras.forEach((w, i) => (ws.getColumn(i + 1).width = w))

  for (const f of familias) {
    for (const p of f.pessoas) {
      const presenca =
        p.situacao === 'pendente' ? 'Aguardando aprovação' : p.presenca === 'confirmado' ? 'Confirmado' : p.presenca === 'nao' ? 'Não vai' : 'Sem resposta'
      const linha = ws.addRow([
        p.codigo, f.codigo, p.nome, f.nome, p.tipo === 'crianca' ? 'Criança' : 'Adulto',
        p.tipo === 'crianca' && p.idade !== undefined ? (p.idade === 0 ? 'Menos de 1 ano' : p.idade) : '',
        presenca, p.nomeAnterior ?? '', p.origem === 'portal' ? 'Portal' : 'Planilha',
      ])
      for (const c of [1, 2, 3, 4, 5, 7, 8, 9]) {
        const cel = linha.getCell(c)
        cel.value = String(cel.value ?? '')
        cel.numFmt = '@'
      }
    }
  }
  const buffer = await wb.xlsx.writeBuffer()
  return new Blob([buffer], { type: TIPO_XLSX })
}

/** Baixa o arquivo no navegador, sem dependência extra. */
export function baixar(blob: Blob, nome: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
