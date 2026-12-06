import { useEffect, useMemo, useState } from 'react'
import { ouvirFamilias } from '../../data/familias'
import { definirAtivo, liberar, liberarVaga, marcarPago, ouvirPresentes, ouvirReservasAdmin, salvarPresente, type PresenteComVagas, type ReservaLida } from '../../data/presentes'
import type { ItemLista } from '../../domain/lista'
import { linkSeguro, validarPresente, vagasLivres, type DadosPresente } from '../../domain/presentes'
import Acesso from './Acesso'

function Painel() {
  const [presentes, setPresentes] = useState<PresenteComVagas[] | null>(null)
  const [reservas, setReservas] = useState<ReservaLida[]>([])
  const [familias, setFamilias] = useState<ItemLista[]>([])
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState<string | undefined>()
  const [titulo, setTitulo] = useState('')
  const [tipo, setTipo] = useState<'item' | 'cota'>('item')
  const [quantidade, setQuantidade] = useState('1')
  const [valor, setValor] = useState('')
  const [link, setLink] = useState('')

  useEffect(() => ouvirPresentes({ todos: true }, setPresentes, () => setErro('Não foi possível carregar os presentes.')), [])
  useEffect(() => ouvirReservasAdmin(setReservas, () => setReservas([])), [])
  useEffect(() => ouvirFamilias(setFamilias, () => {}), [])
  const nomeDe = useMemo(() => new Map(familias.map((f) => [f.token, f.nome])), [familias])

  function limpar() {
    setEditando(undefined); setTitulo(''); setTipo('item'); setQuantidade('1'); setValor(''); setLink('')
  }

  async function enviar() {
    const dados: DadosPresente = {
      titulo: titulo.trim(), tipo, quantidade: tipo === 'item' ? 1 : Number(quantidade),
      ...(tipo === 'cota' && valor.trim() ? { valorCota: Number(valor.replace(',', '.')) } : {}),
      ...(link.trim() ? { link: link.trim() } : {}),
    }
    const erros = validarPresente(dados)
    if (erros.length) return setErro(erros[0])
    setErro('')
    try {
      await salvarPresente(dados, editando)
      limpar()
    } catch {
      setErro('Não foi possível salvar. Tente novamente.')
    }
  }

  async function agir(fn: () => Promise<unknown>) {
    setErro('')
    try {
      await fn()
    } catch {
      setErro('Não foi possível salvar. Tente novamente.')
    }
  }

  function editar(p: PresenteComVagas) {
    setEditando(p.id); setTitulo(p.titulo); setTipo(p.tipo); setQuantidade(String(p.quantidade))
    setValor(p.valorCota !== undefined ? String(p.valorCota) : ''); setLink(p.link ?? '')
  }

  return (
    <main className="convidados">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Catálogo e baixas</p>
          <h1>Presentes</h1>
        </div>
        {presentes && <p className="convidados__resumo">{presentes.length} {presentes.length === 1 ? 'presente' : 'presentes'}</p>}
      </div>

      {erro && <p role="alert">{erro}</p>}

      <div className="presentes-admin__layout">
        <form className="painel__form-cartao presentes-admin__form" onSubmit={(e) => { e.preventDefault(); enviar() }}>
          <h2>{editando ? 'Editar presente' : 'Novo presente'}</h2>
          <div className="campo">
            <label htmlFor="pr-titulo">Nome do presente</label>
            <input id="pr-titulo" value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="pr-tipo">Tipo</label>
            <select id="pr-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as 'item' | 'cota')}>
              <option value="item">Item (uma reserva)</option>
              <option value="cota">Cota (várias reservas)</option>
            </select>
          </div>
          {tipo === 'cota' && (
            <div className="painel__grade-2">
              <div className="campo">
                <label htmlFor="pr-qtd">Quantidade de cotas</label>
                <input id="pr-qtd" type="number" min={1} max={100} value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
              </div>
              <div className="campo">
                <label htmlFor="pr-valor">Valor da cota (R$)</label>
                <input id="pr-valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
              </div>
            </div>
          )}
          <div className="campo">
            <label htmlFor="pr-link">Link da loja (https://)</label>
            <input id="pr-link" value={link} onChange={(e) => setLink(e.target.value)} />
          </div>
          <div className="convidados__acoes">
            <button type="submit">{editando ? 'Salvar alterações' : 'Adicionar presente'}</button>
            {editando && <button type="button" className="confirmacao__discreto" onClick={limpar}>Cancelar</button>}
          </div>
        </form>

        <div className="presentes-admin__lista">
          {presentes === null && !erro && <p role="status" className="estado-carregando">Carregando…</p>}
          {presentes && presentes.length === 0 && (
            <div className="painel__vazio">
              <p>Nenhum presente cadastrado ainda. Use o formulário ao lado para adicionar itens ou cotas.</p>
            </div>
          )}
          <ul className="convidados__lista">
            {(presentes ?? []).map((p) => {
              const minhas = reservas.filter((r) => r.presenteId === p.id && nomeDe.has(r.token))
              const comReserva = new Set(reservas.filter((r) => r.presenteId === p.id).map((r) => r.vaga))
              const orfas = p.ocupadas.filter((n) => !comReserva.has(n))
              return (
                <li key={p.id} className="convidados__cartao">
                  <div className="convidados__cartao-topo">
                    <h2>{p.titulo}</h2>
                    <p className="convidados__resumo">
                      {p.tipo === 'cota' ? `Cota · ${p.quantidade} no total` : 'Item'} · {vagasLivres(p, p.ocupadas).length} livres
                      {!p.ativo && ' · escondido dos convidados'}
                      {p.link && !linkSeguro(p.link) && ' · link inválido'}
                    </p>
                  </div>
                  <div className="convidados__acoes">
                    <button type="button" className="botao--secundario" onClick={() => editar(p)}>Editar</button>
                    <button type="button" className="confirmacao__discreto" onClick={() => agir(() => definirAtivo(p.id, !p.ativo))}>{p.ativo ? 'Desativar' : 'Ativar'}</button>
                  </div>
                  {orfas.map((n) => (
                    <p key={n} className="convidados__aviso">
                      Vaga {n + 1} ocupada sem reserva visível.{' '}
                      <button type="button" className="botao--perigo" onClick={() => { if (window.confirm('Liberar esta vaga?')) agir(() => liberarVaga(p.id, n)) }}>Liberar vaga</button>
                    </p>
                  ))}
                  {minhas.length > 0 && (
                    <ul className="presenca__pessoas">
                      {minhas.map((r) => (
                        <li key={`${r.token}/${r.id}`} className="presenca__pessoa">
                          <span>{r.nomeConvidado} · {nomeDe.get(r.token)}{r.pago ? ' · pago' : ''}</span>
                          <span className="confirmacao__botoes">
                            <button type="button" className={r.pago ? 'botao--secundario' : undefined} onClick={() => agir(() => marcarPago(r.token, r.id, !r.pago))}>{r.pago ? 'Desmarcar pago' : 'Marcar como pago'}</button>
                            <button type="button" className="botao--perigo" onClick={() => { if (window.confirm(`Liberar a reserva de ${r.nomeConvidado}?`)) agir(() => liberar(r.token, r.id)) }}>Liberar</button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </main>
  )
}

export default function PresentesAdmin() {
  return (
    <Acesso exigir="noivo">
      <Painel />
    </Acesso>
  )
}
