import { describe, expect, it } from 'vitest'
import { avisosDaPergunta, PERGUNTAS_RAPIDAS } from './avisos'
import { carregarIndice, responder } from './busca'
import json from './indice.json'

const indice = carregarIndice((json as { indice: unknown }).indice)
const trechos = (json as { trechos: Array<{ id: string; texto: string }> }).trechos

describe('índice das normas', () => {
  it('cobre os 9 documentos e usa só a redação da IN 345 nos §§ duplicados', () => {
    expect(new Set(trechos.map((t) => t.id.split('#')[0])).size).toBe(9)
    const art10 = trechos.find((t) => t.id.endsWith('#art-10'))!.texto
    expect(art10).not.toContain('O ato de que trata o caput deverá estabelecer, de forma expressa')
    expect(art10).toContain('estabelecerá o valor do limite mensal e a data de início')
    expect((art10.match(/§ 2º/g) ?? []).length).toBe(1)
  })
  it('cada linha da Matriz vira um trecho', () => {
    expect(trechos.filter((t) => t.id.startsWith('matriz-comprovacao-documental#linha-'))).toHaveLength(42)
  })
})

describe('tira-dúvidas', () => {
  it.each(PERGUNTAS_RAPIDAS.map((p) => [p.rotulo, p.consulta]))('pergunta rápida "%s" responde com citação', (_r, consulta) => {
    const r = responder(indice, consulta, 6, false)
    expect(r.resultados.length).toBeGreaterThan(0)
    expect(r.resultados[0].doc).toBeTruthy()
    expect(r.resultados[0].secao).toBeTruthy()
  })

  it('limite mensal traz o art. 10 da IN entre os primeiros', () => {
    const r = responder(indice, 'Qual o limite mensal?')
    expect(r.consta).toBe(true)
    expect(r.resultados.slice(0, 3).some((x) => x.id === 'in-334-2026-texto-integral#art-10')).toBe(true)
  })

  it('quem pode ser dependente traz o art. 5º', () => {
    const r = responder(indice, 'Quem pode ser dependente?')
    expect(r.consta).toBe(true)
    expect(r.resultados.slice(0, 5).some((x) => x.id === 'in-334-2026-texto-integral#art-5')).toBe(true)
  })

  it('academia e fases do reembolso constam', () => {
    expect(responder(indice, 'Academia é reembolsável?').consta).toBe(true)
    expect(responder(indice, 'O que significa Recepcionado?').resultados[0].doc).toBe('comunicado-fases-reembolso')
  })

  it.each(['Qual o prazo para recorrer da glosa?', 'Posso pedir reembolso de cirurgia de catarata no SUS com prazo de 30 dias para recorrer?', 'Como funciona o auxílio-creche?'])('"%s" → não consta', (pergunta) => {
    expect(responder(indice, pergunta).consta).toBe(false)
  })

  it('avisos fixos por tema', () => {
    expect(avisosDaPergunta('Qual o limite mensal?').map((a) => a.id)).toContain('limite')
    expect(avisosDaPergunta('Posso acumular com o per capita do PF Saúde?').map((a) => a.id)).toContain('per-capita')
    expect(avisosDaPergunta('Meus avós podem ser dependentes?').map((a) => a.id)).toContain('dependentes')
    expect(avisosDaPergunta('Incide imposto de renda?').map((a) => a.id)).toContain('data-inicial-ir')
  })
})
