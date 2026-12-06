export interface DadosEvento {
  mensagem: string
  pixChave: string
  pixNome: string
  dataLimite: Date | null
  igrejaData: string
}

export function validarEvento(d: DadosEvento, agora = new Date()): { erros: string[]; avisos: string[] } {
  const erros: string[] = []
  const avisos: string[] = []
  if (d.mensagem.length > 1000) erros.push('A mensagem pode ter no máximo 1000 caracteres.')
  if (d.pixChave.length > 77) erros.push('A chave Pix pode ter no máximo 77 caracteres.')
  if (d.pixChave.trim() && !d.pixNome.trim()) erros.push('Informe o nome de quem recebe o Pix.')
  if (d.dataLimite) {
    if (d.dataLimite.getTime() > new Date(d.igrejaData).getTime()) erros.push('A data limite deve ser antes da igreja.')
    else if (d.dataLimite.getTime() < agora.getTime()) avisos.push('Essa data limite já passou: os convidados não conseguem mais responder.')
  }
  return { erros, avisos }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Verdadeiro se a chave parece CPF, CNPJ, telefone ou e-mail (ficaria pública no site). */
export function chavePixPublica(chave: string): boolean {
  const c = chave.trim()
  if (!c || UUID.test(c)) return false
  return /@/.test(c) || /^\+?[\d\s().-]{10,}$/.test(c)
}
