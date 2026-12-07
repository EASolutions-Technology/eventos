import { useEffect, useState } from 'react'
import { lerEvento, salvarEvento } from '../../data/config'
import { eventoAtual } from '../../data/escopo'
import { evento } from '../../data/eventos'
import { validarEvento } from '../../domain/evento'
import { lerFoto } from './lerFoto'
import Acesso from './Acesso'

// "2028-10-20T18:00" no horário de Brasília (sem horário de verão desde 2019).
const paraInput = (d: Date | null) =>
  d ? new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 16) : ''
const deInput = (v: string) => (v ? new Date(`${v}:00-03:00`) : null)

/** Início do evento em ISO, para checar o prazo (aceita Timestamp do Firestore ou Date). */
function inicioEmIso(v: unknown): string {
  const d = v && typeof (v as { toDate?: unknown }).toDate === 'function'
    ? (v as { toDate: () => Date }).toDate()
    : v instanceof Date ? v : null
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : ''
}

function Formulario() {
  const [mensagem, setMensagem] = useState('')
  const [fotoDataUrl, setFoto] = useState<string | null>(null)
  const [limite, setLimite] = useState('')
  const [igrejaData, setIgrejaData] = useState('2028-10-28T11:00:00-03:00')
  const [igrejaNome, setIgrejaNome] = useState('')
  const [igrejaEndereco, setIgrejaEndereco] = useState('')
  const [festaLocal, setFestaLocal] = useState('')
  const [festaEndereco, setFestaEndereco] = useState('')
  const [horaCivil, setHoraCivil] = useState('')
  const [tipo, setTipo] = useState('')
  const [inicio, setInicio] = useState('')
  const [msg, setMsg] = useState('')
  const [carregado, setCarregado] = useState(false)

  useEffect(() => {
    lerEvento().then((e) => {
      setMensagem(e.mensagem ?? '')
      setFoto(e.fotoDataUrl ?? null)
      setLimite(paraInput(e.dataLimite ?? null))
      if (e.igrejaData) setIgrejaData(e.igrejaData)
      setIgrejaNome(e.igrejaNome ?? ''); setIgrejaEndereco(e.igrejaEndereco ?? '')
      setFestaLocal(e.festaLocal ?? ''); setFestaEndereco(e.festaEndereco ?? ''); setHoraCivil(e.horaCivil ?? '')
      setCarregado(true)
    }).catch(() => setMsg('Não foi possível carregar os dados do evento.'))
  }, [])

  useEffect(() => {
    evento(eventoAtual())
      .then((d) => {
        setTipo(typeof d?.tipo === 'string' ? d.tipo : '')
        setInicio(inicioEmIso(d?.inicio))
      })
      .catch(() => {})
  }, [])

  // Locais da cerimônia (igreja e civil) só existem no casamento; o convite do casamento os mostra.
  const mostrarCasamento = tipo === '' || tipo === 'casamento'

  // O prazo é checado contra o início do evento (no casamento, a data da igreja).
  const dados = { mensagem, dataLimite: deInput(limite), igrejaData: mostrarCasamento ? igrejaData : inicio }
  const { erros, avisos } = validarEvento(dados)
  if (dados.dataLimite && Number.isNaN(dados.dataLimite.getTime())) erros.push('Data limite inválida.')
  if (mostrarCasamento && horaCivil.trim() && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horaCivil.trim())) erros.push('Horário do civil inválido. Use HH:MM, por exemplo 09:30.')

  async function escolherFoto(f: File | undefined) {
    if (!f) return
    try {
      setFoto(await lerFoto(f))
      setMsg('')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Não foi possível usar essa foto.')
    }
  }

  async function salvar() {
    if (!carregado || erros.length) return
    try {
      await salvarEvento({ mensagem, fotoDataUrl, dataLimite: dados.dataLimite, igrejaNome, igrejaEndereco, festaLocal, festaEndereco, horaCivil })
      setMsg('Salvo.')
    } catch {
      setMsg('Não foi possível salvar. Tente de novo.')
    }
  }

  return (
    <main className="evento">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Personalização</p>
          <h1>Dados do evento</h1>
        </div>
      </div>
      <p className="painel__descricao">
        Aqui ficam a mensagem, a foto, o prazo e o local. A chave Pix fica em <a href="#/painel/presentes">Presentes</a>. O nome, o tipo e as datas do evento ficam em <a href="#/painel/eventos">Eventos</a>.
        {mostrarCasamento && ' No casamento, as datas e o roteiro só mudam pela aba Portal da planilha; se ela tiver o nome ou endereço dos locais, a planilha manda neles a cada importação.'}
      </p>

      <div className="evento__secoes">
        <div className="evento__coluna">
          <section className="painel__form-cartao">
            <h2>Apresentação do convite</h2>
            <div className="campo">
              <label htmlFor="ev-mensagem">Mensagem para os convidados</label>
              <textarea id="ev-mensagem" rows={4} value={mensagem} onChange={(e) => setMensagem(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="ev-foto">Foto do casal</label>
              <input id="ev-foto" type="file" accept="image/*" onChange={(e) => escolherFoto(e.target.files?.[0])} />
            </div>
            {fotoDataUrl && (
              <div className="evento__foto-previa">
                <img src={fotoDataUrl} alt="Prévia da foto" className="evento__foto" />
                <button type="button" className="botao--perigo" onClick={() => setFoto(null)}>Remover foto</button>
              </div>
            )}
          </section>

          <section className="painel__form-cartao">
            <h2>Prazo de confirmação</h2>
            <div className="campo">
              <label htmlFor="ev-limite">Data limite para responder</label>
              <input id="ev-limite" type="datetime-local" value={limite} onChange={(e) => setLimite(e.target.value)} />
            </div>
          </section>
        </div>

        <section className="painel__form-cartao">
          <h2>{mostrarCasamento ? 'Locais e horários' : 'Local do evento'}</h2>
          {mostrarCasamento && (
            <>
              <div className="campo">
                <label htmlFor="ev-hora-civil">Horário do civil</label>
                <input id="ev-hora-civil" value={horaCivil} placeholder="HH:MM, ex.: 09:30" inputMode="numeric" onChange={(e) => setHoraCivil(e.target.value)} />
              </div>
              <div className="painel__grade-2">
                <div className="campo">
                  <label htmlFor="ev-igreja">Nome da igreja</label>
                  <input id="ev-igreja" value={igrejaNome} maxLength={120} onChange={(e) => setIgrejaNome(e.target.value)} />
                </div>
                <div className="campo">
                  <label htmlFor="ev-igreja-end">Endereço da igreja</label>
                  <input id="ev-igreja-end" value={igrejaEndereco} maxLength={200} onChange={(e) => setIgrejaEndereco(e.target.value)} />
                </div>
              </div>
            </>
          )}
          <div className="painel__grade-2">
            <div className="campo">
              <label htmlFor="ev-festa">Nome do local da festa</label>
              <input id="ev-festa" value={festaLocal} maxLength={120} onChange={(e) => setFestaLocal(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="ev-festa-end">Endereço da festa</label>
              <input id="ev-festa-end" value={festaEndereco} maxLength={200} onChange={(e) => setFestaEndereco(e.target.value)} />
            </div>
          </div>
        </section>

        {erros.map((e) => <p key={e} role="alert">{e}</p>)}
        {avisos.map((a) => <p key={a} role="note" className="evento__aviso">{a}</p>)}
        <div className="evento__acoes">
          <button type="button" onClick={salvar} disabled={!carregado || erros.length > 0}>Salvar</button>
          {msg && <p role="status" className={msg === 'Salvo.' ? 'aviso aviso--sucesso' : 'convidados__resumo'}>{msg}</p>}
        </div>
      </div>
    </main>
  )
}

export default function Evento() {
  return (
    <Acesso exigir="noivo">
      <Formulario />
    </Acesso>
  )
}
