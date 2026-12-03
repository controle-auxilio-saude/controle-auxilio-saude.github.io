/** Validação de CPF, CNPJ e data de nascimento (dígitos verificadores da Receita Federal). */

export const soDigitos = (s: string | null | undefined): string => (s ?? '').replace(/\D/g, '')

/** CPF: 11 dígitos, não todos iguais, com os 2 dígitos verificadores corretos. */
export function cpfValido(valor: string | null | undefined): boolean {
  const d = soDigitos(valor)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const dv = (n: number) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i)
    const r = (soma * 10) % 11
    return r === 10 ? 0 : r
  }
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10])
}

/** CNPJ: 14 dígitos, não todos iguais, com os 2 dígitos verificadores corretos. */
export function cnpjValido(valor: string | null | undefined): boolean {
  const d = soDigitos(valor)
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false
  const dv = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    const soma = pesos.reduce((acc, p, i) => acc + p * Number(d[i]), 0)
    const r = soma % 11
    return r < 2 ? 0 : 11 - r
  }
  return dv(12) === Number(d[12]) && dv(13) === Number(d[13])
}

export function formatarCpf(valor: string): string {
  const d = soDigitos(valor).slice(0, 11)
  return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2')
}

export function formatarCnpj(valor: string): string {
  const d = soDigitos(valor).slice(0, 14)
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2')
}

/** Máscara para campo que aceita CPF ou CNPJ (decide pela quantidade de dígitos). */
export const formatarCpfCnpj = (valor: string): string => (soDigitos(valor).length <= 11 ? formatarCpf(valor) : formatarCnpj(valor))

/** Mensagem de erro do CPF, ou null se vazio (campo opcional) ou válido. */
export function erroCpf(valor: string | null | undefined): string | null {
  if (!soDigitos(valor)) return null
  if (soDigitos(valor).length !== 11) return 'O CPF tem 11 números.'
  return cpfValido(valor) ? null : 'CPF inválido: confira os números.'
}

export function erroCnpj(valor: string | null | undefined): string | null {
  if (!soDigitos(valor)) return null
  if (soDigitos(valor).length !== 14) return 'O CNPJ tem 14 números.'
  return cnpjValido(valor) ? null : 'CNPJ inválido: confira os números.'
}

/** Prestador: aceita CPF (11 dígitos) ou CNPJ (14 dígitos) válidos. Vazio é permitido. */
export function erroCpfCnpj(valor: string | null | undefined): string | null {
  const n = soDigitos(valor).length
  if (!n) return null
  if (n === 11) return cpfValido(valor) ? null : 'CPF inválido: confira os números.'
  if (n === 14) return cnpjValido(valor) ? null : 'CNPJ inválido: confira os números.'
  return 'Informe um CPF (11 números) ou CNPJ (14 números).'
}

export const ANO_MINIMO_NASCIMENTO = 1900

/** Data de nascimento: precisa existir no calendário, não pode ser futura nem anterior a 1900. Vazio é permitido. */
export function erroDataNascimento(iso: string | null | undefined, hojeISO: string): string | null {
  if (!iso) return null
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return 'Data de nascimento inválida.'
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const d = new Date(Date.UTC(ano, mes - 1, dia))
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return 'Essa data não existe no calendário.'
  if (ano < ANO_MINIMO_NASCIMENTO) return `Data de nascimento anterior a ${ANO_MINIMO_NASCIMENTO}: confira o ano.`
  if (iso > hojeISO) return 'A data de nascimento não pode ser no futuro.'
  return null
}
