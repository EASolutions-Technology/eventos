import { useEffect, useState, type FormEvent } from 'react'
import { criarEvento, evento, listarMeusEventos, salvarCabecalhoEvento, TIPOS_EVENTO, type EventoResumo, type TipoEvento } from '../../data/eventos'
import { definirEventoAtual, eventoAtual } from '../../data/escopo'
import { migrarCasamento, type ResumoMigracao } from '../../data/migracao'
import { EVENTO_PADRAO } from '../../domain/token'
import { usarEmailLogado } from './Acesso'

const pad = (n: number) => String(n).padStart(2, '0')
/** Data de um evento no formato do campo datetime-local ("AAAA-MM-DDTHH:MM"), no horário local. */
const paraInput = (v: unknown): string => {
  const d = v && typeof (v as { toDate?: unknown }).toDate === 'function' ? (v as { toDate: () => Date }).toDate() : null
  return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` : ''
}
const deInput = (s: string): Date | undefined => (s ? new Date(s) : undefined)
const rotuloTipo = (t?: TipoEvento) => TIPOS_EVENTO.find((x) => x.valor === t)?.rotulo ?? 'Evento'

/** Identificador do evento a partir do nome: sem acento, minúsculas e hífen. */
export const sugerirId = (titulo: string): string =>
  titulo.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)

export default function Eventos() {
  const email = usarEmailLogado()
  const atual = eventoAtual()
  const [lista, setLista] = useState<EventoResumo[] | null>(null)
  const [erro, setErro] = useState('')
  const [msg, setMsg] = useState('')

  // novo evento
  const [titulo, setTitulo] = useState('')
  const [id, setId] = useState('')
  const [idEditado, setIdEditado] = useState(false)
  const [tipo, setTipo] = useState<TipoEvento>('aniversario')
  const [inicio, setInicio] = useState('')
  const [fim, setFim] = useState('')
  const [descricao, setDescricao] = useState('')

  // evento atual
  const [cab, setCab] = useState<{ titulo: string; tipo: TipoEvento; inicio: string; fim: string; descricao: string } | null>(null)

  // casamento original
  const [casamentoMigrado, setCasamentoMigrado] = useState<boolean | null>(null)
  const [resumo, setResumo] = useState<ResumoMigracao | null>(null)
  const [migrando, setMigrando] = useState(false)

  const recarregar = () => listarMeusEventos(email).then(setLista).catch(() => setErro('Não foi possível carregar os eventos.'))

  useEffect(() => {
    recarregar()
    evento(EVENTO_PADRAO).then((e) => setCasamentoMigrado(e !== null)).catch(() => setCasamentoMigrado(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email])

  useEffect(() => {
    evento(atual).then((e) => {
      if (!e) return setCab(null)
      setCab({
        titulo: typeof e.titulo === 'string' ? e.titulo : atual,
        tipo: (e.tipo as TipoEvento) ?? 'outro',
        inicio: paraInput(e.inicio),
        fim: paraInput(e.fim),
        descricao: typeof e.descricao === 'string' ? e.descricao : '',
      })
    }).catch(() => setCab(null))
  }, [atual])

  async function criar(ev: FormEvent) {
    ev.preventDefault()
    setErro(''); setMsg('')
    try {
      await criarEvento(email, { id, titulo, tipo, inicio: deInput(inicio), fim: deInput(fim), descricao })
      definirEventoAtual(id)
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function salvarAtual(ev: FormEvent) {
    ev.preventDefault()
    if (!cab) return
    setErro(''); setMsg('')
    try {
      await salvarCabecalhoEvento(atual, { titulo: cab.titulo, tipo: cab.tipo, inicio: deInput(cab.inicio), fim: deInput(cab.fim), descricao: cab.descricao })
      setMsg('Evento salvo.')
      recarregar()
    } catch (e) {
      setErro((e as Error).message || 'Não foi possível salvar o evento.')
    }
  }

  async function migrar() {
    setErro(''); setMsg(''); setMigrando(true)
    try {
      setResumo(await migrarCasamento(email))
      setCasamentoMigrado(true)
      recarregar()
    } catch {
      setErro('Não foi possível copiar o casamento. Confira a conexão e tente de novo; nada do original foi apagado.')
    } finally {
      setMigrando(false)
    }
  }

  return (
    <main className="convidados eventos" aria-label="Eventos">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Multi-eventos</p>
          <h1>Eventos</h1>
        </div>
        {lista && <p className="convidados__resumo">{lista.length} {lista.length === 1 ? 'evento' : 'eventos'}</p>}
      </div>
      <p className="painel__descricao">Cada evento tem seus convidados, presentes, Pix e portaria. Escolha o evento que está gerenciando.</p>

      {msg && <p role="status" className="aviso aviso--sucesso">{msg}</p>}
      {erro && <p role="alert">{erro}</p>}

      {casamentoMigrado === false && (
        <section className="painel__form-cartao" aria-label="Casamento original">
          <p className="eyebrow">Migração</p>
          <h2>Casamento original</h2>
          <p className="importar__meta">Os dados do casamento estão no sistema antigo. Copie-os para o novo sistema: o original fica intacto até você conferir.</p>
          <div>
            <button type="button" onClick={migrar} disabled={migrando}>{migrando ? 'Copiando…' : 'Copiar o casamento para o novo sistema'}</button>
          </div>
        </section>
      )}
      {resumo && (
        <p role="status" className="aviso aviso--sucesso">
          Copiado: {resumo.familias} famílias, {resumo.pessoas} pessoas, {resumo.reservas} reservas, {resumo.presentes} presentes, {resumo.ingressos} ingressos.
        </p>
      )}

      <section className="eventos__bloco" aria-label="Meus eventos">
        <h2>Meus eventos</h2>
        {lista === null && !erro && <p role="status" className="estado-carregando">Carregando…</p>}
        {lista && lista.length === 0 && (
          <div className="painel__vazio">
            <p>Nenhum evento ainda. Crie o primeiro abaixo.</p>
          </div>
        )}
        <ul className="eventos__lista">
          {(lista ?? []).map((e) => (
            <li key={e.id} className={`eventos__cartao${e.id === atual ? ' eventos__cartao--atual' : ''}`}>
              <div className="convidados__etiquetas">
                <span className="selo selo--grupo">{rotuloTipo(e.tipo)}</span>
                <span className="selo selo--codigo">{e.id}</span>
                {e.id === atual && <span className="selo selo--confirmado">Em gerenciamento</span>}
              </div>
              <strong>{e.titulo}</strong>
              <div className="eventos__cartao-rodape">
                <p className="convidados__resumo">{e.papel === 'noivo' ? 'Administra' : 'Portaria'}{e.id === atual ? ' · em gerenciamento' : ''}</p>
                {e.id !== atual && (
                  <button type="button" className="botao--secundario" onClick={() => definirEventoAtual(e.id)}>
                    Gerenciar este evento
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="eventos__grade-forms">
        {cab && (
          <form onSubmit={salvarAtual} className="painel__form-cartao" aria-label="Dados do evento atual">
            <p className="eyebrow">Evento selecionado</p>
            <h2>Dados do evento atual</h2>
            <div className="painel__grade-2">
              <div className="campo">
                <label htmlFor="ev-titulo">Nome do evento</label>
                <input id="ev-titulo" value={cab.titulo} maxLength={120} onChange={(e) => setCab({ ...cab, titulo: e.target.value })} />
              </div>
              <div className="campo">
                <label htmlFor="ev-tipo">Tipo</label>
                <select id="ev-tipo" value={cab.tipo} onChange={(e) => setCab({ ...cab, tipo: e.target.value as TipoEvento })}>
                  {TIPOS_EVENTO.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
                </select>
              </div>
            </div>
            <div className="painel__grade-2">
              <div className="campo">
                <label htmlFor="ev-inicio">Início</label>
                <input id="ev-inicio" type="datetime-local" value={cab.inicio} onChange={(e) => setCab({ ...cab, inicio: e.target.value })} />
              </div>
              <div className="campo">
                <label htmlFor="ev-fim">Fim</label>
                <input id="ev-fim" type="datetime-local" value={cab.fim} onChange={(e) => setCab({ ...cab, fim: e.target.value })} />
              </div>
            </div>
            <div className="campo">
              <label htmlFor="ev-descricao">Descrição</label>
              <textarea id="ev-descricao" rows={3} value={cab.descricao} maxLength={500} onChange={(e) => setCab({ ...cab, descricao: e.target.value })} />
            </div>
            <div>
              <button type="submit">Salvar dados do evento</button>
            </div>
          </form>
        )}

        <form onSubmit={criar} className="painel__form-cartao" aria-label="Novo evento">
          <p className="eyebrow">Criar novo</p>
          <h2>Novo evento</h2>
          <div className="campo">
            <label htmlFor="novo-titulo">Nome do evento</label>
            <input id="novo-titulo" value={titulo} maxLength={120} placeholder="Ex.: Aniversário da Helena" onChange={(e) => {
              setTitulo(e.target.value)
              if (!idEditado) setId(sugerirId(e.target.value))
            }} />
          </div>
          <div className="painel__grade-2">
            <div className="campo">
              <label htmlFor="novo-id">Identificador (aparece no endereço da família)</label>
              <input id="novo-id" value={id} maxLength={40} onChange={(e) => { setId(e.target.value.toLowerCase()); setIdEditado(true) }} />
            </div>
            <div className="campo">
              <label htmlFor="novo-tipo">Tipo</label>
              <select id="novo-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoEvento)}>
                {TIPOS_EVENTO.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
              </select>
            </div>
          </div>
          <div className="painel__grade-2">
            <div className="campo">
              <label htmlFor="novo-inicio">Início</label>
              <input id="novo-inicio" type="datetime-local" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="novo-fim">Fim</label>
              <input id="novo-fim" type="datetime-local" value={fim} onChange={(e) => setFim(e.target.value)} />
            </div>
          </div>
          <div className="campo">
            <label htmlFor="novo-descricao">Descrição</label>
            <textarea id="novo-descricao" rows={3} value={descricao} maxLength={500} onChange={(e) => setDescricao(e.target.value)} />
          </div>
          <div>
            <button type="submit" disabled={!titulo.trim() || !id}>Criar evento</button>
          </div>
        </form>
      </div>
    </main>
  )
}
