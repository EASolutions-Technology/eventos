// @vitest-environment node
import { readFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { lerPlanilha } from '../../src/planilha/ler'

// Planilhas geradas por outras ferramentas trazem um gráfico (xl/drawings) que o exceljs não consegue ler
// ("Cannot read properties of undefined (reading 'anchors')"). A leitura precisa ignorar gráficos.
const DESENHO = `<wsDr xmlns="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"><oneCellAnchor><from><col>0</col><colOff>0</colOff><row>79</row><rowOff>0</rowOff></from><ext cx="7920000" cy="3240000"/><graphicFrame><nvGraphicFramePr><cNvPr id="1" name="Chart 1"/><cNvGraphicFramePr/></nvGraphicFramePr><xfrm/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/></a:graphicData></a:graphic></graphicFrame></oneCellAnchor></wsDr>`

async function comGrafico(): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(readFileSync('tests/fixtures/convidados.xlsx'))
  zip.file('xl/drawings/drawing1.xml', DESENHO)
  zip.file('xl/drawings/_rels/drawing1.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="/xl/charts/chart1.xml" Id="rId1"/></Relationships>')
  zip.file('xl/charts/chart1.xml', '<chartSpace xmlns="http://schemas.openxmlformats.org/drawingml/2006/chart"><chart><plotArea><layout/></plotArea></chart></chartSpace>')
  zip.file('xl/worksheets/_rels/sheet1.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="/xl/drawings/drawing1.xml" Id="rId1"/></Relationships>')
  let sheet = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
  if (!sheet.includes('xmlns:r=')) sheet = sheet.replace('<worksheet ', '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ')
  sheet = sheet.replace('</worksheet>', '<drawing r:id="rId1"/></worksheet>')
  zip.file('xl/worksheets/sheet1.xml', sheet)
  let tipos = await zip.file('[Content_Types].xml')!.async('string')
  tipos = tipos.replace('</Types>', '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>')
  zip.file('[Content_Types].xml', tipos)
  const buf = await zip.generateAsync({ type: 'nodebuffer' })
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer
}

describe('planilha com gráfico', () => {
  it('o arquivo de teste com gráfico realmente quebra o exceljs sem tratamento', async () => {
    await expect(new ExcelJS.Workbook().xlsx.load(await comGrafico())).rejects.toThrow(/anchors/)
  })
  it('lerPlanilha lê normalmente, ignorando o gráfico', async () => {
    const { linhas, evento } = await lerPlanilha(await comGrafico())
    expect(linhas).toHaveLength(3)
    expect(evento!.igrejaNome).toBe('Igreja Inventada')
  })
})
