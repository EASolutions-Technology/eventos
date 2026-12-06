/** Falha ao gravar uma resposta do convidado. */
export class FalhaSalvar extends Error {
  constructor(public motivo: 'encerrado' | 'invalido' | 'sem-internet') {
    super(motivo)
  }
}
