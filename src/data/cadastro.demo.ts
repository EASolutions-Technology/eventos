// Demonstração do cadastro: a família de exemplo é lida, mas nada é gravado.
import { pessoasDemo, TOKEN_DEMO } from './convidado.demo'
import type { FamiliaEditavel } from '../domain/cadastro'
import type { FamiliaParaEditar } from './cadastro'

export type { FamiliaParaEditar } from './cadastro'

export async function carregarFamilia(token: string): Promise<FamiliaParaEditar | null> {
  if (token !== TOKEN_DEMO) return null
  return {
    token,
    codigo: 'F001',
    ingressoId: 'demo',
    nome: 'Família Exemplo',
    telefone: '(14) 99999-0000',
    convidadoDe: 'Alisson',
    pessoas: pessoasDemo() as FamiliaParaEditar['pessoas'],
  }
}

export async function salvarNovaFamilia(_f: FamiliaEditavel): Promise<void> {
  await new Promise((r) => setTimeout(r, 300))
}

export async function salvarEdicaoFamilia(_atual: FamiliaParaEditar, _f: FamiliaEditavel): Promise<void> {
  await new Promise((r) => setTimeout(r, 300))
}

export class FamiliaJaEntrou extends Error {}

export async function apagarFamilia(_atual: FamiliaParaEditar): Promise<void> {
  await new Promise((r) => setTimeout(r, 300))
}
