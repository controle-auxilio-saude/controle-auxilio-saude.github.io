import { describe, expect, it } from 'vitest'
import { AJUDA_SENHA, emailValido, forcaSenha, validarSenha } from './senha'

describe('regras da senha (iguais às do Supabase: 10+, minúscula, maiúscula e número)', () => {
  it('mínimo de 10 caracteres', () => {
    expect(validarSenha('Abc123')).toMatch(/10/)
    expect(validarSenha('Abcdef123')).toMatch(/10/) // 9 caracteres
    expect(validarSenha('Abcdefg123')).toBeNull() // 10
  })
  it('exige minúscula, maiúscula e número', () => {
    expect(validarSenha('ABCDEFG123')).toMatch(/minúscula/)
    expect(validarSenha('abcdefg123')).toMatch(/maiúscula/)
    expect(validarSenha('Abcdefghij')).toMatch(/número/)
  })
  it('letra acentuada não conta como letra (o Supabase confere a–z e A–Z)', () => {
    expect(validarSenha('ÁÉÍÓÚçãõ12')).toMatch(/minúscula/)
  })
  it('senhas usadas nos testes continuam válidas', () => {
    for (const s of ['SenhaE2e123', 'SenhaTeste123', 'NovaSenha456']) expect(validarSenha(s), s).toBeNull()
  })
  it('indicador de força', () => {
    expect(forcaSenha('').nota).toBe(0)
    expect(forcaSenha('senha123').rotulo).toBe('Fraca')
    expect(forcaSenha('Abcdefg123').rotulo).toBe('Razoável')
    expect(forcaSenha('Abcdefg123456789').rotulo).toBe('Boa')
    expect(forcaSenha('Abcdefg123456789!').rotulo).toBe('Forte')
  })
  it('texto de ajuda', () => {
    expect(AJUDA_SENHA).toContain('10')
  })
  it('e-mail', () => {
    expect(emailValido('a@b.com')).toBe(true)
    expect(emailValido('a@b')).toBe(false)
  })
})
