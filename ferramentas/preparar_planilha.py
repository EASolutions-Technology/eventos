"""Prepara a planilha do casamento: códigos fixos, aba Portal e coluna do roteiro.

Uso: python preparar_planilha.py ENTRADA.xlsx SAIDA.xlsx
Nunca altera células já preenchidas. Grava em um arquivo novo.
"""
import re
import sys

from openpyxl import load_workbook

PRIMEIRA, ULTIMA = 5, 404
COL_NOME, COL_FAMILIA, COL_CODIGO, COL_COD_FAM = 1, 3, 15, 16

PORTAL = [
    ("dataCivil", "21/10/2028"),
    ("horaCivil", None),
    ("igrejaData", "28/10/2028"),
    ("igrejaHora", "11:00"),
    ("igrejaNome", None),
    ("igrejaEndereco", None),
    ("festaHora", "12:00"),
    ("festaLocal", None),
    ("festaEndereco", None),
]


def _vazio(v):
    return v is None or (isinstance(v, str) and not v.strip())


def _maior(ws, col, prefixo):
    maior = 0
    for r in range(PRIMEIRA, ULTIMA + 1):
        v = ws.cell(r, col).value
        m = re.fullmatch(rf"{prefixo}(\d+)", v) if isinstance(v, str) else None
        if m:
            maior = max(maior, int(m.group(1)))
    return maior


def _preencher_se_vazio(ws, ref, valor):
    if _vazio(ws[ref].value):
        ws[ref] = valor


def preparar(caminho_entrada: str, caminho_saida: str) -> dict:
    wb = load_workbook(caminho_entrada)  # sem data_only: fórmulas ficam intactas
    ws = wb["Convidados"]

    _preencher_se_vazio(ws, "O4", "Código")
    _preencher_se_vazio(ws, "P4", "Código da família")
    # Coluna Q: idade da criança. Só o cabeçalho; as linhas são do usuário.
    aviso_q4 = None
    if _vazio(ws["Q4"].value):
        ws["Q4"] = "Idade"
    elif str(ws["Q4"].value).strip().lower() != "idade":
        aviso_q4 = "A célula Q4 já tem outro texto; a idade das crianças não será lida por ela."

    prox_cod = _maior(ws, COL_CODIGO, "C") + 1
    prox_fam = _maior(ws, COL_COD_FAM, "F") + 1

    por_grupo = {}  # nome do grupo -> código da família
    for r in range(PRIMEIRA, ULTIMA + 1):
        grupo, cod = ws.cell(r, COL_FAMILIA).value, ws.cell(r, COL_COD_FAM).value
        if not _vazio(grupo) and not _vazio(cod):
            por_grupo.setdefault(str(grupo).strip(), cod)

    codigos_criados = familias_criadas = 0
    for r in range(PRIMEIRA, ULTIMA + 1):
        if _vazio(ws.cell(r, COL_NOME).value):
            continue
        if _vazio(ws.cell(r, COL_CODIGO).value):
            ws.cell(r, COL_CODIGO, f"C{prox_cod:04d}")
            prox_cod += 1
            codigos_criados += 1
        if _vazio(ws.cell(r, COL_COD_FAM).value):
            grupo = ws.cell(r, COL_FAMILIA).value
            chave = None if _vazio(grupo) else str(grupo).strip()
            if chave is not None and chave in por_grupo:
                cod_fam = por_grupo[chave]
            else:
                cod_fam = f"F{prox_fam:03d}"
                prox_fam += 1
                familias_criadas += 1
                if chave is not None:
                    por_grupo[chave] = cod_fam
            ws.cell(r, COL_COD_FAM, cod_fam)

    if "Portal" not in wb.sheetnames:
        wb.create_sheet("Portal")
    portal = wb["Portal"]
    existentes = {}
    for linha in portal.iter_rows(min_col=1, max_col=1):
        if not _vazio(linha[0].value):
            existentes[linha[0].value] = linha[0].row
    prox_linha = max(existentes.values(), default=0) + 1
    for chave, padrao in PORTAL:
        if chave not in existentes:
            portal.cell(prox_linha, 1, chave)
            existentes[chave] = prox_linha
            prox_linha += 1
        if padrao is not None:
            _preencher_se_vazio(portal, f"B{existentes[chave]}", padrao)

    if "Roteiro do dia" in wb.sheetnames:
        ro = wb["Roteiro do dia"]
        _preencher_se_vazio(ro, "E4", "Mostrar no site")
        for r in range(5, ro.max_row + 1):
            if (not _vazio(ro.cell(r, 1).value) or not _vazio(ro.cell(r, 2).value)) \
                    and _vazio(ro.cell(r, 5).value):
                ro.cell(r, 5, "Não")

    wb.save(caminho_saida)
    resultado = {"codigos_criados": codigos_criados, "familias_criadas": familias_criadas}
    if aviso_q4:
        resultado["aviso_q4"] = aviso_q4
    return resultado


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Uso: python preparar_planilha.py ENTRADA.xlsx SAIDA.xlsx")
    print(preparar(sys.argv[1], sys.argv[2]))
