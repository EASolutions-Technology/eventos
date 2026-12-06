import { useMemo, useRef, useState } from 'react'
import { baixarCopia } from '../../data/copia'
import { aplicarImportacao, carregarEstado } from '../../data/importar'
import { formatarIdade } from '../../domain/idade'
import type { EstadoAtual, FamiliaPrevia, PlanoImportacao } from '../../domain/importacao'
import { atribuirCodigos, igual, planejarImportacao, planejarSubstituicao } from '../../domain/importacao'
import { novoTokenDoEvento } from '../../domain/token'
import { eventoAtual } from '../../data/escopo'
import { lerPlanilha } from '../../planilha/ler'
import Filtros from './Filtros'

type Etapa = 'inicio' | 'lendo' | 'previa' | 'gravando' | 'pronto' | 'falhou'
type Filtro = 'todas' | 'nova' | 'alterada' | 'igual'
type Modo = 'atualizar' | 'substituir'

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export default function Importar() {
  const [etapa, setEtapa] = useState<Etapa>('inicio')
  const [plano, setPlano] = useState<PlanoImportacao | null>(null)
  const [mensagem, setMensagem] = useState('')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const lido = useRef<Awaited<ReturnType<typeof lerPlanilha>> | null>(null)
  const estadoInicial = useRef<EstadoAtual | null>(null)
  const [modo, setModo] = useState<Modo>('atualizar')
  const [palavra, setPalavra] = useState('')
  const entendo = palavra === 'SUBSTITUIR'
  // Em "substituir" os links novos sorteados são guardados, para a prévia e a gravação usarem os mesmos.
  const sorteados = useRef<string[]>([])
  const gerarLinks = () => {
    let usados = 0
    return () => {
      if (usados >= sorteados.current.length) sorteados.current.push(novoTokenDoEvento(eventoAtual()))
      return sorteados.current[usados++]
    }
  }
  // A planilha não precisa de preparação: quem não tem código recebe um aqui (quem já está no portal
  // é reconhecido por nome e grupo e mantém o código). Em "substituir" a numeração recomeça do zero.
  const montarPlano = (l: NonNullable<typeof lido.current>, estado: EstadoAtual, m: Modo) => {
    const referencia: EstadoAtual = m === 'substituir' ? { familias: [], privado: {}, ingressos: {}, config: estado.config } : estado
    const { linhas, novos, reaproveitados, avisos: avisosCodigos } = atribuirCodigos(l.linhas, referencia)
    const plano = m === 'substituir' ? planejarSubstituicao(linhas, estado, l.evento, gerarLinks()) : planejarImportacao(linhas, estado, l.evento, () => novoTokenDoEvento(eventoAtual()))
    if (novos + reaproveitados > 0) {
      plano.avisos.unshift(`Códigos atribuídos automaticamente: ${reaproveitados} reconhecidas, ${novos} novas.`)
    }
    plano.avisos.push(...avisosCodigos)
    return plano
  }

  const planejar = async (l: NonNullable<typeof lido.current>, m: Modo = modo) => {
    const estado = await carregarEstado(m === 'substituir' ? { completo: true } : undefined)
    estadoInicial.current = estado
    const p = montarPlano(l, estado, m)
    return { ...p, avisos: [...l.avisos, ...p.avisos] }
  }

  async function trocarModo(novo: Modo) {
    setModo(novo)
    setPalavra('')
    if (!lido.current) return
    setEtapa('lendo')
    setMensagem('')
    try {
      sorteados.current = []
      setPlano(await planejar(lido.current, novo))
      setEtapa('previa')
    } catch {
      setMensagem('Não foi possível recalcular a prévia. Escolha o arquivo de novo.')
      setEtapa('falhou')
    }
  }

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return
    setEtapa('lendo')
    setMensagem('')
    setBusca('')
    setFiltro('todas')
    try {
      lido.current = await lerPlanilha(await arquivo.arrayBuffer())
      sorteados.current = []
      setPalavra('')
      setPlano(await planejar(lido.current))
      setEtapa('previa')
    } catch (e) {
      setMensagem(e instanceof Error ? e.message : 'Não foi possível ler o arquivo.')
      setEtapa('falhou')
    }
  }

  async function confirmar() {
    if (!plano || plano.erros.length) return
    setEtapa('gravando')
    try {
      // Reler o portal: alguém pode ter respondido entre a prévia e a confirmação.
      const estadoAgora = await carregarEstado(modo === 'substituir' ? { completo: true } : undefined)
      if (estadoInicial.current && !igual(estadoAgora, estadoInicial.current)) {
        estadoInicial.current = estadoAgora
        const p = montarPlano(lido.current!, estadoAgora, modo)
        setPlano({ ...p, avisos: [...lido.current!.avisos, ...p.avisos] })
        setPalavra('') // as perdas mudaram: confirmar de novo
        setMensagem('O portal mudou enquanto você olhava a prévia. Confira de novo e confirme.')
        setEtapa('previa')
        return
      }
      if (modo === 'substituir') {
        try {
          await baixarCopia(estadoAgora) // antes de apagar: se falhar, nada é apagado
        } catch {
          setMensagem('Não foi possível baixar a cópia de segurança, então nada foi apagado. Tente de novo.')
          setEtapa('previa')
          return
        }
      }
      await aplicarImportacao(plano)
      setEtapa('pronto')
    } catch {
      setMensagem('A gravação parou no meio. Importe o mesmo arquivo de novo para concluir.')
      setEtapa('falhou')
    }
  }

  const criancasSemIdade = useMemo(
    () =>
      (plano?.familias ?? []).flatMap((f) =>
        f.pessoas
          .filter((p) => p.tipo === 'crianca' && p.idade === undefined)
          .map((p) => ({ codigo: p.codigo, nome: p.nome, familia: f.nome })),
      ),
    [plano],
  )

  const contagens = useMemo(() => {
    const fs = plano?.familias ?? []
    return {
      todas: fs.length,
      nova: fs.filter((f) => f.situacao === 'nova').length,
      alterada: fs.filter((f) => f.situacao === 'alterada').length,
      igual: fs.filter((f) => f.situacao === 'igual').length,
    }
  }, [plano])

  const visiveis = useMemo<FamiliaPrevia[]>(() => {
    const fs = plano?.familias ?? []
    const termo = semAcento(busca.trim())
    return fs.filter((f) => {
      if (filtro !== 'todas' && f.situacao !== filtro) return false
      if (!termo) return true
      return (
        semAcento(f.nome).includes(termo) ||
        f.pessoas.some((p) => semAcento(p.nome).includes(termo))
      )
    })
  }, [plano, busca, filtro])

  const resumo = plano?.resumo
  const substituindo = modo === 'substituir'
  const perdas = plano?.substituicao?.perdas
  const podeConfirmar = !!plano && plano.erros.length === 0 && plano.operacoes.length > 0 && etapa !== 'gravando' && (!substituindo || entendo)

  return (
    <main className="importar">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Sincronização com Excel</p>
          <h1>Importar planilha</h1>
        </div>
      </div>
      <p className="painel__descricao">Escolha o arquivo do Excel com o Excel fechado. Nada é gravado antes de você confirmar.</p>

      <fieldset className="importar__modo">
        <legend>Como importar</legend>
        <label className="importar__opcao">
          <input type="radio" name="modo-importacao" checked={modo === 'atualizar'} disabled={etapa === 'gravando'} onChange={() => trocarModo('atualizar')} />
          <span><strong>Atualizar</strong> (mantém as respostas): soma e corrige o que já existe, pelos códigos da planilha.</span>
        </label>
        <label className="importar__opcao">
          <input type="radio" name="modo-importacao" checked={modo === 'substituir'} disabled={etapa === 'gravando'} onChange={() => trocarModo('substituir')} />
          <span><strong>Substituir tudo</strong> (apaga a importação anterior): apaga famílias, pessoas, respostas, reservas e links antigos e grava só a planilha nova.</span>
        </label>
      </fieldset>

      <div className="importar__upload">
        <label htmlFor="arquivo-planilha">Arquivo da planilha</label>
        <input id="arquivo-planilha" type="file" accept=".xlsx" onChange={(e) => {
          const arquivo = e.target.files?.[0]
          e.target.value = '' // permite escolher o mesmo arquivo de novo depois de uma falha
          escolher(arquivo)
        }} />
      </div>

      {etapa === 'lendo' && <p role="status" className="estado-carregando">Lendo a planilha…</p>}
      {mensagem && <p role="alert">{mensagem}</p>}

      {plano && (etapa === 'previa' || etapa === 'gravando') && (
        <>
          {plano.erros.length > 0 && (
            <section aria-label="Erros" className="importar__bloco importar__bloco--erro">
              <h2>Erros: corrija a planilha e escolha o arquivo de novo ({plano.erros.length})</h2>
              <ul>{plano.erros.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </section>
          )}

          {substituindo && perdas && plano.erros.length === 0 && (
            <section aria-label="Será apagado" className="importar__bloco importar__bloco--erro">
              <h2>Será apagado e não dá para desfazer</h2>
              <ul>
                <li>{plural(perdas.familias, 'família', 'famílias')} e {plural(perdas.pessoas, 'pessoa', 'pessoas')} da importação anterior (os links antigos deixam de valer)</li>
                <li>{plural(perdas.respostas, 'resposta de presença', 'respostas de presença')} e {plural(perdas.pedidosDoPortal, 'pedido de inclusão', 'pedidos de inclusão')} dos convidados</li>
                <li>{plural(perdas.reservas, 'reserva de presente', 'reservas de presentes')}, {perdas.reservasPagas} {perdas.reservasPagas === 1 ? 'já paga' : 'já pagas'} ({plural(perdas.vagas, 'vaga', 'vagas')} voltam a ficar livres)</li>
                <li>{plural(perdas.entradas, 'entrada registrada', 'entradas registradas')} na portaria</li>
              </ul>
              <p>Não são apagados: o evento (mensagem, foto, Pix, prazo), a lista de presentes e os acessos dos noivos.</p>
              <p>Antes de apagar, o navegador baixa uma cópia de segurança (arquivo .json com telefones e respostas: guarde em lugar seguro).</p>
              <div className="campo">
                <label htmlFor="palavra-substituir">Digite SUBSTITUIR para confirmar (apaga os dados acima e gera links novos para todas as famílias)</label>
                <input id="palavra-substituir" value={palavra} autoComplete="off" onChange={(e) => setPalavra(e.target.value)} />
              </div>
            </section>
          )}

          {resumo && plano.erros.length === 0 && (
            <section aria-label="Totais da importação" className="presenca__totais">
              <p className="metrica metrica--destaque">
                <span className="metrica__rotulo">Total</span>
                <span className="metrica__valor">{resumo.pessoas}</span>
                <span className="metrica__detalhe">{plural(resumo.pessoas, 'pessoa', 'pessoas')} em {plural(resumo.familias, 'família', 'famílias')}</span>
              </p>
              <p className="metrica">
                <span className="metrica__rotulo">Composição</span>
                <span className="metrica__valor">{resumo.adultos}</span>
                <span className="metrica__detalhe">{plural(resumo.adultos, 'adulto', 'adultos')} · {plural(resumo.criancas, 'criança', 'crianças')}</span>
              </p>
              <p className="metrica">
                <span className="metrica__rotulo">Telefones</span>
                <span className="metrica__valor">{resumo.comTelefone}</span>
                <span className="metrica__detalhe">{resumo.comTelefone} com telefone · {resumo.semTelefone} sem</span>
              </p>
              {resumo.criancasSemIdade > 0 && (
                <p className="convidados__aviso">
                  {plural(resumo.criancasSemIdade, 'criança sem idade', 'crianças sem idade')} na planilha
                </p>
              )}
            </section>
          )}

          {plano.avisos.length > 0 && (
            <section aria-label="Atenção" className="importar__bloco importar__bloco--aviso">
              <h2>Atenção ({plano.avisos.length})</h2>
              <ul>{plano.avisos.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </section>
          )}

          {criancasSemIdade.length > 0 && (
            <section aria-label="Crianças sem idade" className="importar__bloco">
              <h2>Crianças sem idade ({criancasSemIdade.length})</h2>
              <ul>
                {criancasSemIdade.map((c) => (
                  <li key={c.codigo}><strong>{c.nome}</strong> · {c.familia}</li>
                ))}
              </ul>
            </section>
          )}

          {plano.removidasDetalhe.length > 0 && (
            <section aria-label="Serão marcados como removidos" className="importar__bloco importar__bloco--erro">
              <h2>Serão marcados como removidos ({plano.removidasDetalhe.length})</h2>
              <ul>
                {plano.removidasDetalhe.map((r) => (
                  <li key={r.codigo}><strong>{r.nome}</strong>{r.familia ? ` · ${r.familia}` : ''}</li>
                ))}
              </ul>
            </section>
          )}

          {plano.eventoAlterado && (
            <section aria-label="Evento" className="importar__bloco">
              <h2>Evento</h2>
              <p className="convidados__resumo">Os dados do evento (datas, locais e roteiro) serão atualizados conforme a planilha.</p>
            </section>
          )}

          {plano.familias.length > 0 && (
            <section className="importar__previa" aria-label="Famílias na planilha">
              <Filtros rotulo="Filtros da prévia" ativos={[busca.trim() !== '', filtro !== 'todas'].filter(Boolean).length}>
                <div className="importar__controles">
                  <div className="painel__busca">
                    <label htmlFor="busca-previa">Buscar na prévia</label>
                    <input id="busca-previa" type="search" placeholder="Nome da família ou convidado" value={busca} onChange={(e) => setBusca(e.target.value)} />
                  </div>
                  <div className="confirmacao__grupo-rsvp" role="group" aria-label="Filtrar famílias">
                    {([
                      ['todas', `Todas (${contagens.todas})`],
                      ['nova', `Novas (${contagens.nova})`],
                      ['alterada', `Alteradas (${contagens.alterada})`],
                      ['igual', `Iguais (${contagens.igual})`],
                    ] as const).map(([valor, rotulo]) => (
                      <button
                        key={valor}
                        type="button"
                        className="confirmacao__resposta"
                        aria-pressed={filtro === valor}
                        onClick={() => setFiltro(valor)}
                      >
                        {rotulo}
                      </button>
                    ))}
                  </div>
                </div>
              </Filtros>

              <div className="importar__familias">
                {visiveis.map((f) => (
                  <details key={f.codigo} className="importar__familia" open>
                    <summary className="importar__familia-resumo">
                      <span>
                        <strong>{f.nome}</strong>
                        <span className="convidados__resumo">
                          {' '}· {plural(f.pessoas.length, 'pessoa', 'pessoas')}
                          {f.mesa ? ` · ${f.mesa}` : ''}
                          {f.convidadoDe ? ` · ${f.convidadoDe}` : ''}
                          {f.temTelefone ? ' · com telefone' : ' · sem telefone'}
                        </span>
                      </span>
                      <span className="importar__situacao">{f.situacao === 'nova' ? 'Nova' : f.situacao === 'alterada' ? 'Alterada' : 'Igual'}</span>
                    </summary>
                    <ul className="importar__pessoas">
                      {f.pessoas.map((p) => (
                        <li key={p.codigo}>
                          <span>
                            <strong>{p.nome}</strong>
                            {p.tipo === 'crianca' && (
                              <span className="convidados__resumo">
                                {' '}(criança, {p.idade !== undefined ? formatarIdade(p.idade) : 'idade não informada'})
                              </span>
                            )}
                          </span>
                          <span className="convidados__resumo">{p.mudanca === 'nova' ? 'nova' : p.mudanca === 'alterada' ? 'alterada' : 'igual'}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </section>
          )}

          {plano.operacoes.length === 0 && plano.erros.length === 0 && (
            <p className="convidados__resumo">Nada mudou desde a última importação.</p>
          )}

          <div className="importar__acoes">
            <button
              type="button"
              aria-describedby="importar-resumo-gravacao"
              disabled={!podeConfirmar}
              onClick={confirmar}
            >
              Confirmar importação
            </button>
            {resumo && (
              <p id="importar-resumo-gravacao" className="convidados__resumo">
                Serão gravadas {plural(resumo.pessoas, 'pessoa', 'pessoas')} e {plural(resumo.familias, 'família', 'famílias')}.
              </p>
            )}
          </div>
        </>
      )}
      {etapa === 'pronto' && <p role="status" className="aviso aviso--sucesso">Importação concluída.</p>}
    </main>
  )
}
