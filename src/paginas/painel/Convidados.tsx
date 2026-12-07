import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { usarConfirmacao } from '../../componentes/ConfirmarAcao'
import { eventoAtual } from '../../data/escopo'
import { ouvirFamilias, trocarLink } from '../../data/familias'
import { evento as lerEvento } from '../../data/eventos'
import { formatarIdade } from '../../domain/idade'
import { filtrarLista, type ItemLista } from '../../domain/lista'
import { linkFamilia, linkWhatsApp, montarMensagem } from '../../domain/links'
import type { Pessoa } from '../../domain/tipos'
import Acesso from './Acesso'
import CopiarLista from './CopiarLista'
import Filtros from './Filtros'

const base = () => window.location.origin + window.location.pathname
type FiltroStatus = 'todos' | 'confirmado' | 'nao' | 'aguardando' | 'pendentes'
type FiltroComposicao = 'todos' | 'familias' | 'individuais'
type Ordem = 'alfabetica' | 'familia' | 'grupo'

const rotuloPresenca = (p: Pessoa) =>
  p.situacao === 'pendente'
    ? 'Pendente'
    : p.presenca === 'confirmado'
      ? 'Vai'
      : p.presenca === 'nao'
        ? 'Não vai'
        : 'Sem resposta'

const classePresenca = (p: Pessoa) =>
  p.situacao === 'pendente'
    ? 'selo--pendente'
    : p.presenca === 'confirmado'
      ? 'selo--confirmado'
      : p.presenca === 'nao'
        ? 'selo--nao'
        : 'selo--aguardando'

type DadosDoEvento = { tipo?: string; titulo?: string }

function Cartao({ item, evento }: { item: ItemLista; evento?: DadosDoEvento }) {
  const [token, setToken] = useState(item.token)
  const [trocando, setTrocando] = useState(false)
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const { pedir, dialogo } = usarConfirmacao()
  const link = linkFamilia(base(), token)
  const r = item.resumo

  async function trocar() {
    const ok = await pedir({
      titulo: `Gerar novo link para ${item.nome}?`,
      mensagem: 'O link antigo deixará de funcionar imediatamente e será preciso enviar o novo link para a família.',
      confirmar: 'Gerar novo link',
      perigo: true,
    })
    if (!ok) return
    setTrocando(true)
    setErro('')
    try {
      setToken(await trocarLink(item.token))
    } catch {
      setErro('Não foi possível trocar o link. Tente de novo.')
    } finally {
      setTrocando(false)
    }
  }

  return (
    <li className="convidados__cartao">
      <div className="convidados__cartao-topo">
        <div>
          <div className="convidados__etiquetas">
            <span className="selo selo--codigo">{item.codigo}</span>
            {item.convidadoDe && <span className="selo selo--grupo">{item.convidadoDe}</span>}
            {item.mesa && <span className="selo selo--mesa">{item.mesa}</span>}
          </div>
          <h2>{item.nome}</h2>
        </div>
        <p className="convidados__resumo">
          {item.pessoas.length} {item.pessoas.length === 1 ? 'pessoa' : 'pessoas'} · {r.confirmado} vão · {r.nao} não vão · {r.aguardando} sem resposta
          {r.pendentes > 0 && ` · ${r.pendentes} aguardando aprovação`}
        </p>
      </div>

      {item.pessoas.length > 0 && (
        <ul className="convidados__membros" aria-label={`Integrantes de ${item.nome}`}>
          {item.pessoas.map((p) => (
            <li key={p.codigo} className="convidados__membro">
              <span className="convidados__membro-info">
                {p.foto && <img className="convidados__foto" src={p.foto} alt="" />}
                <span>
                  <strong className="convidados__membro-nome">
                    {p.nome}
                    {p.tipo === 'crianca' ? ` (${p.idade !== undefined ? formatarIdade(p.idade) : 'idade não informada'})` : ''}
                  </strong>
                  {p.nomeAnterior && <span className="convidados__resumo"> · antes: {p.nomeAnterior}</span>}
                </span>
              </span>
              <span className={`selo ${classePresenca(p)}`}>{rotuloPresenca(p)}</span>
            </li>
          ))}
        </ul>
      )}

      {item.privadoDesatualizado && <p className="convidados__aviso">Reimporte a planilha: o telefone está ligado a um link antigo.</p>}
      <div className="convidados__rodape-cartao">
        <p className="convidados__link">{link}</p>
        <div className="convidados__acoes">
          <a className="botao" href={linkWhatsApp(item.telefone, montarMensagem(item.nome, link, evento))} target="_blank" rel="noopener noreferrer">
            Enviar por WhatsApp
          </a>
          <Link className="botao botao--secundario" to={`/painel/convidados/${item.token}`}>Editar</Link>
          <button type="button" className="botao--secundario" onClick={async () => { await navigator.clipboard?.writeText(link); setCopiado(true) }}>
            {copiado ? 'Link copiado' : 'Copiar link'}
          </button>
          <button type="button" className="botao--perigo" onClick={trocar} disabled={trocando}>Trocar link</button>
        </div>
        {erro && <p role="alert">{erro}</p>}
      </div>
      {dialogo}
    </li>
  )
}

