import { useEffect, useMemo, useState } from 'react'
import { ouvirFamilias, trocarLink } from '../../data/familias'
import { formatarIdade } from '../../domain/idade'
import { filtrarLista, type ItemLista } from '../../domain/lista'
import { linkFamilia, linkWhatsApp, montarMensagem } from '../../domain/links'
import Acesso from './Acesso'

const base = () => window.location.origin + window.location.pathname

function Cartao({ item }: { item: ItemLista }) {
  const [token, setToken] = useState(item.token)
  const [trocando, setTrocando] = useState(false)
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const link = linkFamilia(base(), token)
  const r = item.resumo

  async function trocar() {
    if (!window.confirm(`Gerar um link novo para ${item.nome}? O link antigo deixa de funcionar.`)) return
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
        <h2>{item.nome}</h2>
        <p className="convidados__resumo">
          {item.pessoas.length} {item.pessoas.length === 1 ? 'pessoa' : 'pessoas'} · {r.confirmado} vão · {r.nao} não vão · {r.aguardando} sem resposta
          {r.pendentes > 0 && ` · ${r.pendentes} aguardando aprovação`}
        </p>
      </div>
      {item.pessoas.some((p) => p.tipo === 'crianca') && (
        <p className="convidados__resumo">
          Crianças: {item.pessoas.filter((p) => p.tipo === 'crianca').map((p) => `${p.nome} (${p.idade !== undefined ? formatarIdade(p.idade) : 'idade não informada'})`).join(', ')}
        </p>
      )}
      {item.pessoas.some((p) => p.nomeAnterior) && (
        <p className="convidados__resumo">
          Nomes corrigidos: {item.pessoas.filter((p) => p.nomeAnterior).map((p) => `${p.nome} (antes: ${p.nomeAnterior})`).join(', ')}
        </p>
      )}
      {item.privadoDesatualizado && <p className="convidados__aviso">Reimporte a planilha: o telefone está ligado a um link antigo.</p>}
      <p className="convidados__link">{link}</p>
      <div className="convidados__acoes">
        <a className="botao" href={linkWhatsApp(item.telefone, montarMensagem(item.nome, link))} target="_blank" rel="noopener noreferrer">
          Enviar por WhatsApp
        </a>
        <button type="button" className="botao--secundario" onClick={async () => { await navigator.clipboard?.writeText(link); setCopiado(true) }}>
          {copiado ? 'Link copiado' : 'Copiar link'}
        </button>
        <button type="button" className="botao--perigo" onClick={trocar} disabled={trocando}>Trocar link</button>
      </div>
      {erro && <p role="alert">{erro}</p>}
    </li>
  )
}

function Lista() {
  const [itens, setItens] = useState<ItemLista[] | null>(null)
  const [busca, setBusca] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => ouvirFamilias(setItens, () => setErro('Não foi possível carregar os convidados.')), [])
  const visiveis = useMemo(() => filtrarLista(itens ?? [], busca), [itens, busca])

  return (
    <main className="convidados">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Envio de convites</p>
          <h1>Convidados</h1>
        </div>
        {itens && <p className="convidados__resumo">{visiveis.length} de {itens.length} grupos</p>}
      </div>
      <div className="painel__busca">
        <label htmlFor="busca-convidados">Buscar</label>
        <input id="busca-convidados" type="search" placeholder="Nome da família ou convidado" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      {erro && <p role="alert">{erro}</p>}
      {itens === null && !erro && <p role="status" className="estado-carregando">Carregando…</p>}
      {itens && visiveis.length === 0 && <p className="convidados__resumo">Nenhum convidado encontrado.</p>}
      <ul className="convidados__lista">
        {visiveis.map((i) => <Cartao key={i.token} item={i} />)}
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
