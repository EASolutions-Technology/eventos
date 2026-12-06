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


def test_cabecalho_q4_existente_e_mantido_com_aviso(arquivos):
    ent, sai = arquivos
    wb = load_workbook(ent)
    wb["Convidados"]["Q4"] = "Outra coisa"
    wb.save(ent)
    r = preparar(str(ent), str(sai))
    assert load_workbook(sai)["Convidados"]["Q4"].value == "Outra coisa"
    assert r.get("aviso_q4")
