/** Quem administra um evento: noivo (tudo) ou portaria (lê ingressos e confere a entrada). */
export type PapelAcesso = 'noivo' | 'portaria'

export interface Administrador {
  email: string
  papel: PapelAcesso
}

export const PAPEIS: { valor: PapelAcesso; rotulo: string }[] = [
  { valor: 'noivo', rotulo: 'Noivo (administra tudo)' },
  { valor: 'portaria', rotulo: 'Portaria (confere a entrada)' },
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** E-mail como fica gravado: sem espaços e em minúsculas (é o id do documento de acesso). */
export const normalizarEmail = (s: string): string => s.trim().toLowerCase()

export const emailValido = (s: string): boolean => EMAIL_RE.test(normalizarEmail(s))

/** Erros para mostrar ao noivo ao adicionar alguém. Vazio = pode gravar. */
export function validarNovoAdministrador(email: string, papel: string): string[] {
  const erros: string[] = []
  if (!emailValido(email)) erros.push('Informe um e-mail válido.')
  if (!PAPEIS.some((p) => p.valor === papel)) erros.push('Escolha o papel: noivo ou portaria.')
  return erros
}

/**
 * Um evento sempre tem pelo menos um noivo: não se pode retirar nem rebaixar o último.
 * Devolve a mensagem de erro, ou null se a mudança pode ser feita.
 */
export function bloqueioDeMudanca(
  lista: Administrador[],
  email: string,
  novoPapel: PapelAcesso | 'retirar',
): string | null {
  const alvo = lista.find((a) => a.email === email)
  if (!alvo || alvo.papel !== 'noivo' || novoPapel === 'noivo') return null
  const noivos = lista.filter((a) => a.papel === 'noivo').length
  return noivos <= 1 ? 'Este evento precisa de pelo menos um noivo. Adicione outro noivo antes de mudar este.' : null
}
