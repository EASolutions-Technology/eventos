/** Apara, colapsa espaços e recusa (null) nome vazio ou com mais de 80 caracteres. Nunca corta. */
export function normalizarNome(s: string): string | null {
  const n = s.trim().replace(/\s+/g, ' ')
  return n.length === 0 || n.length > 80 ? null : n
}
