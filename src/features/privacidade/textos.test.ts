import { describe, expect, it } from 'vitest'
import { aceitouPoliticaAtual, TEXTO_CONSENTIMENTO_DADOS, TEXTO_CONSENTIMENTO_TRANSFERENCIA, VERSAO_POLITICA } from './textos'

describe('consentimento e versão da política', () => {
  it('só considera aceita a versão atual', () => {
    expect(aceitouPoliticaAtual({ versao_politica: VERSAO_POLITICA })).toBe(true)
    expect(aceitouPoliticaAtual({ versao_politica: '2026-01-01' })).toBe(false)
    expect(aceitouPoliticaAtual({ consentimento_lgpd: true })).toBe(false) // contas antigas: pedem o aceite de novo
    expect(aceitouPoliticaAtual(undefined)).toBe(false)
  })
  it('os textos cobrem dados de saúde, dependentes menores e a transferência para os EUA', () => {
    expect(TEXTO_CONSENTIMENTO_DADOS).toMatch(/dados de saúde/)
    expect(TEXTO_CONSENTIMENTO_DADOS).toMatch(/crianças e adolescentes/)
    expect(TEXTO_CONSENTIMENTO_TRANSFERENCIA).toMatch(/Estados Unidos/)
  })
})
