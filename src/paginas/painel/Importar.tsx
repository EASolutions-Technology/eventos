import { useRef, useState } from 'react'
import { aplicarImportacao, carregarEstado } from '../../data/importar'
import type { PlanoImportacao } from '../../domain/importacao'
import { planejarImportacao } from '../../domain/importacao'
import { lerPlanilha } from '../../planilha/ler'

type Etapa = 'inicio' | 'lendo' | 'previa' | 'gravando' | 'pronto' | 'falhou'

const Lista = ({ titulo, itens }: { titulo: string; itens: string[] }) =>
  itens.length === 0 ? null : (
    <section className="importar__bloco">
      <h2>{titulo} ({itens.length})</h2>
      <ul>{itens.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </section>
  )

export default function Importar() {
  const [etapa, setEtapa] = useState<Etapa>('inicio')
  const [plano, setPlano] = useState<PlanoImportacao | null>(null)
  const [mensagem, setMensagem] = useState('')
  const lido = useRef<Awaited<ReturnType<typeof lerPlanilha>> | null>(null)

  const planejar = async (l: NonNullable<typeof lido.current>) => {
    const p = planejarImportacao(l.linhas, await carregarEstado(), l.evento)
    return { ...p, avisos: [...l.avisos, ...p.avisos] }
  }

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return
    setEtapa('lendo')
    setMensagem('')
    try {
      lido.current = await lerPlanilha(await arquivo.arrayBuffer())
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
      const novo = await planejar(lido.current!)
      if (JSON.stringify(novo.operacoes) !== JSON.stringify(plano.operacoes)) {
        setPlano(novo)
        setMensagem('O portal mudou enquanto você olhava a prévia. Confira de novo e confirme.')
        setEtapa('previa')
        return
      }
      await aplicarImportacao(plano)
      setEtapa('pronto')
    } catch {
      setMensagem('A gravação parou no meio. Importe o mesmo arquivo de novo para concluir.')
      setEtapa('falhou')
    }
  }

  return (
    <main className="importar">
      <h1>Importar planilha</h1>
      <p>Escolha o arquivo do Excel com o Excel fechado. Nada é gravado antes de você confirmar.</p>
      <label htmlFor="arquivo-planilha">Arquivo da planilha</label>
      <input id="arquivo-planilha" type="file" accept=".xlsx" onChange={(e) => {
        const arquivo = e.target.files?.[0]
        e.target.value = '' // permite escolher o mesmo arquivo de novo depois de uma falha
        escolher(arquivo)
      }} />

      {etapa === 'lendo' && <p role="status">Lendo a planilha…</p>}
      {mensagem && <p role="alert">{mensagem}</p>}

      {plano && (etapa === 'previa' || etapa === 'gravando') && (
        <>
          <Lista titulo="Erros: corrija a planilha e escolha o arquivo de novo" itens={plano.erros} />
          <Lista titulo="Avisos" itens={plano.avisos} />
          <Lista titulo="Pessoas novas" itens={plano.novas} />
          <Lista titulo="Pessoas alteradas" itens={plano.alteradas.map((a) => `${a.codigo}: ${a.campos.join(', ')}`)} />
          <Lista titulo="Pessoas removidas" itens={plano.removidas} />
          <Lista titulo="Famílias novas" itens={plano.familiasNovas} />
          <Lista titulo="Famílias com nome alterado" itens={plano.familiasAlteradas} />
          <Lista titulo="Telefone, mesa ou convidado de alterados" itens={plano.privadoAlterado} />
          {plano.eventoAlterado && <p>Os dados do evento serão atualizados.</p>}
          {plano.operacoes.length === 0 && plano.erros.length === 0 && <p>Nada mudou desde a última importação.</p>}
          <button type="button" disabled={plano.erros.length > 0 || plano.operacoes.length === 0 || etapa === 'gravando'} onClick={confirmar}>
            Confirmar importação
          </button>
        </>
      )}
      {etapa === 'pronto' && <p role="status">Importação concluída.</p>}
    </main>
  )
}
