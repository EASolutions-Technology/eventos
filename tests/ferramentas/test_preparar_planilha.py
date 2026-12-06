"""Testes da ferramenta de preparo da planilha. Só dados inventados."""
import sys
from pathlib import Path

import pytest
from openpyxl import Workbook, load_workbook

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "ferramentas"))
from preparar_planilha import preparar  # noqa: E402


def _planilha(caminho):
    wb = Workbook()
    ws = wb.active
    ws.title = "Convidados"
    cab = ["Nome", "Convidado de", "Família / grupo", "Adultos", "Crianças",
           "Total", "Telefone"]
    for i, t in enumerate(cab, start=1):
        ws.cell(4, i, t)
    gente = [
        ("Ana Teste", "Alisson", "Família Silva"),
        ("Bruno Teste", "Alisson", "Família Silva"),
        ("Carla Teste", "Thais", None),
        ("Davi Teste", "Casal", "Família Souza"),
        ("Eva Teste", "Casal", None),
    ]
    for i, (nome, de, fam) in enumerate(gente):
        r = 5 + i
        ws.cell(r, 1, nome)
        ws.cell(r, 2, de)
        ws.cell(r, 3, fam)
        ws.cell(r, 4, 1)
        ws.cell(r, 5, 0)
        ws.cell(r, 6, f"=D{r}+E{r}")
        ws.cell(r, 12, f'=IF(C{r}="","",C{r})')
    ro = wb.create_sheet("Roteiro do dia")
    ro["A4"], ro["B4"] = "Horário", "Momento"
    ro["A5"], ro["B5"] = "11:00", "Cerimônia"
    ro["A6"], ro["B6"] = "12:00", "Almoço"
    wb.save(caminho)


def _formulas(caminho):
    wb = load_workbook(caminho)
    return sum(
        1
        for ws in wb
        for linha in ws.iter_rows()
        for c in linha
        if isinstance(c.value, str) and c.value.startswith("=")
    )


@pytest.fixture
def arquivos(tmp_path):
    ent = tmp_path / "entrada.xlsx"
    _planilha(ent)
    return ent, tmp_path / "saida.xlsx"


def test_cria_codigos_unicos(arquivos):
    ent, sai = arquivos
    r = preparar(str(ent), str(sai))
    ws = load_workbook(sai)["Convidados"]
    codigos = [ws.cell(r_, 15).value for r_ in range(5, 10)]
    assert codigos == ["C0001", "C0002", "C0003", "C0004", "C0005"]
    assert len(set(codigos)) == 5
    assert r["codigos_criados"] == 5
    assert ws["O4"].value == "Código"
    assert ws["P4"].value == "Código da família"


def test_segunda_execucao_nao_muda_codigos(arquivos, tmp_path):
    ent, sai = arquivos
    preparar(str(ent), str(sai))
    antes = [(c.coordinate, c.value) for l in load_workbook(sai)["Convidados"].iter_rows() for c in l]
    sai2 = tmp_path / "saida2.xlsx"
    r = preparar(str(sai), str(sai2))
    depois = [(c.coordinate, c.value) for l in load_workbook(sai2)["Convidados"].iter_rows() for c in l]
    assert r == {"codigos_criados": 0, "familias_criadas": 0}
    assert antes == depois


def test_mesma_familia_mesmo_codigo(arquivos):
    ent, sai = arquivos
    preparar(str(ent), str(sai))
    ws = load_workbook(sai)["Convidados"]
    assert ws["P5"].value == ws["P6"].value
    assert ws["P5"].value != ws["P8"].value


def test_sem_familia_recebe_codigo_proprio(arquivos):
    ent, sai = arquivos
    r = preparar(str(ent), str(sai))
    ws = load_workbook(sai)["Convidados"]
    assert ws["P7"].value != ws["P9"].value
    assert ws["P7"].value not in (ws["P5"].value, ws["P8"].value)
    assert r["familias_criadas"] == 4  # Silva, Souza e duas pessoas sozinhas
    assert ws["P5"].value == "F001"


