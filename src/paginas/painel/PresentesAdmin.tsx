import { useEffect, useMemo, useState } from 'react'
import { usarConfirmacao } from '../../componentes/ConfirmarAcao'
import { lerPix, salvarPix } from '../../data/config'
import { lerPresentesEvento, salvarPresentesEvento, type CamposPresentesEvento } from '../../data/modoPresentes'
import { eventoAtual } from '../../data/escopo'
import { ouvirConfigPublica } from '../../data/convidado'
import { ouvirFamilias } from '../../data/familias'
import { definirAtivo, liberar, liberarVaga, marcarPago, ouvirPresentes, ouvirReservasAdmin, salvarPresente, type PresenteComVagas, type ReservaLida } from '../../data/presentes'
import { chavePixPublica, validarPix } from '../../domain/evento'
import type { ItemLista } from '../../domain/lista'
import { imagemSegura, lerValor, linkSeguro, lojaDe, modoDe, NUMERACAO_MAX, rotuloLoja, validarNumeracao, validarPresente, vagasLivres, type DadosPresente, type ModoPresentes } from '../../domain/presentes'
import type { ConfigPublica } from '../../domain/tipos'
import CartaoPresente, { Foto, real } from '../convidado/CartaoPresente'
import Acesso from './Acesso'

/** Chave Pix mostrada no topo da lista de presentes, com o botão "Copiar Pix". */
function CartaoPix() {
  const [chave, setChave] = useState('')
  const [nome, setNome] = useState('')
  const [carregado, setCarregado] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    lerPix()
      .then((p) => { setChave(p.pixChave); setNome(p.pixNome); setCarregado(true) })
      .catch(() => setMsg('Não foi possível carregar o Pix.'))
  }, [])
  const erros = validarPix(chave, nome)

  async function salvar() {
    if (!carregado || erros.length) return
    try {
      await salvarPix({ pixChave: chave, pixNome: nome })
      setMsg(chave.trim() ? 'Pix salvo.' : 'Pix removido: o convidado não vê mais o bloco de Pix.')
    } catch {
      setMsg('Não foi possível salvar o Pix. Tente de novo.')
    }
  }

  return (
    <section className="painel__form-cartao presentes-admin__pix" aria-label="Pix para presentes">
      <h2>Pix para presentes</h2>
      <p className="importar__meta">Aparece no topo da lista de presentes, com o botão “Copiar Pix”. Deixe a chave vazia para não mostrar Pix.</p>
      <div className="painel__grade-2">
        <div className="campo">
          <label htmlFor="pix-chave">Chave Pix</label>
          <input id="pix-chave" value={chave} maxLength={77} autoComplete="off" onChange={(e) => { setChave(e.target.value); setMsg('') }} />
        </div>
        <div className="campo">
          <label htmlFor="pix-nome">Nome de quem recebe o Pix</label>
          <input id="pix-nome" value={nome} maxLength={80} onChange={(e) => { setNome(e.target.value); setMsg('') }} />
        </div>
      </div>
      {chavePixPublica(chave) && (
        <p role="note" className="evento__aviso">Esta chave ficará visível para qualquer pessoa. Prefira uma chave aleatória.</p>
      )}
      {erros.map((e) => <p key={e} role="alert">{e}</p>)}
      <div className="convidados__acoes">
        <button type="button" onClick={salvar} disabled={!carregado || erros.length > 0}>Salvar Pix</button>
        {msg && <p role="status" className={msg.startsWith('Não') ? 'convidados__resumo' : 'aviso aviso--sucesso'}>{msg}</p>}
      </div>
    </section>
  )
}

