import type { EstadoAtual, Operacao } from '../../src/domain/importacao'

type Doc = Record<string, unknown>

/** Guarda os documentos por caminho, como o Firestore, para testar rodadas de importação. */
export class Banco {
  docs = new Map<string, Doc>()

  static de(estado: EstadoAtual): Banco {
    const b = new Banco()
    for (const f of estado.familias) {
      const { pessoas, token, ...resto } = f
      b.docs.set(`familias/${token}`, { ...resto })
      for (const p of pessoas) {
        const { token: _t, ...dados } = p
        b.docs.set(`familias/${token}/pessoas/${p.codigo}`, { ...dados })
      }
    }
    for (const [k, v] of Object.entries(estado.privado)) b.docs.set(`privado/${k}`, { ...v })
    for (const [k, v] of Object.entries(estado.ingressos)) b.docs.set(`ingressos/${k}`, { ...v })
    if (estado.config) b.docs.set('config/publico', { ...estado.config })
    return b
  }

  aplicar(ops: Operacao[]) {
    for (const op of ops) {
      if (op.excluir) {
        this.docs.delete(op.caminho)
        continue
      }
      const atual = { ...(this.docs.get(op.caminho) ?? {}), ...op.dados }
      for (const c of op.apagarCampos ?? []) delete atual[c]
      this.docs.set(op.caminho, atual)
    }
  }

  paraEstado(): EstadoAtual {
    const familias: EstadoAtual['familias'] = []
    const privado: EstadoAtual['privado'] = {}
    const ingressos: EstadoAtual['ingressos'] = {}
    let config: EstadoAtual['config'] = null
    for (const [caminho, d] of this.docs) {
      const p = caminho.split('/')
      if (p[0] === 'familias' && p.length === 2) {
        familias.push({ ...(d as any), token: p[1], pessoas: [] })
      } else if (p[0] === 'privado') privado[p[1]] = d as any
      else if (p[0] === 'ingressos') ingressos[p[1]] = d as any
      else if (caminho === 'config/publico') config = d as any
    }
    for (const [caminho, d] of this.docs) {
      const p = caminho.split('/')
      if (p[0] === 'familias' && p.length === 4) {
        familias.find((f) => f.token === p[1])!.pessoas.push({ ...(d as any), codigo: p[3], token: p[1] })
      }
    }
    return { familias, privado, ingressos, config }
  }
}