def test_formulas_preservadas(arquivos):
    ent, sai = arquivos
    antes = _formulas(ent)
    preparar(str(ent), str(sai))
    assert antes > 0
    assert _formulas(sai) == antes
    ws = load_workbook(sai)["Convidados"]
    assert ws["F5"].value == "=D5+E5"
    assert ws["L5"].value == '=IF(C5="","",C5)'


def test_aba_portal_e_roteiro(arquivos):
    ent, sai = arquivos
    preparar(str(ent), str(sai))
    wb = load_workbook(sai)
    portal = {r[0].value: r[1].value for r in wb["Portal"].iter_rows()}
    assert portal["dataCivil"] == "21/10/2028"
    assert portal["igrejaData"] == "28/10/2028"
    assert portal["igrejaHora"] == "11:00"
    assert portal["festaHora"] == "12:00"
    for chave in ("horaCivil", "igrejaNome", "igrejaEndereco", "festaLocal", "festaEndereco"):
        assert chave in portal
    ro = wb["Roteiro do dia"]
    assert ro["E4"].value == "Mostrar no site"
    assert ro["E5"].value == "Não" and ro["E6"].value == "Não"


def test_valor_do_portal_preenchido_nao_e_trocado(arquivos, tmp_path):
    ent, sai = arquivos
    preparar(str(ent), str(sai))
    wb = load_workbook(sai)
    for r in wb["Portal"].iter_rows():
        if r[0].value == "igrejaNome":
            r[1].value = "Igreja Inventada"
        if r[0].value == "dataCivil":
            r[1].value = "22/10/2028"
    wb["Roteiro do dia"]["E5"] = "Sim"
    wb.save(sai)
    sai2 = tmp_path / "s2.xlsx"
    preparar(str(sai), str(sai2))
    wb2 = load_workbook(sai2)
    portal = {r[0].value: r[1].value for r in wb2["Portal"].iter_rows()}
    assert portal["igrejaNome"] == "Igreja Inventada"
    assert portal["dataCivil"] == "22/10/2028"
    assert wb2["Roteiro do dia"]["E5"].value == "Sim"


def test_codigos_novos_continuam_do_maior(arquivos, tmp_path):
    ent, sai = arquivos
    preparar(str(ent), str(sai))
    wb = load_workbook(sai)
    ws = wb["Convidados"]
    ws["A10"], ws["C10"] = "Fábio Teste", "Família Silva"
    wb.save(sai)
    sai2 = tmp_path / "s2.xlsx"
    r = preparar(str(sai), str(sai2))
    ws2 = load_workbook(sai2)["Convidados"]
    assert ws2["O10"].value == "C0006"
    assert ws2["P10"].value == ws2["P5"].value
    assert r == {"codigos_criados": 1, "familias_criadas": 0}


def test_cria_cabecalho_idade_sem_tocar_nas_linhas(arquivos):
    ent, sai = arquivos
    wb = load_workbook(ent)
    wb["Convidados"]["Q6"] = 7  # idade já digitada pelo usuário
    wb.save(ent)
    preparar(str(ent), str(sai))
    ws = load_workbook(sai)["Convidados"]
    assert ws["Q4"].value == "Idade"
    assert ws["Q6"].value == 7
    assert ws["Q5"].value is None


def test_cabecalho_q4_ocupado_e_mantido_e_idade_vai_para_coluna_livre(arquivos):
    ent, sai = arquivos
    wb = load_workbook(ent)
    wb["Convidados"]["Q4"] = "Outra coisa"
    wb.save(ent)
    preparar(str(ent), str(sai))
    ws = load_workbook(sai)["Convidados"]
    assert ws["Q4"].value == "Outra coisa"
    assert ws["R4"].value == "Idade"


