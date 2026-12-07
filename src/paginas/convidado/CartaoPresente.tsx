import { useState, type ReactNode } from 'react'
import type { PresenteComVagas } from '../../data/presentes'
import { imagemSegura, linkSeguro, lojaDe, rotuloLoja, vagasLivres } from '../../domain/presentes'

export const real = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Foto do presente. Se não houver foto válida ou ela não carregar, mostra um bloco, nunca imagem quebrada. */
export function Foto({ imagem }: { imagem?: string }) {
  const [falhou, setFalhou] = useState(false)
  const url = imagemSegura(imagem)
  if (!url || falhou) {
    return <div className="presentes__foto presentes__foto--vazia"><span>{url ? 'Foto indisponível' : 'Sem foto'}</span></div>
  }
  return (
    <div className="presentes__foto">
      <img src={url} alt="" loading="lazy" decoding="async" width={400} height={400} onError={() => setFalhou(true)} />
    </div>
  )
}

/** Cartão do presente como o convidado vê. `reservar` recebe o botão da página (o painel mostra a prévia sem reservar). */
export default function CartaoPresente({ presente: p, reservar }: { presente: PresenteComVagas; reservar: ReactNode }) {
  const livres = vagasLivres(p, p.ocupadas).length
  const link = linkSeguro(p.link)
  const loja = lojaDe(link)
  return (
    <li className={`presentes__item${livres === 0 ? ' presentes__item--esgotado' : ''}`}>
      {link ? (
        // mesmo destino do botão da loja: escondido dos leitores de tela para não repetir o link
        <a href={link} target="_blank" rel="noopener noreferrer" className="presentes__foto-link" tabIndex={-1} aria-hidden="true">
          <Foto imagem={p.imagem} />
        </a>
      ) : (
        <Foto imagem={p.imagem} />
      )}
      <div className="presentes__item-cabecalho">
        <h2>{p.titulo}</h2>
        {p.tipo === 'cota' && p.valorCota ? (
          <p className="presentes__valor">
            Cota de {real(p.valorCota)}
            {p.valor ? <span className="presentes__valor-total"> · valor total de referência {real(p.valor)}</span> : null}
          </p>
        ) : p.valor ? (
          <p className="presentes__valor">
            {real(p.valor)}
            {p.tipo === 'cota' && <span className="presentes__valor-total"> · valor total de referência</span>}
          </p>
        ) : null}
        {(p.valor || p.valorCota) && (
          <p className="presentes__nota">
            Valor de referência{p.valorAtualizadoEm ? `, consultado em ${p.valorAtualizadoEm.toLocaleDateString('pt-BR')}` : ''}. Confira o preço atual na loja.
          </p>
        )}
        {loja && <p className="presentes__loja-nome">Loja: {loja}</p>}
        <p className="convidados__resumo">
          {livres === 0 ? 'Esgotado' : p.tipo === 'cota' ? `restam ${livres} de ${p.quantidade}` : 'disponível'}
        </p>
      </div>
      <div className="convidados__acoes presentes__acoes">
        {livres > 0 && reservar}
        {link && (
          <a
            className="botao botao--secundario presentes__loja"
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${rotuloLoja(link)}: ${p.titulo} (abre em nova aba)`}
          >
            {rotuloLoja(link)}
          </a>
        )}
      </div>
    </li>
  )
}
