import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { usarConfirmacao } from '../../componentes/ConfirmarAcao'
import { apagarFamilia, carregarFamilia, FamiliaJaEntrou, salvarEdicaoFamilia, salvarNovaFamilia, type FamiliaParaEditar } from '../../data/cadastro'
import { validarFamilia, type FamiliaEditavel } from '../../domain/cadastro'
import { formatarIdade, IDADE_MAX } from '../../domain/idade'
import type { Tipo } from '../../domain/tipos'
import Acesso from './Acesso'
import { lerFoto } from './lerFoto'

/** Uma linha do formulário: pessoa existente (tem código) ou nova (ainda sem código). */
interface Linha {
  chave: string
  codigo?: string
  nome: string
  tipo: Tipo
  /** Texto do campo: '' = não informada; senão '0' a '17'. */
  idade: string
  foto?: string
}

let sequencia = 0
const novaChave = () => `linha-${++sequencia}`

const linhaVazia = (): Linha => ({ chave: novaChave(), nome: '', tipo: 'adulto', idade: '' })

function Formulario({ atual }: { atual: FamiliaParaEditar | null }) {
  const navigate = useNavigate()
  const [nome, setNome] = useState(atual?.nome ?? '')
  const [telefone, setTelefone] = useState(atual?.telefone ?? '')
  const [convidadoDe, setConvidadoDe] = useState(atual?.convidadoDe ?? '')
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    atual
      ? atual.pessoas.map((p) => ({
          chave: novaChave(),
          codigo: p.codigo,
          nome: p.nome,
          tipo: p.tipo,
          idade: p.idade !== undefined ? String(p.idade) : '',
          foto: p.foto,
        }))
      : [linhaVazia()],
  )
  const [erros, setErros] = useState<string[]>([])
  const [gravando, setGravando] = useState(false)
  const { pedir, dialogo } = usarConfirmacao()

  const atualizar = (chave: string, mudanca: Partial<Linha>) =>
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, ...mudanca } : l)))

  async function remover(l: Linha) {
    if (l.codigo) {
      const ok = await pedir({
        titulo: `Remover ${l.nome || 'esta pessoa'}?`,
        mensagem: 'Esta pessoa será removida da família e deixará de aparecer nos convites quando você salvar as alterações.',
        confirmar: 'Remover pessoa',
        perigo: true,
      })
      if (!ok) return
    }
    setLinhas((ls) => ls.filter((x) => x.chave !== l.chave))
  }

  async function apagar() {
    if (!atual) return
    const ok = await pedir({
      titulo: `Apagar a família ${atual.nome}?`,
      mensagem: 'Somem o link, as pessoas, as respostas, o telefone e o ingresso desta família. Os presentes que ela reservou voltam a ficar livres. Não tem como desfazer.',
      confirmar: 'Apagar família',
      perigo: true,
    })
    if (!ok) return
    setGravando(true)
    setErros([])
    try {
      await apagarFamilia(atual)
      navigate('/painel/convidados')
    } catch (e) {
      setErros([e instanceof FamiliaJaEntrou ? e.message : 'Não foi possível apagar. Confira a conexão e tente de novo.'])
    } finally {
      setGravando(false)
    }
  }

  async function escolherFoto(l: Linha, arquivo: File | undefined) {
    if (!arquivo) return
    try {
      atualizar(l.chave, { foto: await lerFoto(arquivo) })
      setErros([])
    } catch (e) {
      setErros([e instanceof Error ? e.message : 'Não foi possível usar esta foto.'])
    }
  }

  function montar(): FamiliaEditavel {
    return {
      nome,
      telefone: telefone.trim() || undefined,
      convidadoDe: convidadoDe.trim() || undefined,
      pessoas: linhas.map((l) => ({
        ...(l.codigo ? { codigo: l.codigo } : {}),
        nome: l.nome,
        tipo: l.tipo,
        ...(l.tipo === 'crianca' && l.idade !== '' ? { idade: Number(l.idade) } : {}),
        ...(l.foto ? { foto: l.foto } : {}),
      })),
    }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const dados = montar()
    const problemas = validarFamilia(dados)
    if (problemas.length) {
      setErros(problemas)
      return
    }
    setGravando(true)
    setErros([])
    try {
      if (atual) await salvarEdicaoFamilia(atual, dados)
      else await salvarNovaFamilia(dados)
      navigate('/painel/convidados')
    } catch {
      setErros(['Não foi possível gravar. Confira a conexão e tente de novo.'])
    } finally {
      setGravando(false)
    }
  }

  return (
    <main className="cadastro">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">{atual ? 'Editar convidados' : 'Novo convidado'}</p>
          <h1>{atual ? atual.nome : 'Nova família'}</h1>
        </div>
        <Link className="botao botao--secundario" to="/painel/convidados">Voltar à lista</Link>
      </div>

      <form className="cadastro__form" onSubmit={salvar} noValidate>
        <fieldset className="cadastro__bloco">
          <legend>Família</legend>
          <div className="campo">
            <label htmlFor="cad-nome">Nome da família</label>
            <input id="cad-nome" type="text" value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div className="painel__grade-2">
            <div className="campo">
              <label htmlFor="cad-telefone">Telefone (WhatsApp), se tiver</label>
              <input id="cad-telefone" type="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="cad-grupo">Convidado de (grupo), se tiver</label>
              <input id="cad-grupo" type="text" value={convidadoDe} onChange={(e) => setConvidadoDe(e.target.value)} />
            </div>
          </div>
        </fieldset>

        <fieldset className="cadastro__bloco">
          <legend>Pessoas</legend>
          {linhas.map((l, i) => {
            const n = i + 1
            return (
              <div className="cadastro__pessoa" key={l.chave}>
                <div className="cadastro__pessoa-campos">
                  <div className="campo">
                    <label htmlFor={`${l.chave}-nome`}>Nome da pessoa {n}</label>
                    <input id={`${l.chave}-nome`} type="text" value={l.nome} maxLength={120} onChange={(e) => atualizar(l.chave, { nome: e.target.value })} />
                  </div>
                  <div className="campo">
                    <label htmlFor={`${l.chave}-tipo`}>Tipo</label>
                    <select
                      id={`${l.chave}-tipo`}
                      value={l.tipo}
                      onChange={(e) => atualizar(l.chave, { tipo: e.target.value as Tipo, idade: e.target.value === 'adulto' ? '' : l.idade })}
                    >
                      <option value="adulto">Adulto</option>
                      <option value="crianca">Criança</option>
                    </select>
                  </div>
                  {l.tipo === 'crianca' && (
                    <div className="campo">
                      <label htmlFor={`${l.chave}-idade`}>Idade</label>
                      <select id={`${l.chave}-idade`} value={l.idade} onChange={(e) => atualizar(l.chave, { idade: e.target.value })}>
                        <option value="">Não informada</option>
                        {Array.from({ length: IDADE_MAX + 1 }, (_, k) => (
                          <option key={k} value={String(k)}>{formatarIdade(k)}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="cadastro__pessoa-rodape">
                  <div className="cadastro__foto">
                    {l.foto ? (
                      <img src={l.foto} alt={`Foto de ${l.nome || `pessoa ${n}`}`} className="cadastro__foto-previa" />
                    ) : (
                      <span className="cadastro__foto-vazia" aria-hidden="true">Sem foto</span>
                    )}
                    <label className="botao botao--secundario" htmlFor={`${l.chave}-foto`}>{l.foto ? 'Trocar foto' : 'Adicionar foto'}</label>
                    <input
                      id={`${l.chave}-foto`}
                      className="visualmente-oculto"
                      type="file"
                      accept="image/*"
                      onChange={(e) => escolherFoto(l, e.target.files?.[0])}
                    />
                    {l.foto && (
                      <button type="button" className="confirmacao__discreto" onClick={() => atualizar(l.chave, { foto: undefined })}>
                        Tirar foto
                      </button>
                    )}
                  </div>
                  <button type="button" className="botao--perigo" onClick={() => remover(l)}>Remover</button>
                </div>
              </div>
            )
          })}
          <div>
            <button type="button" className="botao--secundario" onClick={() => setLinhas((ls) => [...ls, linhaVazia()])}>
              Adicionar pessoa
            </button>
          </div>
        </fieldset>

        {erros.length > 0 && (
          <div role="alert" className="cadastro__erros">
            {erros.map((m) => <p key={m}>{m}</p>)}
          </div>
        )}

        <div className="cadastro__acoes">
          <button type="submit" className="botao" disabled={gravando}>
            {gravando ? 'Gravando…' : atual ? 'Salvar alterações' : 'Cadastrar família'}
          </button>
          {atual && (
            <button type="button" className="botao--perigo" onClick={apagar} disabled={gravando}>
              Apagar família
            </button>
          )}
        </div>
      </form>
      {dialogo}
    </main>
  )
}

function Tela() {
  const { token } = useParams()
  const novo = !token
  const [atual, setAtual] = useState<FamiliaParaEditar | null | undefined>(undefined)
  const [falhou, setFalhou] = useState(false)

  useEffect(() => {
    if (!token) return
    carregarFamilia(token).then(setAtual, () => setFalhou(true))
  }, [token])

  if (novo) return <Formulario key="nova" atual={null} />
  if (falhou) return <main className="cadastro"><p role="alert">Não foi possível carregar esta família.</p></main>
  if (atual === undefined) return <main className="cadastro"><p role="status" className="estado-carregando">Carregando…</p></main>
  if (atual === null) {
    return (
      <main className="cadastro">
        <p role="alert">
          Família não encontrada. Ela pode ter tido o link trocado: volte à lista e abra de novo.
        </p>
        <div>
          <Link className="botao botao--secundario" to="/painel/convidados">Voltar à lista</Link>
        </div>
      </main>
    )
  }
  return <Formulario key={atual.token} atual={atual} />
}

export default function CadastroFamilia() {
  return (
    <Acesso exigir="noivo">
      <Tela />
    </Acesso>
  )
}
