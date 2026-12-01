import { describe, expect, it } from 'vitest'
import { emailValido, forcaSenha, validarSenha } from './senha'

describe('regras da senha', () => {
  it('mínimo 8, com letra e número', () => {
    expect(validarSenha('abc123')).toMatch(/8/)
    expect(validarSenha('abcdefgh')).toMatch(/número/)
    expect(validarSenha('12345678')).toMatch(/letra/)
    expect(validarSenha('senha123')).toBeNull()
  })
  it('indicador de força', () => {
    expect(forcaSenha('abc').nota).toBe(1)
    expect(forcaSenha('Senha123!longa').nota).toBe(4)
  })
  it('e-mail', () => {
    expect(emailValido('a@b.com')).toBe(true)
    expect(emailValido('a@b')).toBe(false)
  })
})
