/** Rejeita com Error('prazo') se a operação não terminar no tempo dado. */
export function comPrazo<T>(p: PromiseLike<T>, ms = 20_000): Promise<T> {
  return new Promise<T>((ok, falha) => {
    const t = setTimeout(() => falha(new Error('prazo')), ms)
    Promise.resolve(p).then(
      (v) => {
        clearTimeout(t)
        ok(v)
      },
      (e) => {
        clearTimeout(t)
        falha(e)
      },
    )
  })
}

export const SEM_RESPOSTA = 'Sem resposta do servidor. Verifique a internet e tente de novo.'
