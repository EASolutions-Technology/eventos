import { useEffect, useState } from 'react'
import { usarConfirmacao } from '../../componentes/ConfirmarAcao'
import { copiarListaDe } from '../../data/copia'
import { usarEventoAtual } from '../../data/escopo'
import { listarMeusEventos, type EventoResumo } from '../../data/eventos'
import { usarEmailLogado } from './Acesso'

interface Aviso {
  tipo: 'ok' | 'erro'
  texto: string
}

/** Copia a lista de convidados de outro evento que você administra para este. */
export default function CopiarLista() {
  const email = usarEmailLogado()
  const destino = usarEventoAtual()
  const [opcoes, setOpcoes] = useState<EventoResumo[]>([])
  const [origem, setOrigem] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const { pedir, dialogo } = usarConfirmacao()

  useEffect(() => {
    listarMeusEventos(email)
      .then((l) => setOpcoes(l.filter((e) => e.papel === 'noivo' && e.id !== destino)))
      .catch(() => setOpcoes([]))
    setOrigem('')
  }, [email, destino])

  if (opcoes.length === 0) return null

  const escolhido = opcoes.find((o) => o.id === origem)

  async function copiar() {
    if (!escolhido) return
    const ok = await pedir({
      titulo: `Copiar lista de "${escolhido.titulo}"?`,
      mensagem:
        'As famílias entram neste evento com os mesmos nomes, telefones e pessoas, sem respostas de presença.\n\n' +
        'Famílias que já têm o mesmo nome aqui são puladas automaticamente.',
      confirmar: 'Copiar famílias',
    })
    if (!ok) return
    setOcupado(true)
    setAviso(null)
    try {
      const r = await copiarListaDe(escolhido.id)
      const puladas = r.puladas.length
      setAviso({
        tipo: 'ok',
        texto:
          `${r.copiadas} ${r.copiadas === 1 ? 'família copiada' : 'famílias copiadas'} (${r.pessoas} pessoas).` +
          (puladas ? ` ${puladas} já existiam aqui e foram puladas.` : ''),
      })
    } catch {
      setAviso({
        tipo: 'erro',
        texto: 'Não foi possível copiar. Confira a conexão e tente de novo: as famílias que já entraram não são repetidas.',
      })
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="copiar-lista">
      <label htmlFor="copiar-origem">Copiar convidados de outro evento</label>
      <div className="copiar-lista__linha">
        <select id="copiar-origem" value={origem} disabled={ocupado} onChange={(e) => setOrigem(e.target.value)}>
          <option value="">Escolha o evento</option>
          {opcoes.map((o) => (
            <option key={o.id} value={o.id}>{o.titulo}</option>
          ))}
        </select>
        <button type="button" className="botao--secundario" disabled={!escolhido || ocupado} onClick={copiar}>
          {ocupado ? 'Copiando…' : 'Copiar lista'}
        </button>
      </div>
      {aviso && (
        <p role={aviso.tipo === 'erro' ? 'alert' : 'status'} className="convidados__resumo">
          {aviso.texto}
        </p>
      )}
      {dialogo}
    </div>
  )
}
