import { describe, expect, it } from 'vitest'
import { cnpjValido, cpfValido, erroCnpj, erroCpf, erroCpfCnpj, erroDataNascimento, formatarCnpj, formatarCpf, formatarCpfCnpj } from './documentos'

// números de exemplo públicos, com dígitos verificadores corretos
const CPF_OK = '529.982.247-25'
const CNPJ_OK = '11.222.333/0001-81'

describe('CPF', () => {
  it('aceita CPF com dígitos verificadores corretos, com ou sem pontuação', () => {
    expect(cpfValido(CPF_OK)).toBe(true)
    expect(cpfValido('52998224725')).toBe(true)
    expect(cpfValido('123.456.789-09')).toBe(true)
  })
  it('recusa CPF que não existe', () => {
    expect(cpfValido('123.456.789-00')).toBe(false) // dígito verificador errado
    expect(cpfValido('529.982.247-26')).toBe(false)
    expect(cpfValido('111.111.111-11')).toBe(false) // todos iguais
    expect(cpfValido('000.000.000-00')).toBe(false)
    expect(cpfValido('1234567890')).toBe(false) // 10 dígitos
  })
  it('mensagens', () => {
    expect(erroCpf('')).toBeNull() // opcional
    expect(erroCpf(CPF_OK)).toBeNull()
    expect(erroCpf('123.456')).toMatch(/11 números/)
    expect(erroCpf('123.456.789-00')).toMatch(/inválido/)
  })
  it('máscara', () => {
    expect(formatarCpf('52998224725')).toBe('529.982.247-25')
    expect(formatarCpf('5299')).toBe('529.9')
  })
})

describe('CNPJ', () => {
  it('aceita CNPJ válido e recusa o que não existe', () => {
    expect(cnpjValido(CNPJ_OK)).toBe(true)
    expect(cnpjValido('11222333000181')).toBe(true)
    expect(cnpjValido('11.222.333/0001-80')).toBe(false)
    expect(cnpjValido('00.000.000/0001-01')).toBe(false)
    expect(cnpjValido('11.111.111/1111-11')).toBe(false)
  })
  it('mensagens e máscara', () => {
    expect(erroCnpj('')).toBeNull()
    expect(erroCnpj('11.222.333/0001-80')).toMatch(/inválido/)
    expect(formatarCnpj('11222333000181')).toBe('11.222.333/0001-81')
  })
})

describe('CPF ou CNPJ do prestador', () => {
  it('decide pelo número de dígitos', () => {
    expect(erroCpfCnpj(CPF_OK)).toBeNull()
    expect(erroCpfCnpj(CNPJ_OK)).toBeNull()
    expect(erroCpfCnpj(null)).toBeNull()
    expect(erroCpfCnpj('123.456.789-00')).toMatch(/CPF inválido/)
    expect(erroCpfCnpj('11.222.333/0001-80')).toMatch(/CNPJ inválido/)
    expect(erroCpfCnpj('12345')).toMatch(/11 números.*14 números/)
    expect(formatarCpfCnpj('52998224725')).toBe(CPF_OK)
    expect(formatarCpfCnpj('11222333000181')).toBe(CNPJ_OK)
  })
})

describe('data de nascimento', () => {
  const hoje = '2026-12-03'
  it('aceita datas reais e não futuras', () => {
    expect(erroDataNascimento('2010-05-10', hoje)).toBeNull()
    expect(erroDataNascimento('2024-02-29', hoje)).toBeNull() // ano bissexto
    expect(erroDataNascimento(hoje, hoje)).toBeNull()
    expect(erroDataNascimento(null, hoje)).toBeNull() // opcional
  })
  it('recusa datas que não existem, futuras ou antigas demais', () => {
    expect(erroDataNascimento('2023-02-29', hoje)).toMatch(/não existe/)
    expect(erroDataNascimento('2010-04-31', hoje)).toMatch(/não existe/)
    expect(erroDataNascimento('2010-13-01', hoje)).toMatch(/não existe/)
    expect(erroDataNascimento('2026-12-04', hoje)).toMatch(/futuro/)
    expect(erroDataNascimento('1899-12-31', hoje)).toMatch(/1900/)
    expect(erroDataNascimento('0202-01-01', hoje)).toMatch(/1900/)
    expect(erroDataNascimento('10/05/2010', hoje)).toMatch(/inválida/)
  })
})
