import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { corrigirIdade, corrigirNome, ouvirConfigPublica, ouvirConvidado, pedirPessoa, responder, type EstadoFamilia } from '../../data/convidado'
import { FalhaSalvar } from '../../domain/erros'
import { formatarIdade, idadeValida } from '../../domain/idade'
import { normalizarNome } from '../../domain/nome'
import { marcaDoEvento } from '../../domain/tipoEvento'
import { eventoDoToken, novoCodigoPessoa, tokenValido } from '../../domain/token'
import type { ConfigPublica, Pessoa, Tipo } from '../../domain/tipos'
import Inicio from './Inicio'
import { CHAVE_ULTIMO_CONVITE } from './InicioPublico'
import InstalarApp from './InstalarApp'

const MSG_INVALIDO = 'Este link não é válido. Peça um novo aos noivos.'
const MSG_ENCERRADO = 'Confirmações encerradas. Fale com os noivos.'
const MSG_SALVAR = 'Não foi possível salvar. Tente novamente.'
const MSG_NOME = 'Informe um nome válido (até 80 caracteres).'
const MSG_IDADE = 'Informe uma idade válida, de 0 a 17 anos.'

/** Lê o campo numérico: só inteiros de 0 a 17. */
const lerIdade = (v: string): number | null => {
  const n = /^\d{1,2}$/.test(v.trim()) ? Number(v) : NaN
  return idadeValida(n) ? n : null
}

const formatarLimite = (d: Date): string =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d)

type Executar = (fn: () => Promise<unknown>) => Promise<boolean>

/** Relógio que anda sozinho: o prazo pode vencer com a página aberta. */
function useAgora(): Date {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  return agora
}

function Linha({ token, pessoa, encerrado, executar }: { token: string; pessoa: Pessoa; encerrado: boolean; executar: Executar }) {
  const [ocupado, setOcupado] = useState(false)
  const trava = useRef(false)
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState(pessoa.nome)
  const [erro, setErro] = useState('')
  const [editandoIdade, setEditandoIdade] = useState(false)
  const [valorIdade, setValorIdade] = useState('')
  const [erroIdade, setErroIdade] = useState('')
  const pendente = pessoa.situacao === 'pendente'
  const crianca = pessoa.tipo === 'crianca'

  async function rodar(fn: () => Promise<unknown>) {
    if (trava.current) return false
    trava.current = true
    setOcupado(true)
    try {
      return await executar(fn)
    } finally {
      trava.current = false
      setOcupado(false)
    }
  }

  async function salvarNome() {
    if (normalizarNome(valor) === null) return setErro(MSG_NOME)
    setErro('')
    if (await rodar(() => corrigirNome(token, { codigo: pessoa.codigo, nome: pessoa.nome }, normalizarNome(valor)!))) setEditando(false)
  }

  async function salvarIdade() {
    const n = lerIdade(valorIdade)
    if (n === null) return setErroIdade(MSG_IDADE)
    setErroIdade('')
    if (await rodar(() => corrigirIdade(token, pessoa.codigo, n))) setEditandoIdade(false)
  }

  const botao = (rotulo: string, valorPresenca: 'confirmado' | 'nao') => (
    <button
      type="button"
      className={`confirmacao__resposta${valorPresenca === 'nao' ? ' confirmacao__resposta--nao' : ''}`}
      aria-pressed={pessoa.presenca === valorPresenca}
      aria-describedby={`nome-txt-${pessoa.codigo}`}
      disabled={ocupado}
      onClick={() => rodar(() => responder(token, pessoa.codigo, valorPresenca))}
    >
      {rotulo}
    </button>
  )

  return (
    <li className={`confirmacao__pessoa${pessoa.presenca === 'confirmado' ? ' confirmacao__pessoa--confirmado' : pessoa.presenca === 'nao' ? ' confirmacao__pessoa--nao' : ''}`}>
      <div className="confirmacao__cabecalho-pessoa">
        <div className="confirmacao__nome">
          <strong id={`nome-txt-${pessoa.codigo}`}>{pessoa.nome}</strong>
          {crianca && <span className="confirmacao__detalhe"> (criança, {pessoa.idade !== undefined ? formatarIdade(pessoa.idade) : 'idade não informada'})</span>}
          {pendente && <em className="confirmacao__pendente"> · aguardando aprovação</em>}
        </div>
        {encerrado && (
          <p className="confirmacao__estado">
            {pessoa.presenca === 'confirmado' ? 'Vai' : pessoa.presenca === 'nao' ? 'Não vai' : 'Sem resposta'}
          </p>
        )}
      </div>

      {!encerrado && !editando && !editandoIdade && (
        <div className="confirmacao__controles">
          <div className="confirmacao__botoes confirmacao__grupo-rsvp">
            {botao('Vou', 'confirmado')}
            {botao('Não vou', 'nao')}
          </div>
          <div className="confirmacao__acoes-secundarias">
            <button type="button" className="confirmacao__discreto" onClick={() => { setValor(pessoa.nome); setEditando(true) }}>
              Corrigir nome
            </button>
            {crianca && (
              <button type="button" className="confirmacao__discreto" onClick={() => { setValorIdade(pessoa.idade !== undefined ? String(pessoa.idade) : ''); setEditandoIdade(true) }}>
                {pessoa.idade !== undefined ? 'Corrigir idade' : 'Informar idade'}
              </button>
            )}
          </div>
        </div>
      )}

      {editandoIdade && (
        <div className="confirmacao__editar">
          <label htmlFor={`idade-${pessoa.codigo}`}>Idade (anos); 0 se tiver menos de 1 ano</label>
          <input id={`idade-${pessoa.codigo}`} type="number" inputMode="numeric" min={0} max={17} step={1} value={valorIdade} onChange={(e) => setValorIdade(e.target.value)} />
          <div className="confirmacao__botoes">
            <button type="button" disabled={ocupado} onClick={salvarIdade}>Salvar idade</button>
            <button type="button" className="confirmacao__discreto" onClick={() => { setEditandoIdade(false); setErroIdade('') }}>Cancelar</button>
          </div>
          {erroIdade && <p role="alert" className="aviso aviso--erro">{erroIdade}</p>}
        </div>
      )}
      {editando && (
        <div className="confirmacao__editar">
          <label htmlFor={`nome-${pessoa.codigo}`}>Nome correto</label>
          <input id={`nome-${pessoa.codigo}`} value={valor} maxLength={80} onChange={(e) => setValor(e.target.value)} />
          <div className="confirmacao__botoes">
            <button type="button" disabled={ocupado} onClick={salvarNome}>Salvar nome</button>
            <button type="button" className="confirmacao__discreto" onClick={() => { setEditando(false); setErro('') }}>Cancelar</button>
          </div>
          {erro && <p role="alert" className="aviso aviso--erro">{erro}</p>}
        </div>
      )}
    </li>
  )
}

