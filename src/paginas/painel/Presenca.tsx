import { useEffect, useMemo, useState } from 'react'
import { alterarPresenca, ouvirFamilias } from '../../data/familias'
import { formatarIdade } from '../../domain/idade'
import { filtrarLista, type ItemLista } from '../../domain/lista'
import { resumir } from '../../domain/resumo'
import type { Presenca as RespostaPresenca } from '../../domain/tipos'
import Acesso from './Acesso'
import Filtros from './Filtros'

const RESPOSTAS: { rotulo: string; valor: RespostaPresenca }[] = [
  { rotulo: 'Vai', valor: 'confirmado' },
  { rotulo: 'Não vai', valor: 'nao' },
  { rotulo: 'Sem resposta', valor: 'aguardando' },
]

type FiltroStatus = 'todos' | 'confirmado' | 'nao' | 'aguardando' | 'pendentes'
type Ordem = 'familia' | 'grupo' | 'alfabetica'

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

async function baixarPlanilha(itens: ItemLista[]) {
  const { exportar, baixar } = await import('../../planilha/exportar')
  const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  baixar(await exportar(itens), `convidados-${dia}.xlsx`)
}

function Painel() {
  const [itens, setItens] = useState<ItemLista[] | null>(null)
  const [busca, setBusca] = useState('')
  const [grupo, setGrupo] = useState<string>('todos')
  const [status, setStatus] = useState<FiltroStatus>('todos')
  const [ordem, setOrdem] = useState<Ordem>('familia')
  const [erro, setErro] = useState('')

  useEffect(() => ouvirFamilias(setItens, () => setErro('Não foi possível carregar os convidados.')), [])
  const geral = useMemo(() => resumir((itens ?? []).flatMap((i) => i.pessoas)), [itens])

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
  }, [itens, busca, grupo, status, ordem])

  async function mudar(token: string, codigo: string, valor: RespostaPresenca) {
    setErro('')
    try {
      await alterarPresenca(token, codigo, valor)
    } catch {
      setErro('Não foi possível salvar. Tente novamente.')
    }
  }

  return (
    <main className="convidados">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Acompanhamento em tempo real</p>
          <h1>Presença</h1>
        </div>
        <button type="button" className="botao--secundario" onClick={() => itens && baixarPlanilha(itens)} disabled={!itens}>
          Exportar planilha
        </button>
      </div>

      <section aria-label="Totais" className="presenca__totais">
        <p className="metrica metrica--destaque">
          <strong className="metrica__linha">
            <span className="metrica__rotulo">Vão: </span>
            <span className="metrica__valor">{geral.confirmados}</span>
          </strong>
          <span className="metrica__detalhe"> ({geral.adultos} adultos, {geral.criancas} crianças)</span>
        </p>
        <p className="metrica">
          <span className="metrica__rotulo">Não vão: </span>
          <span className="metrica__valor">{geral.naoVao}</span>
        </p>
        <p className="metrica">
          <span className="metrica__rotulo">Sem resposta: </span>
          <span className="metrica__valor">{geral.semResposta}</span>
        </p>
        <p className="metrica">
          <span className="metrica__rotulo">Aguardando aprovação: </span>
          <span className="metrica__valor">{geral.pendentes}</span>
        </p>
        {geral.criancasSemIdade > 0 && <p className="convidados__aviso">{plural(geral.criancasSemIdade, 'criança', 'crianças')} sem idade informada</p>}
      </section>

      <Filtros rotulo="Filtros de presença" ativos={[busca.trim() !== '', grupo !== 'todos', status !== 'todos'].filter(Boolean).length}>
        <div className="painel__filtros-linha">
          <div className="painel__busca">
            <label htmlFor="busca-presenca">Buscar</label>
            <input id="busca-presenca" type="search" placeholder="Família, pessoa, grupo ou mesa" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <div className="campo painel__filtro-select">
            <label htmlFor="ordem-presenca">Organizar por</label>
            <select id="ordem-presenca" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
              <option value="familia">Agrupado por família</option>
              <option value="grupo">Grupo (Convidado de)</option>
              <option value="alfabetica">Nome da família (A–Z)</option>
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

          <div className="painel__chip-grupo" role="group" aria-label="Filtrar por status">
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
          <p>{itens.length === 0 ? 'Nenhum convidado cadastrado ainda. Use Convidados para adicionar a primeira família.' : 'Nenhuma família encontrada com os filtros atuais.'}</p>
        </div>
      )}
      <ul className="convidados__lista">
        {visiveis.map((i) => {
          const r = resumir(i.pessoas)
          return (
            <li key={i.token} className="convidados__cartao">
              <div className="convidados__cartao-topo">
                <div>
                  <div className="convidados__etiquetas">
                    <span className="selo selo--codigo">{i.codigo}</span>
                    {i.convidadoDe && <span className="selo selo--grupo">{i.convidadoDe}</span>}
                    {i.mesa && <span className="selo selo--mesa">{i.mesa}</span>}
                  </div>
                  <h2>{i.nome}</h2>
                </div>
                <p className="convidados__resumo">
                  {r.confirmados} vão · {r.naoVao} não vão · {r.semResposta} sem resposta
                  {r.pendentes > 0 && ` · ${r.pendentes} aguardando aprovação`}
                </p>
              </div>
              <ul className="presenca__pessoas">
                {i.pessoas.map((p) => (
                  <li key={p.codigo} className="presenca__pessoa">
                    <span className="convidados__membro-info">
                      {p.foto && <img className="convidados__foto" src={p.foto} alt="" />}
                      <span>
                        <strong>{p.nome}</strong>
                        {p.tipo === 'crianca' && ` (criança, ${p.idade !== undefined ? formatarIdade(p.idade) : 'idade não informada'})`}
                        {p.nomeAnterior && <span className="convidados__resumo"> (antes: {p.nomeAnterior})</span>}
                        {p.situacao === 'pendente' && <em className="confirmacao__pendente"> · aguardando aprovação</em>}
                      </span>
                    </span>
                    {p.situacao !== 'pendente' && (
                      <span className="confirmacao__botoes confirmacao__grupo-rsvp">
                        {RESPOSTAS.map((o) => (
                          <button
                            key={o.valor}
                            type="button"
                            className={`confirmacao__resposta${o.valor === 'nao' ? ' confirmacao__resposta--nao' : ''}`}
                            aria-pressed={p.presenca === o.valor}
                            onClick={() => mudar(i.token, p.codigo, o.valor)}
                          >
                            {o.rotulo}
                          </button>
                        ))}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
    </main>
  )
}

export default function Presenca() {
  return (
    <Acesso exigir="noivo">
      <Painel />
    </Acesso>
  )
}
