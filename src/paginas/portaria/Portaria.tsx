import { useEffect, useMemo, useRef, useState } from 'react'
import { corrigirEntrada, ouvirPortaria, registrarEntrada } from '../../data/ingressos'
import { lerQR } from '../../domain/entrada'
import { buscarPortaria, type ItemPortaria } from '../../domain/portaria'
import { usarSessao } from '../../data/auth'
import Acesso from '../painel/Acesso'

const textoEstado = (i: ItemPortaria) =>
  i.semIngresso
    ? 'Ingresso não encontrado: chame os noivos.'
    : i.avaliacao.estado === 'ninguem'
      ? 'Ninguém confirmado nesta família.'
      : i.avaliacao.estado === 'usado'
        ? 'Este ingresso já foi usado.'
        : `${i.avaliacao.restam} ${i.avaliacao.restam === 1 ? 'pode entrar' : 'podem entrar'}`

function Tela({ noivo }: { noivo: boolean }) {
  const [itens, setItens] = useState<ItemPortaria[] | null>(null)
  const [aoVivo, setAoVivo] = useState(true)
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false)
  const [busca, setBusca] = useState('')
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const [cameraAberta, setCameraAberta] = useState(false)
  const [quantos, setQuantos] = useState<string>('')
  const [total, setTotal] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const controles = useRef<{ stop: () => void } | null>(null)
  const ultimo = useRef<{ texto: string; quando: number }>({ texto: '', quando: 0 })
  const itensRef = useRef<ItemPortaria[] | null>(null)
  itensRef.current = itens

  useEffect(() => ouvirPortaria((l, vivo) => { setItens(l); setAoVivo(vivo) }, () => setErro('Não foi possível carregar a lista.')), [])
  useEffect(() => {
    const ligar = () => setOnline(true)
    const desligar = () => setOnline(false)
    window.addEventListener('online', ligar)
    window.addEventListener('offline', desligar)
    return () => { window.removeEventListener('online', ligar); window.removeEventListener('offline', desligar) }
  }, [])
  useEffect(() => () => { controles.current?.stop(); controles.current = null }, [])

  const atual = useMemo(() => itens?.find((i) => i.ingressoId === escolhido) ?? null, [itens, escolhido])
  const restam = atual?.avaliacao.restam ?? 0
  const resultados = useMemo(() => (busca.trim() ? buscarPortaria(itens ?? [], busca) : []), [itens, busca])

  function escolher(id: string) {
    setEscolhido(id)
    setAviso('')
    setErro('')
    const item = itensRef.current?.find((i) => i.ingressoId === id)
    setQuantos(String(item?.avaliacao.restam ?? 0))
    setTotal(String(item?.entraram ?? 0))
  }

  function aoLer(texto: string) {
    const agora = Date.now()
    if (ultimo.current.texto === texto && agora - ultimo.current.quando < 3000) return // mesma leitura seguida
    ultimo.current = { texto, quando: agora }
    const id = lerQR(texto)
    if (!id || !itensRef.current?.some((i) => i.ingressoId === id)) {
      setEscolhido(null)
      setErro('')
      setAviso('Código não reconhecido')
      return
    }
    escolher(id)
  }

  async function abrirCamera() {
    setErro('')
    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser')
      const leitor = new BrowserQRCodeReader()
      controles.current = await leitor.decodeFromConstraints(
        { video: { facingMode: 'environment' } },
        video.current ?? undefined,
        (r) => { if (r) aoLer(r.getText()) },
      )
      setCameraAberta(true)
    } catch (e) {
      const nome = (e as Error).name
      setErro(
        nome === 'NotAllowedError'
          ? 'Câmera bloqueada: libere nas configurações do navegador ou use a busca por nome.'
          : nome === 'NotFoundError'
            ? 'Sem câmera neste aparelho. Use a busca por nome.'
            : 'Não foi possível abrir a câmera. Use a busca por nome.',
      )
    }
  }

  function fecharCamera() {
    controles.current?.stop()
    controles.current = null
    setCameraAberta(false)
  }

  async function registrar() {
    if (!atual) return
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      const r = await registrarEntrada(atual.ingressoId, Number(quantos))
      if (r.ok) setAviso(`Entrada registrada. Ainda podem entrar: ${r.restam}.`)
      else setErro(`Não registrei: restam ${r.restam}. Outra portaria pode ter registrado antes.`)
    } catch {
      setErro('Não foi possível registrar a entrada. Verifique a internet e tente de novo.')
    } finally {
      setOcupado(false)
    }
  }

  async function corrigir() {
    if (!atual) return
    setErro('')
    try {
      await corrigirEntrada(atual.ingressoId, Number(total))
      setAviso('Entrada corrigida.')
    } catch {
      setErro('Não foi possível corrigir. Tente de novo.')
    }
  }

  const semConexao = !online || !aoVivo

  return (
    <main className="convidados portaria">
      <h1>Portaria</h1>
      {semConexao && <p role="status" aria-label="Conexão" className="convidados__aviso">Sem internet: use a lista impressa</p>}

      <div className="convidados__acoes">
        {!cameraAberta ? <button type="button" onClick={abrirCamera}>Abrir câmera</button> : <button type="button" onClick={fecharCamera}>Fechar câmera</button>}
        {noivo && <button type="button" onClick={() => window.print()}>Imprimir lista da portaria</button>}
      </div>
      <video ref={video} className="portaria__video" playsInline muted autoPlay hidden={!cameraAberta} />

      <label htmlFor="busca-portaria">Buscar por nome</label>
      <input id="busca-portaria" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
      {resultados.length > 0 && (
        <ul className="convidados__lista">
          {resultados.map((i) => (
            <li key={i.ingressoId}><button type="button" className="confirmacao__discreto" onClick={() => escolher(i.ingressoId)}>{i.nome}</button></li>
          ))}
        </ul>
      )}

      {erro && <p role="alert">{erro}</p>}
      {aviso && <p role={aviso === 'Código não reconhecido' ? 'alert' : 'status'}>{aviso}</p>}
      {itens === null && !erro && <p role="status">Carregando…</p>}

      {atual && (
        <section aria-label="Ingresso" className="portaria__cartao">
          <h2>{atual.nome}</h2>
          {atual.mesa && <p>{atual.mesa}</p>}
          <p className="portaria__estado">{textoEstado(atual)}</p>
          {!atual.semIngresso && <p className="convidados__resumo">{atual.confirmados} confirmados · {atual.entraram} já entraram</p>}
          {atual.avaliacao.estado === 'liberado' && !atual.semIngresso && (
            <div className="portaria__registro">
              <label htmlFor="qtd-entra">Quantas pessoas entram agora</label>
              <input id="qtd-entra" type="number" min={1} max={restam} value={quantos} onChange={(e) => setQuantos(e.target.value)} />
              <button type="button" disabled={ocupado} onClick={registrar}>Registrar entrada</button>
            </div>
          )}
          {noivo && !atual.semIngresso && (
            <div className="portaria__registro">
              <label htmlFor="total-entrou">Total que entrou</label>
              <input id="total-entrou" type="number" min={0} value={total} onChange={(e) => setTotal(e.target.value)} />
              <button type="button" className="confirmacao__discreto" onClick={corrigir}>Corrigir entrada</button>
            </div>
          )}
        </section>
      )}

      {noivo && (
        <section className="portaria__impressao" aria-hidden="true">
          <h2>Lista da portaria</h2>
          <table>
            <thead><tr><th>Família</th><th>Mesa</th><th>Confirmados</th><th>Entraram</th></tr></thead>
            <tbody>
              {(itens ?? []).filter((i) => i.confirmados > 0).map((i) => (
                <tr key={i.ingressoId}>
                  <td>{i.nome}<br /><small>{i.nomesConfirmados.join(', ')}</small></td>
                  <td>{i.mesa ?? ''}</td>
                  <td>{i.confirmados}</td>
                  <td className="portaria__marcar" />
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  )
}

function ComPapel() {
  const s = usarSessao()
  return <Tela noivo={s.estado === 'logado' && s.papel === 'noivo'} />
}

export default function Portaria() {
  return (
    <Acesso exigir={['portaria', 'noivo']}>
      <ComPapel />
    </Acesso>
  )
}
