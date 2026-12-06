import type { Operacao } from './importacao'
import { idadeValida } from './idade'
import type { Tipo } from './tipos'

/** Foto: a dataURL precisa caber num documento do Firestore com folga. */
export const LIMITE_FOTO = 300 * 1024
export const NOME_MAX = 80

export interface PessoaEditavel {
  /** Ausente = pessoa nova. Presente = pessoa que já existe no evento. */
  codigo?: string
  nome: string
  tipo: Tipo
  /** Só criança: 0 a 17 (0 = menos de 1 ano). */
  idade?: number
  /** dataURL (já reduzida). Ausente = sem foto. */
  foto?: string
}

export interface FamiliaEditavel {
  nome: string
  telefone?: string
  convidadoDe?: string
  pessoas: PessoaEditavel[]
}

/** Códigos já usados no evento (inclusive de pessoas removidas), para não reaproveitar nenhum. */
export interface CodigosUsados {
  familias: string[]
  pessoas: string[]
}

/** Erros do formulário, em português, para mostrar ao noivo. Vazio = pode gravar. */
export function validarFamilia(f: FamiliaEditavel): string[] {
  const erros: string[] = []
  const nome = f.nome.trim()
  if (!nome) erros.push('Informe o nome da família.')
  else if (nome.length > NOME_MAX) erros.push(`O nome da família tem mais de ${NOME_MAX} letras.`)
  if (f.pessoas.length === 0) erros.push('Cadastre pelo menos uma pessoa.')
  f.pessoas.forEach((p, i) => {
    const r = `Pessoa ${i + 1}`
    const n = p.nome.trim()
    if (!n) erros.push(`${r}: informe o nome.`)
    else if (n.length > NOME_MAX) erros.push(`${r}: o nome tem mais de ${NOME_MAX} letras.`)
    if (p.tipo === 'crianca' && p.idade !== undefined && !idadeValida(p.idade)) erros.push(`${r}: a idade precisa ser de 0 a 17 anos.`)
    if (p.foto !== undefined && (!p.foto.startsWith('data:image/') || p.foto.length > LIMITE_FOTO)) {
      erros.push(`${r}: a foto não serve. Escolha outra imagem.`)
    }
  })
  return erros
}

const numeroDe = (prefixo: 'F' | 'C', codigo: string): number => {
  const m = new RegExp(`^${prefixo}(\\d+)$`).exec(codigo)
  return m ? Number(m[1]) : 0
}

/** Gera códigos novos (F000 para família, C0000 para pessoa) sempre acima dos já usados. */
export function criadorDeCodigos(usados: CodigosUsados) {
  let maxF = Math.max(0, ...usados.familias.map((c) => numeroDe('F', c)))
  let maxC = Math.max(0, ...usados.pessoas.map((c) => numeroDe('C', c)))
  return {
    familia: () => `F${String(++maxF).padStart(3, '0')}`,
    pessoa: () => `C${String(++maxC).padStart(4, '0')}`,
  }
}

const dadosPessoaNova = (p: PessoaEditavel) => ({
  nome: p.nome.trim(),
  tipo: p.tipo,
  ...(p.tipo === 'crianca' && p.idade !== undefined ? { idade: p.idade } : {}),
  ...(p.foto ? { foto: p.foto } : {}),
  presenca: 'aguardando',
  situacao: 'aprovada',
  removida: false,
  origem: 'painel',
})

/** Dados privados (telefone e grupo) da família: só entram os que foram preenchidos. */
const privadoDe = (f: FamiliaEditavel, token: string) => {
  const tel = f.telefone?.trim()
  const grupo = f.convidadoDe?.trim()
  return {
    dados: { token, ...(tel ? { telefone: tel } : {}), ...(grupo ? { convidadoDe: grupo } : {}) },
    apagarCampos: [...(tel ? [] : ['telefone']), ...(grupo ? [] : ['convidadoDe'])],
  }
}

/**
 * Operações de uma família nova: a família (com link), o ingresso, os dados privados e as pessoas.
 * `gerarToken` dá o token do evento (novoTokenDoEvento) e também o id do ingresso.
 */
export function planejarNovaFamilia(f: FamiliaEditavel, usados: CodigosUsados, gerarToken: () => string): Operacao[] {
  const codigos = criadorDeCodigos(usados)
  const token = gerarToken()
  const ingressoId = gerarToken()
  const codigo = codigos.familia()
  const nome = f.nome.trim()
  const privado = privadoDe(f, token)
  const ops: Operacao[] = [
    { caminho: `familias/${token}`, dados: { codigo, nome, ingressoId, ativa: true } },
    { caminho: `ingressos/${ingressoId}`, dados: { token, nomeFamilia: nome, entraram: 0 } },
    { caminho: `privado/${codigo}`, dados: privado.dados, apagarCampos: privado.apagarCampos },
  ]
  for (const p of f.pessoas) {
    ops.push({ caminho: `familias/${token}/pessoas/${codigos.pessoa()}`, dados: dadosPessoaNova(p) })
  }
  return ops
}

export interface FamiliaAtualEdicao {
  token: string
  codigo: string
  ingressoId: string
  /** Pessoas do evento que ainda não foram removidas (inclui as que recusaram). */
  pessoas: { codigo: string }[]
}

/**
 * Operações para salvar a edição de uma família já cadastrada: nome, telefone e grupo, cada pessoa
 * (nome, tipo, idade e foto), pessoas novas e pessoas retiradas do formulário.
 * A resposta da pessoa (presença, situação) não é tocada aqui.
 */
export function planejarEdicaoFamilia(atual: FamiliaAtualEdicao, f: FamiliaEditavel, usados: CodigosUsados): Operacao[] {
  const nome = f.nome.trim()
  const privado = privadoDe(f, atual.token)
  const ops: Operacao[] = [
    { caminho: `familias/${atual.token}`, dados: { nome } },
    { caminho: `ingressos/${atual.ingressoId}`, dados: { nomeFamilia: nome } },
    { caminho: `privado/${atual.codigo}`, dados: privado.dados, apagarCampos: privado.apagarCampos },
  ]

  const mantidos = new Set(f.pessoas.map((p) => p.codigo).filter((c): c is string => !!c))
  for (const p of atual.pessoas) {
    if (!mantidos.has(p.codigo)) ops.push({ caminho: `familias/${atual.token}/pessoas/${p.codigo}`, dados: {}, excluir: true })
  }

  const codigos = criadorDeCodigos(usados)
  for (const p of f.pessoas) {
    const caminhoPessoa = `familias/${atual.token}/pessoas/${p.codigo ?? codigos.pessoa()}`
    if (!p.codigo) {
      ops.push({ caminho: caminhoPessoa, dados: dadosPessoaNova(p) })
      continue
    }
    const temIdade = p.tipo === 'crianca' && p.idade !== undefined
    const apagar = [...(temIdade ? [] : ['idade']), ...(p.foto ? [] : ['foto'])]
    ops.push({
      caminho: caminhoPessoa,
      dados: {
        nome: p.nome.trim(),
        tipo: p.tipo,
        ...(temIdade ? { idade: p.idade } : {}),
        ...(p.foto ? { foto: p.foto } : {}),
      },
      apagarCampos: apagar,
    })
  }
  return ops
}
