/**
 * Regras da senha — iguais às do Supabase Auth (supabase/config.jsonc):
 * minimum_password_length = 10 e password_requirements = "lower_upper_letters_digits"
 * (o Supabase confere letras ASCII: a–z, A–Z, e dígitos 0–9).
 */
export const MINIMO_SENHA = 10
export const AJUDA_SENHA = `Mínimo de ${MINIMO_SENHA} caracteres, com letra minúscula, letra maiúscula e número.`

export function validarSenha(senha: string): string | null {
  if (senha.length < MINIMO_SENHA) return `Use pelo menos ${MINIMO_SENHA} caracteres.`
  if (!/[a-z]/.test(senha)) return 'Inclua pelo menos uma letra minúscula (a–z).'
  if (!/[A-Z]/.test(senha)) return 'Inclua pelo menos uma letra maiúscula (A–Z).'
  if (!/[0-9]/.test(senha)) return 'Inclua pelo menos um número.'
  return null
}

/** Força de 0 a 4 para o indicador visual. Senha fora das regras é sempre "Fraca". */
export function forcaSenha(senha: string): { nota: 0 | 1 | 2 | 3 | 4; rotulo: string } {
  if (!senha) return { nota: 0, rotulo: '' }
  if (validarSenha(senha)) return { nota: 1, rotulo: 'Fraca' }
  let n = 2 // cumpre as regras
  if (senha.length >= 14) n++
  if (/[^A-Za-z0-9]/.test(senha)) n++
  const nota = Math.min(4, n) as 2 | 3 | 4
  return { nota, rotulo: ['', 'Fraca', 'Razoável', 'Boa', 'Forte'][nota] }
}

export const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
