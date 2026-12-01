/** Regras da senha do cadastro: mínimo de 8 caracteres, com letra e número (também exigido no Supabase). */
export function validarSenha(senha: string): string | null {
  if (senha.length < 8) return 'Use pelo menos 8 caracteres.'
  if (!/[A-Za-zÀ-ÿ]/.test(senha)) return 'Inclua pelo menos uma letra.'
  if (!/\d/.test(senha)) return 'Inclua pelo menos um número.'
  return null
}

/** Força de 0 a 4 para o indicador visual. */
export function forcaSenha(senha: string): { nota: 0 | 1 | 2 | 3 | 4; rotulo: string } {
  if (!senha) return { nota: 0, rotulo: '' }
  let n = 0
  if (senha.length >= 8) n++
  if (senha.length >= 12) n++
  if (/[a-z]/.test(senha) && /[A-Z]/.test(senha)) n++
  if (/\d/.test(senha) && /[^A-Za-z0-9]/.test(senha)) n++
  if (validarSenha(senha)) n = Math.min(n, 1)
  const nota = Math.max(1, Math.min(4, n)) as 1 | 2 | 3 | 4
  return { nota, rotulo: ['', 'Fraca', 'Razoável', 'Boa', 'Forte'][nota] }
}

export const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
