import { useEffect, useState } from 'react'
import { listarMeusEventos, type EventoResumo } from '../data/eventos'
import { definirEventoAtual, usarEventoAtual } from '../data/escopo'

/** Troca o evento que o painel ou a portaria está gerenciando. Só lista os eventos em que a conta tem acesso. */
export default function EscolhaEvento({ email }: { email: string }) {
  const atual = usarEventoAtual()
  const [eventos, setEventos] = useState<EventoResumo[] | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let vivo = true
    listarMeusEventos(email)
      .then((lista) => vivo && setEventos(lista))
      .catch(() => vivo && setErro('Não foi possível carregar os eventos.'))
    return () => {
      vivo = false
    }
  }, [email])

  if (erro) return <p role="alert">{erro}</p>
  if (!eventos) return <p role="status" className="convidados__resumo">Carregando eventos…</p>
  if (eventos.length === 0) return <p className="convidados__resumo">Esta conta ainda não tem acesso a nenhum evento.</p>

  const escolhido = eventos.some((e) => e.id === atual)
  return (
    <div className="campo">
      <label htmlFor="escolha-evento">Evento</label>
      <select id="escolha-evento" value={escolhido ? atual : ''} onChange={(e) => definirEventoAtual(e.target.value)}>
        {!escolhido && <option value="">Escolha um evento</option>}
        {eventos.map((e) => (
          <option key={e.id} value={e.id}>{e.titulo}{e.papel === 'portaria' ? ' (portaria)' : ''}</option>
        ))}
      </select>
    </div>
  )
}