function Lista() {
  const [itens, setItens] = useState<ItemLista[] | null>(null)
  const [busca, setBusca] = useState('')
  const [grupo, setGrupo] = useState<string>('todos')
  const [status, setStatus] = useState<FiltroStatus>('todos')
  const [composicao, setComposicao] = useState<FiltroComposicao>('todos')
  const [ordem, setOrdem] = useState<Ordem>('alfabetica')
  const [erro, setErro] = useState('')

  useEffect(() => ouvirFamilias(setItens, () => setErro('Não foi possível carregar os convidados.')), [])
  // Título e tipo do evento atual: a mensagem do WhatsApp cita o evento certo.
  const [dadosEvento, setDadosEvento] = useState<DadosDoEvento | undefined>(undefined)
  useEffect(() => {
    let vivo = true
    lerEvento(eventoAtual())
      .then((d) => vivo && d && setDadosEvento({ tipo: d.tipo as string | undefined, titulo: d.titulo as string | undefined }))
      .catch(() => undefined)
    return () => { vivo = false }
  }, [])

  const grupos = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const i of itens ?? []) {
      const g = i.convidadoDe?.trim() || 'Sem grupo'
      mapa.set(g, (mapa.get(g) ?? 0) + 1)
    }
    return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
  }, [itens])

  const visiveis = useMemo(() => {
    const filtrados = filtrarLista(itens ?? [], busca).filter((i) => {
      if (grupo !== 'todos') {
        const g = i.convidadoDe?.trim() || 'Sem grupo'
        if (g !== grupo) return false
      }
      if (composicao === 'familias' && i.pessoas.length < 2) return false
      if (composicao === 'individuais' && i.pessoas.length !== 1) return false
      if (status === 'confirmado' && i.resumo.confirmado === 0) return false
      if (status === 'nao' && i.resumo.nao === 0) return false
      if (status === 'aguardando' && i.resumo.aguardando === 0) return false
      if (status === 'pendentes' && i.resumo.pendentes === 0) return false
      return true
    })
    if (ordem === 'familia') {
      return [...filtrados].sort((a, b) => Number(b.pessoas.length > 1) - Number(a.pessoas.length > 1) || a.codigo.localeCompare(b.codigo))
    }
    if (ordem === 'grupo') {
      return [...filtrados].sort((a, b) =>
        (a.convidadoDe ?? 'ZZZ').localeCompare(b.convidadoDe ?? 'ZZZ', 'pt-BR') || a.codigo.localeCompare(b.codigo),
      )
    }
    return filtrados
  }, [itens, busca, grupo, status, composicao, ordem])

  const totalPessoasVisiveis = useMemo(() => visiveis.reduce((s, i) => s + i.pessoas.length, 0), [visiveis])

  return (
    <main className="convidados">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Envio de convites · Agrupado por família</p>
          <h1>Convidados</h1>
        </div>
        <div className="painel__cabecalho-acoes">
          {itens && (
            <p className="convidados__resumo">
              {visiveis.length} de {itens.length} famílias · {totalPessoasVisiveis} {totalPessoasVisiveis === 1 ? 'pessoa' : 'pessoas'}
            </p>
          )}
          <CopiarLista />
          <Link className="botao" to="/painel/convidados/nova">Novo convidado</Link>
        </div>
      </div>

      <Filtros rotulo="Filtros de convidados" ativos={[busca.trim() !== '', grupo !== 'todos', status !== 'todos', composicao !== 'todos'].filter(Boolean).length}>
        <div className="painel__filtros-linha">
          <div className="painel__busca">
            <label htmlFor="busca-convidados">Buscar</label>
            <input id="busca-convidados" type="search" placeholder="Família, pessoa, grupo ou mesa" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <div className="campo painel__filtro-select">
            <label htmlFor="ordem-convidados">Organizar por</label>
            <select id="ordem-convidados" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
              <option value="alfabetica">Nome da família (A–Z)</option>
              <option value="familia">Famílias agrupadas (código)</option>
              <option value="grupo">Grupo (Convidado de)</option>
            </select>
          </div>
          <div className="campo painel__filtro-select">
            <label htmlFor="composicao-convidados">Tipo</label>
            <select id="composicao-convidados" value={composicao} onChange={(e) => setComposicao(e.target.value as FiltroComposicao)}>
              <option value="todos">Todos os grupos</option>
              <option value="familias">Somente famílias (2+)</option>
              <option value="individuais">Somente individuais (1)</option>
            </select>
          </div>
        </div>

        <div className="painel__filtros-chips">
          {grupos.length > 0 && (
            <div className="painel__chip-grupo" role="group" aria-label="Filtrar por grupo">
              <span className="painel__chip-titulo">Grupo:</span>
              <button type="button" className="chip" aria-pressed={grupo === 'todos'} onClick={() => setGrupo('todos')}>
                Todos ({itens?.length ?? 0})
              </button>
              {grupos.map(([nomeGrupo, qtd]) => (
                <button key={nomeGrupo} type="button" className="chip" aria-pressed={grupo === nomeGrupo} onClick={() => setGrupo(nomeGrupo)}>
                  {nomeGrupo} ({qtd})
                </button>
              ))}
            </div>
          )}

          <div className="painel__chip-grupo" role="group" aria-label="Filtrar por presença">
            <span className="painel__chip-titulo">Status:</span>
            {([
              ['todos', 'Todos'],
              ['confirmado', 'Confirmados'],
              ['nao', 'Não vão'],
              ['aguardando', 'Sem resposta'],
              ['pendentes', 'Pendentes'],
            ] as const).map(([v, r]) => (
              <button key={v} type="button" className="chip" aria-pressed={status === v} onClick={() => setStatus(v)}>
                {r}
              </button>
            ))}
          </div>
        </div>
      </Filtros>

      {erro && <p role="alert">{erro}</p>}
      {itens === null && !erro && <p role="status" className="estado-carregando">Carregando…</p>}
      {itens && visiveis.length === 0 && (
        <div className="painel__vazio">
          <p>Nenhum convidado encontrado com os filtros atuais.</p>
          {(busca || grupo !== 'todos' || status !== 'todos' || composicao !== 'todos') && (
            <button type="button" className="botao--secundario" onClick={() => { setBusca(''); setGrupo('todos'); setStatus('todos'); setComposicao('todos') }}>
              Limpar filtros
            </button>
          )}
        </div>
      )}
      <ul className="convidados__lista convidados__lista--grade">
        {visiveis.map((i) => <Cartao key={i.token} item={i} evento={dadosEvento} />)}
      </ul>
    </main>
  )
}

export default function Convidados() {
  return (
    <Acesso exigir="noivo">
      <Lista />
    </Acesso>
  )
}
