import { useEffect, useMemo, useState } from 'react'
import { usarConfirmacao } from '../../componentes/ConfirmarAcao'
import { decidir, ouvirFamilias } from '../../data/familias'
import { formatarIdade } from '../../domain/idade'
import type { ItemLista } from '../../domain/lista'
import type { Pessoa } from '../../domain/tipos'
import Acesso from './Acesso'

type Linha = Pessoa & { token: string; familia: string }

const escolha = (p: Pessoa) => (p.presenca === 'confirmado' ? 'Vai' : p.presenca === 'nao' ? 'Não vai' : 'Sem resposta')
const tipo = (p: Pessoa) =>
  p.tipo === 'crianca' ? `Criança, ${p.idade !== undefined ? formatarIdade(p.idade) : 'idade não informada'}` : 'Adulto'

function Painel() {
  const [itens, setItens] = useState<ItemLista[] | null>(null)
  const [erro, setErro] = useState('')
  const { pedir, dialogo } = usarConfirmacao()

  useEffect(() => ouvirFamilias(setItens, () => setErro('Não foi possível carregar os pedidos.')), [])
  const pendentes: Linha[] = useMemo(
    () => (itens ?? []).flatMap((i) => i.pessoas.filter((p) => p.situacao === 'pendente').map((p) => ({ ...p, familia: i.nome }))),
    [itens],
  )
  const recusadas: Linha[] = useMemo(
    () => (itens ?? []).flatMap((i) => i.recusadas.map((p) => ({ ...p, familia: i.nome }))),
    [itens],
  )

  async function mudar(p: Linha, situacao: 'aprovada' | 'recusada') {
    if (situacao === 'recusada') {
      const ok = await pedir({
        titulo: `Recusar ${p.nome}?`,
        mensagem: 'O pedido será movido para a lista de recusadas e não entrará na contagem de presença. Você poderá aprová-lo depois se mudar de ideia.',
        confirmar: 'Recusar pedido',
        perigo: true,
      })
      if (!ok) return
    }
    setErro('')
    try {
      await decidir(p.token, p.codigo, situacao)
    } catch {
      setErro('Não foi possível salvar. Tente novamente.')
    }
  }

  const linha = (p: Linha, botoes: ReturnType<typeof Botao>[]) => (
    <li key={`${p.token}/${p.codigo}`} className="convidados__cartao">
      <strong>{p.nome}</strong>
      <p className="convidados__resumo">
        {p.familia} · {tipo(p)} · Escolheu: {escolha(p)}
      </p>
      <div className="convidados__acoes">{botoes}</div>
    </li>
  )
  const Botao = (rotulo: string, aoClicar: () => void, classe?: string) => (
    <button key={rotulo} type="button" className={classe} onClick={aoClicar}>{rotulo}</button>
  )

  return (
    <main className="convidados">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Pedidos de inclusão</p>
          <h1>Aprovações ({pendentes.length})</h1>
        </div>
      </div>
      <p className="painel__descricao">Quem foi pedido por um convidado só conta nos totais depois de aprovado.</p>
      {erro && <p role="alert">{erro}</p>}
      {itens === null && !erro && <p role="status" className="estado-carregando">Carregando…</p>}
      {itens && pendentes.length === 0 && (
        <div className="painel__vazio">
          <p>Nenhum pedido aguardando aprovação.</p>
        </div>
      )}
      <ul className="convidados__lista convidados__lista--grade">
        {pendentes.map((p) => linha(p, [
          Botao('Aprovar', () => mudar(p, 'aprovada')),
          Botao('Recusar', () => mudar(p, 'recusada'), 'botao--perigo'),
        ]))}
      </ul>
      {recusadas.length > 0 && (
        <>
          <h2>Recusadas</h2>
          <ul className="convidados__lista convidados__lista--grade">
            {recusadas.map((p) => linha(p, [Botao('Aprovar', () => mudar(p, 'aprovada'), 'botao--secundario')]))}
          </ul>
        </>
      )}
      {dialogo}
    </main>
  )
}

export default function Aprovacoes() {
  return (
    <Acesso exigir="noivo">
      <Painel />
    </Acesso>
  )
}
