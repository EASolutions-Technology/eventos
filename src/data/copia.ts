import type { EstadoAtual } from '../domain/importacao'

/**
 * Baixa uma cópia de segurança (JSON) do que existe no portal antes de apagar.
 * Contém telefones e respostas: guarde em lugar seguro e não coloque no repositório.
 */
export async function baixarCopia(estado: EstadoAtual): Promise<void> {
  const quando = new Date().toISOString().replace(/[:.]/g, '-')
  const corpo = JSON.stringify({ geradoEm: new Date().toISOString(), ...estado }, null, 2)
  const url = URL.createObjectURL(new Blob([corpo], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `copia-do-portal-${quando}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