/** Como a lista funciona (reserva ou só sugestões) e a numeração da aniversariante. */
function CartaoModo() {
  const [campos, setCampos] = useState<CamposPresentesEvento | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    lerPresentesEvento()
      .then(setCampos)
      .catch(() => setMsg('Não foi possível carregar a configuração de presentes.'))
  }, [])

  if (!campos) {
    return msg ? <p role="alert">{msg}</p> : <p role="status" className="estado-carregando">Carregando…</p>
  }
  const erros = validarNumeracao({ roupa: campos.numeracaoRoupa, calcado: campos.numeracaoCalcado, brinquedos: campos.numeracaoBrinquedos })

  function mudar(parcial: Partial<CamposPresentesEvento>) {
    setCampos((c) => (c ? { ...c, ...parcial } : c))
    setMsg('')
  }

  async function salvar() {
    if (erros.length) return
    try {
      await salvarPresentesEvento(campos!)
      setMsg('Configuração salva.')
    } catch {
      setMsg('Não foi possível salvar. Tente de novo.')
    }
  }

  return (
    <section className="painel__form-cartao presentes-admin__pix" aria-label="Modo e numeração">
      <h2>Modo e numeração</h2>
      <p className="importar__meta">Define se os convidados reservam presentes ou só veem sugestões, e mostra a numeração da aniversariante.</p>
      <div className="campo">
        <label htmlFor="modo-presentes">Como funciona a lista</label>
        <select id="modo-presentes" value={campos.modo} onChange={(e) => mudar({ modo: modoDe(e.target.value) as ModoPresentes })}>
          <option value="reserva">Reservas e Pix: o convidado reserva um presente</option>
          <option value="sugestoes">Só sugestões: sem reserva e sem Pix</option>
        </select>
      </div>
      {campos.modo === 'sugestoes' && (
        <p className="importar__meta">Os convidados não veem o Pix nem o botão Reservar. Os presentes e a numeração aparecem normalmente.</p>
      )}
      <div className="painel__grade-2">
        <div className="campo">
          <label htmlFor="num-roupa">Numeração de roupa</label>
          <input id="num-roupa" value={campos.numeracaoRoupa} maxLength={NUMERACAO_MAX} placeholder="Ex.: 4 anos" onChange={(e) => mudar({ numeracaoRoupa: e.target.value })} />
        </div>
        <div className="campo">
          <label htmlFor="num-calcado">Numeração de calçado</label>
          <input id="num-calcado" value={campos.numeracaoCalcado} maxLength={NUMERACAO_MAX} placeholder="Ex.: 20" onChange={(e) => mudar({ numeracaoCalcado: e.target.value })} />
        </div>
        <div className="campo">
          <label htmlFor="num-brinquedos">Numeração de brinquedos</label>
          <input id="num-brinquedos" value={campos.numeracaoBrinquedos} maxLength={NUMERACAO_MAX} placeholder="Ex.: 3 a 5 anos" onChange={(e) => mudar({ numeracaoBrinquedos: e.target.value })} />
        </div>
      </div>
      {erros.map((e) => <p key={e} role="alert">{e}</p>)}
      <div className="convidados__acoes">
        <button type="button" onClick={salvar} disabled={erros.length > 0}>Salvar modo e numeração</button>
        {msg && <p role="status" className={msg.startsWith('Não') ? 'convidados__resumo' : 'aviso aviso--sucesso'}>{msg}</p>}
      </div>
    </section>
  )
}

const textoValor = (p: PresenteComVagas) =>
  p.tipo === 'cota' && p.valorCota
    ? `Cota de ${real(p.valorCota)}${p.valor ? ` · total ${real(p.valor)}` : ''}`
    : p.valor ? real(p.valor) : 'Sem valor'

/** A lista exatamente como o convidado vê (só os ativos), sem reservar de verdade. */
function PreviaConvidado({ presentes }: { presentes: PresenteComVagas[] }) {
  const [config, setConfig] = useState<ConfigPublica | null>(null)
  useEffect(() => ouvirConfigPublica(setConfig, () => setConfig(null), eventoAtual()), [])
  const visiveis = presentes.filter((p) => p.ativo)
  const escondidos = presentes.length - visiveis.length
  const sugestoes = modoDe(config?.modoPresentes) === 'sugestoes'
  return (
    <section className="presentes-admin__previa-convidado" aria-label="Prévia do convidado">
      <p className="aviso">
        Prévia: é assim que o convidado vê a lista agora. O botão Reservar fica desativado aqui; os links da loja abrem de verdade, para conferir.
        {escondidos > 0 && ` ${escondidos} ${escondidos === 1 ? 'presente desativado não aparece' : 'presentes desativados não aparecem'} para o convidado.`}
      </p>
      {sugestoes ? null : config?.pixChave ? (
        <section className="presentes__pix" aria-label="Pix">
          <div className="presentes__pix-dados">
            <p className="eyebrow">Transferência via Pix</p>
            <p>Pix{config.pixNome ? ` de ${config.pixNome}` : ''}: <strong className="presentes__chave">{config.pixChave}</strong></p>
          </div>
        </section>
      ) : (
        <p className="convidados__aviso">Sem chave Pix: o bloco de Pix não aparece para o convidado. Cadastre em Gerenciar → Pix para presentes.</p>
      )}
      {visiveis.length === 0 ? (
        <div className="painel__vazio"><p>Nenhum presente ativo: o convidado vê a lista vazia.</p></div>
      ) : (
        <ul className="presentes__lista">
          {visiveis.map((p) => (
            <CartaoPresente key={p.id} presente={p} reservar={sugestoes ? null : <button type="button" disabled title="Desativado na prévia">Reservar</button>} />
          ))}
        </ul>
      )}
    </section>
  )
}

