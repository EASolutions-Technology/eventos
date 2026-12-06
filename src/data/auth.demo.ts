// Demonstração: entra direto como noivo, sem Google. Só com `--mode demo`.
import type { Papel, Sessao } from './auth'

const sessao: Sessao = { estado: 'logado', email: 'noivo@exemplo.com', papel: 'noivo' }
export const usarSessao = (): Sessao => sessao
export const usarPapel = (): 'carregando' | Papel | null => 'noivo'
export const entrarComGoogle = async (): Promise<string | null> => null
export const sair = async (): Promise<void> => {}