function NovaPessoa({ token, executar }: { token: string; executar: Executar }) {
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<Tipo>('adulto')
  const [idade, setIdade] = useState('')
  const [erro, setErro] = useState('')
  const codigo = useRef(novoCodigoPessoa()) // reaproveitado em nova tentativa: não duplica
  const trava = useRef(false)

  async function enviar() {
    const limpo = normalizarNome(nome)
    if (limpo === null) return setErro(MSG_NOME)
    const n = tipo === 'crianca' ? lerIdade(idade) : undefined
    if (tipo === 'crianca' && n === null) return setErro(MSG_IDADE)
    setErro('')
    if (trava.current) return
    trava.current = true
    try {
      if (await executar(() => pedirPessoa(token, tipo === 'crianca' ? { nome: limpo, tipo, idade: n as number } : { nome: limpo, tipo }, codigo.current))) {
        setNome('')
        setIdade('')
        codigo.current = novoCodigoPessoa()
      }
    } finally {
      trava.current = false
    }
  }

  return (
    <form className="confirmacao__nova" onSubmit={(e) => { e.preventDefault(); enviar() }}>
      <div className="confirmacao__nova-topo">
        <p className="eyebrow">Inclusão de acompanhante</p>
        <h2>Falta alguém?</h2>
        <p>Peça a inclusão. A pessoa só conta depois que os noivos aprovarem.</p>
      </div>
      <div className="campo">
        <label htmlFor="nova-nome">Nome de quem será adicionado</label>
        <input id="nova-nome" value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} />
      </div>
      <div className="confirmacao__tipo">
        <label><input type="radio" name="tipo" checked={tipo === 'adulto'} onChange={() => { setTipo('adulto'); setIdade('') }} /> Adulto</label>
        <label><input type="radio" name="tipo" checked={tipo === 'crianca'} onChange={() => setTipo('crianca')} /> Criança</label>
      </div>
      {tipo === 'crianca' && (
        <div className="campo">
          <label htmlFor="nova-idade">Idade da criança (anos); 0 se tiver menos de 1 ano</label>
          <input id="nova-idade" type="number" inputMode="numeric" min={0} max={17} step={1} value={idade} onChange={(e) => setIdade(e.target.value)} />
        </div>
      )}
      <div>
        <button type="submit" className="botao--secundario">Pedir inclusão</button>
      </div>
      {erro && <p role="alert" className="aviso aviso--erro">{erro}</p>}
    </form>
  )
}

function BarraConvidado({ token, config }: { token: string; config: ConfigPublica | null }) {
  return (
    <nav className="convidado__topo" aria-label="Navegação do convite">
      <span className="convidado__marca">{marcaDoEvento(config)}</span>
      <div className="convidado__links">
        <span className="convidado__link convidado__link--ativo" aria-current="page">Convite</span>
        <Link className="convidado__link" to={`/c/${token}/presentes`}>Presentes</Link>
        <Link className="convidado__link" to={`/c/${token}/ingresso`}>Ingresso</Link>
      </div>
    </nav>
  )
}