function Painel() {
  const [vista, setVista] = useState<'gerenciar' | 'previa'>('gerenciar')
  const [presentes, setPresentes] = useState<PresenteComVagas[] | null>(null)
  const [reservas, setReservas] = useState<ReservaLida[]>([])
  const [familias, setFamilias] = useState<ItemLista[]>([])
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState<string | undefined>()
  const [titulo, setTitulo] = useState('')
  const [tipo, setTipo] = useState<'item' | 'cota'>('item')
  const [quantidade, setQuantidade] = useState('1')
  const [valorTotal, setValorTotal] = useState('')
  const [valorCota, setValorCota] = useState('')
  const [cotaManual, setCotaManual] = useState(false)
  const [link, setLink] = useState('')
  const [imagem, setImagem] = useState('')
  const [fotoFalhou, setFotoFalhou] = useState(false)
  const { pedir, dialogo } = usarConfirmacao()

  useEffect(() => ouvirPresentes({ todos: true }, setPresentes, () => setErro('Não foi possível carregar os presentes.')), [])
  useEffect(() => ouvirReservasAdmin(setReservas, () => setReservas([])), [])
  useEffect(() => ouvirFamilias(setFamilias, () => {}), [])
  const nomeDe = useMemo(() => new Map(familias.map((f) => [f.token, f.nome])), [familias])

  // Sugestão para cota: valor de referência dividido pela quantidade (o noivo pode trocar).
  const sugestaoCota = useMemo(() => {
    const total = lerValor(valorTotal)
    const qtd = Number(quantidade)
    if (tipo !== 'cota' || total === undefined || Number.isNaN(total) || !(qtd >= 1)) return ''
    return String(Math.round((total / qtd) * 100) / 100).replace('.', ',')
  }, [tipo, valorTotal, quantidade])
  const valorCotaMostrado = cotaManual ? valorCota : sugestaoCota
  const imagemValida = imagemSegura(imagem.trim())

  function limpar() {
    setEditando(undefined); setTitulo(''); setTipo('item'); setQuantidade('1'); setValorTotal(''); setValorCota('')
    setCotaManual(false); setLink(''); setImagem(''); setFotoFalhou(false); setErro('')
  }

  async function enviar() {
    const total = lerValor(valorTotal)
    const cota = tipo === 'cota' ? lerValor(valorCotaMostrado) : undefined
    if (Number.isNaN(total) || Number.isNaN(cota)) return setErro('Digite os valores só com números, por exemplo 1.234,56.')
    const dados: DadosPresente = {
      titulo: titulo.trim(), tipo, quantidade: tipo === 'item' ? 1 : Number(quantidade),
      ...(total !== undefined ? { valor: total } : {}),
      ...(cota !== undefined ? { valorCota: cota } : {}),
      ...(link.trim() ? { link: link.trim() } : {}),
      ...(imagem.trim() ? { imagem: imagem.trim() } : {}),
    }
    const erros = validarPresente(dados, { novo: !editando })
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
    setValorTotal(p.valor !== undefined ? String(p.valor).replace('.', ',') : '')
    setValorCota(p.valorCota !== undefined ? String(p.valorCota).replace('.', ',') : ''); setCotaManual(p.valorCota !== undefined)
    setLink(p.link ?? ''); setImagem(p.imagem ?? ''); setFotoFalhou(false)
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

      <div className="painel__chip-grupo" role="group" aria-label="Modo de visualização">
        <button type="button" className="chip" aria-pressed={vista === 'gerenciar'} onClick={() => setVista('gerenciar')}>Gerenciar</button>
        <button type="button" className="chip" aria-pressed={vista === 'previa'} onClick={() => setVista('previa')}>Ver como o convidado</button>
      </div>

      {erro && <p role="alert">{erro}</p>}

      {vista === 'previa' && presentes && <PreviaConvidado presentes={presentes} />}

      {vista === 'gerenciar' && <CartaoModo />}
      {vista === 'gerenciar' && <CartaoPix />}

      {vista === 'gerenciar' && <div className="presentes-admin__layout">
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
            <div className="campo">
              <label htmlFor="pr-qtd">Quantidade de cotas</label>
              <input id="pr-qtd" type="number" min={1} max={100} value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
            </div>
          )}
          <div className="campo">
            <label htmlFor="pr-valor-ref">Valor de referência (R$)</label>
            <input id="pr-valor-ref" inputMode="decimal" value={valorTotal} placeholder="Ex.: 1.234,56" onChange={(e) => setValorTotal(e.target.value)} />
            <p className="importar__meta">Preço do produto inteiro, só como referência: o convidado é avisado para conferir na loja.</p>
          </div>
          {tipo === 'cota' && (
            <div className="campo">
              <label htmlFor="pr-valor">Valor da cota (R$)</label>
              <input id="pr-valor" inputMode="decimal" value={valorCotaMostrado} onChange={(e) => { setCotaManual(true); setValorCota(e.target.value) }} />
              {!cotaManual && sugestaoCota && <p className="importar__meta">Sugestão: valor de referência dividido pela quantidade. Você pode trocar.</p>}
            </div>
          )}
          <div className="campo">
            <label htmlFor="pr-link">Link da loja (https://)</label>
            <input id="pr-link" value={link} onChange={(e) => setLink(e.target.value)} />
            {link.trim() && linkSeguro(link) && <p className="importar__meta">O botão para o convidado vai dizer: {rotuloLoja(link)}.</p>}
          </div>
          <div className="campo">
            <label htmlFor="pr-imagem">Endereço da imagem</label>
            <input id="pr-imagem" value={imagem} placeholder="https://http2.mlstatic.com/…" onChange={(e) => { setImagem(e.target.value); setFotoFalhou(false) }} />
            <p className="importar__meta">No anúncio do Mercado Livre, clique com o botão direito na foto e escolha “Copiar endereço da imagem”.</p>
            {imagemValida && !fotoFalhou && <img className="presentes-admin__previa" src={imagemValida} alt="Prévia da imagem" loading="lazy" onError={() => setFotoFalhou(true)} />}
            {imagemValida && fotoFalhou && <p role="status">Não foi possível carregar esta imagem. Confira o endereço.</p>}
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
                  <div className="presentes-admin__produto">
                    <Foto imagem={p.imagem} />
                    <div className="presentes-admin__produto-dados">
                      <h2>{p.titulo}</h2>
                      <p className="presentes__valor">{textoValor(p)}</p>
                      <p className="convidados__resumo">
                        {p.tipo === 'cota' ? `Cota · ${p.quantidade} no total` : 'Item'} · {vagasLivres(p, p.ocupadas).length} livres
                        {!p.ativo && ' · escondido dos convidados'}
                        {p.link && !linkSeguro(p.link) && ' · link inválido'}
                      </p>
                      {lojaDe(p.link) && (
                        <a className="presentes-admin__anuncio" href={linkSeguro(p.link)} target="_blank" rel="noopener noreferrer" aria-label={`Abrir o anúncio de ${p.titulo} (abre em nova aba)`}>
                          Abrir anúncio · {lojaDe(p.link)}
                        </a>
                      )}
                    </div>
                  </div>
                  {(!p.imagem || !p.link || !p.valor) && (
                    <p className="convidados__aviso">
                      Falta: {[!p.imagem && 'sem foto', !p.link && 'sem link', !p.valor && 'sem valor'].filter(Boolean).join(', ')}.
                    </p>
                  )}
                  <div className="convidados__acoes">
                    <button type="button" className="botao--secundario" onClick={() => editar(p)}>Editar</button>
                    <button type="button" className="confirmacao__discreto" onClick={() => agir(() => definirAtivo(p.id, !p.ativo))}>{p.ativo ? 'Desativar' : 'Ativar'}</button>
                  </div>
                  {orfas.map((n) => (
                    <p key={n} className="convidados__aviso">
                      Vaga {n + 1} ocupada sem reserva visível.{' '}
                      <button
                        type="button"
                        className="botao--perigo"
                        onClick={async () => {
                          const ok = await pedir({
                            titulo: `Liberar vaga ${n + 1}?`,
                            mensagem: 'Esta vaga voltará a ficar disponível para reserva na lista de presentes dos convidados.',
                            confirmar: 'Liberar vaga',
                            perigo: true,
                          })
                          if (ok) agir(() => liberarVaga(p.id, n))
                        }}
                      >
                        Liberar vaga
                      </button>
                    </p>
                  ))}
                  {minhas.length > 0 && (
                    <ul className="presenca__pessoas">
                      {minhas.map((r) => (
                        <li key={`${r.token}/${r.id}`} className="presenca__pessoa">
                          <span>{r.nomeConvidado} · {nomeDe.get(r.token)}{r.pago ? ' · pago' : ''}</span>
                          <span className="confirmacao__botoes">
                            <button type="button" className={r.pago ? 'botao--secundario' : undefined} onClick={() => agir(() => marcarPago(r.token, r.id, !r.pago))}>{r.pago ? 'Desmarcar pago' : 'Marcar como pago'}</button>
                            <button
                              type="button"
                              className="botao--perigo"
                              onClick={async () => {
                                const ok = await pedir({
                                  titulo: `Liberar reserva de ${r.nomeConvidado}?`,
                                  mensagem: `A reserva de ${r.nomeConvidado} será removida e a vaga voltará a ficar disponível para outros convidados.`,
                                  confirmar: 'Liberar reserva',
                                  perigo: true,
                                })
                                if (ok) agir(() => liberar(r.token, r.id))
                              }}
                            >
                              Liberar
                            </button>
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
      </div>}
      {dialogo}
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
