"""Prepara a planilha do casamento: códigos fixos, aba Portal e coluna do roteiro.

Uso: python preparar_planilha.py ENTRADA.xlsx SAIDA.xlsx
Nunca altera células já preenchidas. Grava em um arquivo novo.
"""
import re
import sys
import unicodedata

from openpyxl import load_workbook

PRIMEIRA, ULTIMA = 5, 404
COL_NOME, COL_FAMILIA = 1, 3
# Posições preferidas das colunas novas (O, P, Q). Se já houver outra coisa ali, a ferramenta procura
# o título na linha 4 ou usa a primeira coluna livre à direita.
PADRAO_CODIGO, PADRAO_COD_FAM, PADRAO_IDADE = 15, 16, 17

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


def _norm(v):
    """Título sem acento, minúsculo e sem espaços sobrando."""
    t = unicodedata.normalize("NFD", str(v or "")).encode("ascii", "ignore").decode().lower()
    return " ".join(t.split())


def _achar(ws, aceita):
    """Coluna cujo título (linha 4) satisfaz `aceita`, ou None."""
    for c in range(1, ws.max_column + 1):
        if not _vazio(ws.cell(4, c).value) and aceita(_norm(ws.cell(4, c).value)):
            return c
    return None


def _preencher_se_vazio(ws, ref, valor):
    if _vazio(ws[ref].value):
        ws[ref] = valor


def preparar(caminho_entrada: str, caminho_saida: str) -> dict:
    wb = load_workbook(caminho_entrada)  # sem data_only: fórmulas ficam intactas
    ws = wb["Convidados"]

    # Colunas por título: o usuário pode ter criado a sua própria (ex.: "Idade da criança (anos)" em O).
    col_cod = _achar(ws, lambda t: t == "codigo")
    col_fam = _achar(ws, lambda t: t == "codigo da familia")
    col_idade = _achar(ws, lambda t: t.startswith("idade"))
    usadas = {c for c in (col_cod, col_fam, col_idade) if c} | {
        c for c in range(1, ws.max_column + 1) if not _vazio(ws.cell(4, c).value)
    }

    def livre(preferida):
        if preferida not in usadas:
            return preferida
        c = max(usadas | {preferida}) + 1
        while c in usadas:
            c += 1
        return c

    if col_cod is None:
        col_cod = livre(PADRAO_CODIGO)
        usadas.add(col_cod)
        ws.cell(4, col_cod, "Código")
    if col_fam is None:
        col_fam = livre(PADRAO_COD_FAM)
        usadas.add(col_fam)
        ws.cell(4, col_fam, "Código da família")
    if col_idade is None:
        col_idade = livre(PADRAO_IDADE)
        usadas.add(col_idade)
        ws.cell(4, col_idade, "Idade")
    COL_CODIGO, COL_COD_FAM = col_cod, col_fam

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
    return resultado


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Uso: python preparar_planilha.py ENTRADA.xlsx SAIDA.xlsx")
    print(preparar(sys.argv[1], sys.argv[2]))
