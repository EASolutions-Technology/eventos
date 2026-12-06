import { useEffect, useMemo, useState } from 'react'
import { alterarPresenca, ouvirFamilias } from '../../data/familias'
import { formatarIdade } from '../../domain/idade'
import { filtrarLista, type ItemLista } from '../../domain/lista'
import { resumir } from '../../domain/resumo'
import type { Presenca as RespostaPresenca } from '../../domain/tipos'
import Acesso from './Acesso'

const RESPOSTAS: { rotulo: string; valor: RespostaPresenca }[] = [
  { rotulo: 'Vai', valor: 'confirmado' },
  { rotulo: 'Não vai', valor: 'nao' },
  { rotulo: 'Sem resposta', valor: 'aguardando' },
]

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

async function baixarPlanilha(itens: ItemLista[]) {
  const { exportar, baixar } = await import('../../planilha/exportar')
  const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  baixar(await exportar(itens), `convidados-${dia}.xlsx`)
}

function Painel() {
  const [itens, setItens] = useState<ItemLista[] | null>(null)
  const [busca, setBusca] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => ouvirFamilias(setItens, () => setErro('Não foi possível carregar os convidados.')), [])
  const visiveis = useMemo(() => filtrarLista(itens ?? [], busca), [itens, busca])
  const geral = useMemo(() => resumir((itens ?? []).flatMap((i) => i.pessoas)), [itens])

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
          <p className="eyebrow">Acompanhamento</p>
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

      <div className="painel__busca">
        <label htmlFor="busca-presenca">Buscar</label>
        <input id="busca-presenca" type="search" placeholder="Nome da família ou convidado" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {erro && <p role="alert">{erro}</p>}
      {itens === null && !erro && <p role="status" className="estado-carregando">Carregando…</p>}
      <ul className="convidados__lista">
        {visiveis.map((i) => {
          const r = resumir(i.pessoas)
          return (
            <li key={i.token} className="convidados__cartao">
              <div className="convidados__cartao-topo">
                <h2>{i.nome}</h2>
                <p className="convidados__resumo">
                  {r.confirmados} vão · {r.naoVao} não vão · {r.semResposta} sem resposta
                  {r.pendentes > 0 && ` · ${r.pendentes} aguardando aprovação`}
                </p>
              </div>
              <ul className="presenca__pessoas">
                {i.pessoas.map((p) => (
                  <li key={p.codigo} className="presenca__pessoa">
                    <span>
                      <strong>{p.nome}</strong>
                      {p.tipo === 'crianca' && ` (criança, ${p.idade !== undefined ? formatarIdade(p.idade) : 'idade não informada'})`}
                      {p.nomeAnterior && <span className="convidados__resumo"> (antes: {p.nomeAnterior})</span>}
                      {p.situacao === 'pendente' && <em className="confirmacao__pendente"> · aguardando aprovação</em>}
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
