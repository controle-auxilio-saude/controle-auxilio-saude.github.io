import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CATEGORIAS, LEGENDA_MATRIZ, SUBCATEGORIAS, codigosCondicao, getSubcategoria, subcategoriasDa } from './categorias'
import { montarChecklist } from './checklist'

const MATRIZ = readFileSync(resolve(__dirname, '../../docs/fontes/matriz-comprovacao-documental.md'), 'utf8')

/** Lê a tabela Markdown da matriz: linhas "| a | b | c | d | e |" depois do cabeçalho. */
function linhasDaMatriz(): string[][] {
  const tabela = MATRIZ.split('## Tabela')[1].split('##')[0]
  return tabela
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .slice(2) // cabeçalho + separador
    .map((l) => l.slice(1, -1).split('|').map((c) => c.trim()))
}

describe('categorias.ts × Matriz de Comprovação Documental', () => {
  const linhas = linhasDaMatriz()

  it('tem exatamente uma subcategoria por linha da matriz', () => {
    expect(linhas.length).toBe(42)
    expect(SUBCATEGORIAS.length).toBe(linhas.length)
    expect(new Set(SUBCATEGORIAS.map((s) => s.id)).size).toBe(SUBCATEGORIAS.length)
  })

  it.each(linhasDaMatriz().map((l) => [l[0], l] as const))('"%s" é transcrição literal da matriz', (despesa, linha) => {
    const s = SUBCATEGORIAS.find((x) => x.despesa === despesa)
    expect(s, `linha da matriz sem subcategoria: ${despesa}`).toBeDefined()
    expect([s!.despesa, s!.documentoDespesa, s!.comprovantePagamento, s!.documentoTecnico, s!.condicoes]).toEqual(linha)
  })

  it('a legenda P1/P2/E1/E2 é literal', () => {
    for (const [cod, texto] of Object.entries(LEGENDA_MATRIZ)) {
      expect(MATRIZ).toContain(`**${cod}** – ${texto}`)
    }
  })

  it('toda categoria tem ao menos uma subcategoria e toda subcategoria tem categoria válida', () => {
    for (const c of CATEGORIAS) expect(subcategoriasDa(c.id).length, c.id).toBeGreaterThan(0)
    const ids = new Set(CATEGORIAS.map((c) => c.id))
    for (const s of SUBCATEGORIAS) expect(ids.has(s.categoria), s.id).toBe(true)
  })

  it('validade de prescrição de 12 meses só onde a matriz diz "com até 12 meses"', () => {
    for (const s of SUBCATEGORIAS) {
      expect(s.validadePrescricaoMeses === 12, s.id).toBe(s.documentoTecnico.includes('com até 12 meses'))
    }
  })

  it('CREF só no personal trainer', () => {
    expect(SUBCATEGORIAS.filter((s) => s.exigeCref).map((s) => s.id)).toEqual(['personal-trainer'])
  })

  it('extrai E1/E2 da coluna de condições', () => {
    expect(codigosCondicao(getSubcategoria('consultas'))).toEqual(['E1', 'E2'])
    expect(codigosCondicao(getSubcategoria('programas-bem-estar'))).toEqual(['E1'])
    expect(codigosCondicao(getSubcategoria('academias'))).toEqual([])
    expect(codigosCondicao(getSubcategoria('exterior'))).toEqual(['E1', 'E2'])
  })
})

describe('montarChecklist', () => {
  it('consulta com prestador PF exige E2 e não mostra E1', () => {
    const ids = montarChecklist('consultas', { prestador: 'PF' }).map((i) => i.id)
    expect(ids).toEqual(['doc-despesa', 'pag-p1', 'cond-e2'])
  })

  it('medicamento de uso contínuo exige prescrição com até 12 meses', () => {
    const itens = montarChecklist('medicamento-uso-continuo')
    expect(itens.find((i) => i.id === 'doc-tecnico')?.texto).toContain('com até 12 meses')
    expect(itens.find((i) => i.id === 'cond-especifica')?.texto).toContain('registrado ou autorizado')
  })

  it('vacina traz a recomendação do comprovante de vacinação (divergência)', () => {
    const itens = montarChecklist('vacinas')
    expect(itens.some((i) => i.id === 'doc-tecnico')).toBe(false)
    expect(itens.find((i) => i.id === 'div-vacina-comprovante')?.nivel).toBe('recomendado')
  })

  it('armação traz o aviso de compra junto com as lentes', () => {
    expect(montarChecklist('armacao').some((i) => i.id === 'div-armacao-com-lentes')).toBe(true)
  })

  it('despesa no exterior acrescenta tradução simples e câmbio BCB', () => {
    const itens = montarChecklist('consultas', { exterior: true })
    expect(itens.find((i) => i.id === 'ext-doc')?.texto).toContain('tradução simples')
    expect(itens.find((i) => i.id === 'div-exterior-cambio')?.texto).toContain('BCB')
  })

  it('plano de saúde usa P2 e dispensa documento técnico', () => {
    expect(montarChecklist('plano-saude-odonto').map((i) => i.id)).toEqual(['doc-despesa', 'pag-p2'])
  })

  it('personal trainer exige CREF', () => {
    expect(montarChecklist('personal-trainer').find((i) => i.id === 'cond-especifica')?.texto).toContain('CREF')
  })
})