def _planilha_com_idade_na_coluna_o(caminho):
    """Layout real: o usuário criou 'Idade da criança (anos)' na coluna O."""
    _planilha(caminho)
    wb = load_workbook(caminho)
    ws = wb["Convidados"]
    ws["O4"] = "Idade da criança (anos)"
    ws["O7"] = 6  # idade já digitada
    wb.save(caminho)


def test_nao_grava_codigos_na_coluna_de_idade_existente(tmp_path):
    ent, sai = tmp_path / "e.xlsx", tmp_path / "s.xlsx"
    _planilha_com_idade_na_coluna_o(ent)
    r = preparar(str(ent), str(sai))
    ws = load_workbook(sai)["Convidados"]
    assert ws["O4"].value == "Idade da criança (anos)"
    assert ws["O7"].value == 6
    assert [ws.cell(rr, 15).value for rr in (5, 6, 8, 9)] == [None, None, None, None]
    assert ws["P4"].value == "Código" and ws["Q4"].value == "Código da família"
    assert ws["P5"].value == "C0001" and ws["Q5"].value == "F001"
    assert r["codigos_criados"] == 5


def test_nao_cria_outra_coluna_idade_se_ja_existe(tmp_path):
    ent, sai = tmp_path / "e.xlsx", tmp_path / "s.xlsx"
    _planilha_com_idade_na_coluna_o(ent)
    preparar(str(ent), str(sai))
    cab = [c.value for c in load_workbook(sai)["Convidados"][4]]
    assert sum(1 for v in cab if isinstance(v, str) and v.lower().startswith("idade")) == 1


def test_segunda_execucao_com_layout_deslocado_nao_muda_nada(tmp_path):
    ent, sai, sai2 = tmp_path / "e.xlsx", tmp_path / "s.xlsx", tmp_path / "s2.xlsx"
    _planilha_com_idade_na_coluna_o(ent)
    preparar(str(ent), str(sai))
    r = preparar(str(sai), str(sai2))
    assert r == {"codigos_criados": 0, "familias_criadas": 0}
    a = [(c.coordinate, c.value) for l in load_workbook(sai)["Convidados"].iter_rows() for c in l]
    b = [(c.coordinate, c.value) for l in load_workbook(sai2)["Convidados"].iter_rows() for c in l]
    assert a == b


def _injetar_validacao_x14(caminho):
    """Simula as listas suspensas "estendidas" do Excel (referência a outra aba), que o openpyxl descarta."""
    import zipfile
    import shutil

    tmp = str(caminho) + ".tmp"
    with zipfile.ZipFile(caminho) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            dados = zin.read(item.filename)
            if item.filename == "xl/worksheets/sheet1.xml":
                x = dados.decode("utf8")
                ext = (
                    '<extLst><ext uri="{CCE6A557-97BC-4b89-ADB6-D9C93CAAB3DF}" '
                    'xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main">'
                    '<x14:dataValidations xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main" count="1">'
                    '<x14:dataValidation type="list" allowBlank="1"><x14:formula1><xm:f>Mesas!$A$13:$A$92</xm:f></x14:formula1>'
                    "<xm:sqref>C5:C404</xm:sqref></x14:dataValidation></x14:dataValidations></ext></extLst>"
                )
                x = x.replace("</worksheet>", ext + "</worksheet>")
                dados = x.encode("utf8")
            zout.writestr(item, dados)
    shutil.move(tmp, caminho)


def test_listas_suspensas_estendidas_sao_preservadas(tmp_path):
    ent, sai = tmp_path / "e.xlsx", tmp_path / "s.xlsx"
    _planilha(ent)
    wb = load_workbook(ent)
    wb.create_sheet("Mesas")
    wb.save(ent)
    _injetar_validacao_x14(ent)
    preparar(str(ent), str(sai))
    ws = load_workbook(sai)["Convidados"]
    listas = [(dv.formula1, str(dv.sqref)) for dv in ws.data_validations.dataValidation if dv.type == "list"]
    assert ("Mesas!$A$13:$A$92", "C5:C404") in listas