function Envoltorio({ config, topo, children }: { config: ConfigPublica | null; topo?: ReactNode; children: ReactNode }) {
  return config ? (
    <Inicio config={config} topo={topo}>{children}</Inicio>
  ) : (
    <main className="inicio">
      {topo}
      <header className="inicio__abertura">
        <div className="inicio__abertura-conteudo">
          <div className="inicio__abertura-texto">
            <p className="eyebrow inicio__selo">Portal de eventos</p>
            <h1 className="inicio__nome">Seu convite</h1>
          </div>
        </div>
      </header>
      <div className="inicio__corpo">
        {children}
      </div>
    </main>
  )
}

export default function Confirmacao() {
  const { token = '' } = useParams()
  const valido = tokenValido(token)
  const [familia, setFamilia] = useState<EstadoFamilia>({ estado: 'carregando' })
  const [config, setConfig] = useState<ConfigPublica | null>(null)
  const [encerradoPeloServidor, setEncerrado] = useState(false)
  const [invalidoPeloServidor, setInvalido] = useState(false)
  const [erro, setErro] = useState('')
  const agora = useAgora()

  useEffect(() => (valido ? ouvirConvidado(token, setFamilia) : undefined), [token, valido])
  useEffect(() => {
    // Guarda só neste aparelho, para o app instalado reabrir o convite (o token fica no hash e não vai ao servidor).
    if (valido && familia.estado === 'ok') {
      try { localStorage.setItem(CHAVE_ULTIMO_CONVITE, token) } catch { /* modo privado: tudo bem */ }
    }
  }, [valido, token, familia.estado])
  useEffect(() => (valido ? ouvirConfigPublica(setConfig, () => setConfig(null), eventoDoToken(token)) : undefined), [valido, token])

  const executar: Executar = async (fn) => {
    try {
      await fn()
      setErro('')
      return true
    } catch (e) {
      if (e instanceof FalhaSalvar && e.motivo === 'encerrado') setEncerrado(true)
      else if (e instanceof FalhaSalvar && e.motivo === 'invalido') setInvalido(true)
      else setErro(MSG_SALVAR)
      return false
    }
  }

  if (!valido || familia.estado === 'invalido' || invalidoPeloServidor) {
    return (
      <main className="inicio inicio--estado">
        <p className="eyebrow">Convite indisponível</p>
        <p role="alert" className="confirmacao__invalido">{MSG_INVALIDO}</p>
      </main>
    )
  }

  const limite = config?.dataLimite ?? null
  const encerrado = encerradoPeloServidor || (limite !== null && agora.getTime() >= limite.getTime())
  const totalConfirmados = familia.estado === 'ok' ? familia.pessoas.filter((p) => p.presenca === 'confirmado' && p.situacao !== 'pendente').length : 0
  const totalPessoas = familia.estado === 'ok' ? familia.pessoas.filter((p) => p.situacao !== 'pendente').length : 0

  return (
    <Envoltorio config={config} topo={familia.estado === 'ok' ? <BarraConvidado token={token} config={config} /> : undefined}>
      <section className="confirmacao" aria-labelledby="titulo-confirmacao">
        <div className="confirmacao__topo">
          <div>
            <p className="eyebrow">Confirmação de presença</p>
            <h2 id="titulo-confirmacao">{familia.estado === 'ok' ? familia.nome : 'Sua confirmação'}</h2>
          </div>
          {familia.estado === 'ok' && (
            <p className="confirmacao__resumo">
              {totalConfirmados} de {totalPessoas} {totalPessoas === 1 ? 'confirmado' : 'confirmados'}
            </p>
          )}
        </div>
        {limite && !encerrado && (
          <p className="confirmacao__prazo">Respostas podem ser alteradas até {formatarLimite(limite)}.</p>
        )}
        {familia.estado === 'carregando' && <p role="status" className="estado-carregando">Carregando…</p>}
        {encerrado && <p role="status" className="confirmacao__encerrado">{MSG_ENCERRADO}</p>}
        {familia.estado === 'ok' && (
          <>
            <ul className="confirmacao__lista">
              {familia.pessoas.map((p) => (
                <Linha key={p.codigo} token={token} pessoa={p} encerrado={encerrado} executar={executar} />
              ))}
            </ul>
            <nav className="confirmacao__atalhos" aria-label="Mais opções">
              <Link className="botao" to={`/c/${token}/presentes`}>Lista de presentes</Link>
              <Link className="botao botao--secundario" to={`/c/${token}/ingresso`}>Ingresso da festa</Link>
              <InstalarApp />
            </nav>
            {!encerrado && <NovaPessoa token={token} executar={executar} />}
          </>
        )}
        {erro && <p role="alert" className="aviso aviso--erro">{erro}</p>}
      </section>
    </Envoltorio>
  )
}
