export type Tipo = 'adulto' | 'crianca'
export type Presenca = 'aguardando' | 'confirmado' | 'nao'
export type Situacao = 'aprovada' | 'pendente' | 'recusada'

export interface ItemRoteiro {
  hora: string
  texto: string
}

export interface ConfigPublica {
  dataCivil: string // AAAA-MM-DD
  horaCivil?: string // HH:MM
  igrejaData: string // AAAA-MM-DDTHH:MM:SS-03:00
  igrejaNome?: string
  igrejaEndereco?: string
  festaHora: string
  festaLocal?: string
  festaEndereco?: string
  roteiro: ItemRoteiro[]
  mensagem: string
  fotoDataUrl?: string
  pixChave?: string
  pixNome?: string
  dataLimite?: Date | null
  /** Ausente = 'reserva'. 'sugestoes': o convidado vê ideias, sem reservar e sem Pix. */
  modoPresentes?: 'reserva' | 'sugestoes'
  numeracaoRoupa?: string
  numeracaoCalcado?: string
  numeracaoBrinquedos?: string
  /** Eventos que não são casamento: nome, tipo e início. O casamento usa as datas acima. */
  titulo?: string
  tipo?: string
  inicio?: Date | null
}

export interface Familia {
  codigo: string
  nome: string
  ingressoId: string
  ativa: boolean
}

export interface Pessoa {
  codigo: string
  nome: string
  nomeNaPlanilha?: string // pessoas criadas pelo portal não têm
  nomeAnterior?: string
  tipo: Tipo
  idade?: number // só criança: 0 a 17 (0 = menos de 1 ano). Ausente = não informada
  idadeNaPlanilha?: number
  presenca: Presenca
  situacao: Situacao
  removida: boolean
  origem: 'planilha' | 'portal' | 'painel'
  movidaPara?: string // código da família para onde a pessoa foi (importação)
  foto?: string // dataURL JPEG reduzida (até ~300 KB), gravada no próprio documento
}

export interface Presente {
  id: string
  titulo: string
  tipo: 'item' | 'cota'
  quantidade: number
  valor?: number // preço de referência do produto inteiro, em reais
  valorCota?: number
  valorAtualizadoEm?: Date
  link?: string
  imagem?: string // https, mlstatic.com
  ativo: boolean
}

export interface Reserva {
  presenteId: string
  vaga: number
  nomeConvidado: string
  pago: boolean
  criadoEm: Date
}

export interface Ingresso {
  token: string
  nomeFamilia: string
  mesa?: string
  entraram: number
  primeiraEntrada?: Date
}
