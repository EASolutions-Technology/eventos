import { useEffect, useState } from 'react'
import { lerEvento, salvarEvento } from '../../data/config'
import { chavePixPublica, validarEvento } from '../../domain/evento'
import { reduzirFoto } from '../../domain/foto'
import Acesso from './Acesso'

/** Desenha a foto num canvas e devolve a dataURL JPEG. */
async function foto(file: File): Promise<string> {
  let img: ImageBitmap
  try {
    img = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Formato não suportado. Use JPG ou PNG.')
  }
  return reduzirFoto(img.width, async (largura, qualidade) => {
    const c = document.createElement('canvas')
    c.width = largura
    c.height = Math.round((img.height * largura) / img.width)
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', qualidade)
  })
}

// "2028-10-20T18:00" no horário de Brasília (sem horário de verão desde 2019).
const paraInput = (d: Date | null) =>
  d ? new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 16) : ''
const deInput = (v: string) => (v ? new Date(`${v}:00-03:00`) : null)

function Formulario() {
  const [mensagem, setMensagem] = useState('')
  const [fotoDataUrl, setFoto] = useState<string | null>(null)
  const [pixChave, setPixChave] = useState('')
  const [pixNome, setPixNome] = useState('')
  const [limite, setLimite] = useState('')
  const [igrejaData, setIgrejaData] = useState('2028-10-28T11:00:00-03:00')
  const [igrejaNome, setIgrejaNome] = useState('')
  const [igrejaEndereco, setIgrejaEndereco] = useState('')
  const [festaLocal, setFestaLocal] = useState('')
  const [festaEndereco, setFestaEndereco] = useState('')
  const [horaCivil, setHoraCivil] = useState('')
  const [msg, setMsg] = useState('')
  const [carregado, setCarregado] = useState(false)

  useEffect(() => {
    lerEvento().then((e) => {
      setMensagem(e.mensagem ?? '')
      setFoto(e.fotoDataUrl ?? null)
      setPixChave(e.pixChave ?? '')
      setPixNome(e.pixNome ?? '')
      setLimite(paraInput(e.dataLimite ?? null))
      if (e.igrejaData) setIgrejaData(e.igrejaData)
      setIgrejaNome(e.igrejaNome ?? ''); setIgrejaEndereco(e.igrejaEndereco ?? '')
      setFestaLocal(e.festaLocal ?? ''); setFestaEndereco(e.festaEndereco ?? ''); setHoraCivil(e.horaCivil ?? '')
      setCarregado(true)
    }).catch(() => setMsg('Não foi possível carregar os dados do evento.'))
  }, [])

  const dados = { mensagem, pixChave, pixNome, dataLimite: deInput(limite), igrejaData }
  const { erros, avisos } = validarEvento(dados)
  if (dados.dataLimite && Number.isNaN(dados.dataLimite.getTime())) erros.push('Data limite inválida.')
  if (horaCivil.trim() && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horaCivil.trim())) erros.push('Horário do civil inválido. Use HH:MM, por exemplo 09:30.')

  async function escolherFoto(f: File | undefined) {
    if (!f) return
    try {
      setFoto(await foto(f))
      setMsg('')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Não foi possível usar essa foto.')
    }
  }

  async function salvar() {
    if (!carregado || erros.length) return
    try {
      await salvarEvento({ mensagem, fotoDataUrl, pixChave, pixNome, dataLimite: dados.dataLimite, igrejaNome, igrejaEndereco, festaLocal, festaEndereco, horaCivil })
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
      <p className="painel__descricao">Aqui ficam a mensagem, a foto, os locais, o Pix e o prazo. As datas do casamento e o roteiro só mudam pela aba Portal da planilha; se ela tiver o nome ou endereço dos locais, a planilha manda neles a cada importação.</p>

      <div className="evento__secoes">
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
          <h2>Locais e horários</h2>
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

        <section className="painel__form-cartao">
          <h2>Pix e prazo de confirmação</h2>
          <div className="painel__grade-2">
            <div className="campo">
              <label htmlFor="ev-pix">Chave Pix</label>
              <input id="ev-pix" value={pixChave} onChange={(e) => setPixChave(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="ev-pix-nome">Nome de quem recebe o Pix</label>
              <input id="ev-pix-nome" value={pixNome} onChange={(e) => setPixNome(e.target.value)} />
            </div>
          </div>
          {chavePixPublica(pixChave) && (
            <p role="note" className="evento__aviso">Esta chave ficará visível para qualquer pessoa. Prefira uma chave aleatória.</p>
          )}
          <div className="campo">
            <label htmlFor="ev-limite">Data limite para responder</label>
            <input id="ev-limite" type="datetime-local" value={limite} onChange={(e) => setLimite(e.target.value)} />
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
