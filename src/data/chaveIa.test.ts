import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { abrirBanco, apagarBancoLocal, banco, TABELAS_SYNC } from './db'
import { lerChaveIa, migrarChaveIaAntiga, salvarChaveIa } from './chaveIa'
import { paraServidor } from './sync'

const CHAVE = 'sk-ant-teste-0000000000'

describe('chave da API da Anthropic fica só no aparelho', () => {
  it('o payload do sync nunca contém chaveIa (nem vinda de dado antigo)', () => {
    const linha = { id: 'c1', user_id: 'u1', data_inicial: null, ano_base_ir: 2026, irpf: {}, preferencias: { tema: 'escuro', iaAtiva: true, chaveIa: CHAVE }, _dirty: 1, updated_at: 'x' }
    const enviado = paraServidor('configuracoes', linha)
    expect(JSON.stringify(enviado)).not.toContain('chaveIa')
    expect(JSON.stringify(enviado)).not.toContain(CHAVE)
    expect(enviado.preferencias).toEqual({ tema: 'escuro', iaAtiva: true })
    expect(enviado).not.toHaveProperty('_dirty')
    expect(enviado).not.toHaveProperty('updated_at')
  })

  it('a tabela onde a chave fica não está entre as sincronizadas', () => {
    expect(TABELAS_SYNC as readonly string[]).not.toContain('meta')
  })

  it('migra a chave antiga para o aparelho, tira da configuração e some ao sair', async () => {
    abrirBanco('u-teste-chave')
    await banco().configuracoes.put({ id: 'c1', user_id: 'u-teste-chave', data_inicial: null, ano_base_ir: 2026, irpf: {}, preferencias: { iaAtiva: true, chaveIa: CHAVE } as never, _dirty: 0 })
    await migrarChaveIaAntiga()
    expect(await lerChaveIa()).toBe(CHAVE)
    const cfg = await banco().configuracoes.get('c1')
    expect(cfg?.preferencias).toEqual({ iaAtiva: true })
    expect(cfg?._dirty).toBeGreaterThan(0) // o próximo envio limpa o servidor
    expect(JSON.stringify(paraServidor('configuracoes', cfg as never))).not.toContain(CHAVE)

    await salvarChaveIa('')
    expect(await lerChaveIa()).toBe('')
    await salvarChaveIa(CHAVE)
    await apagarBancoLocal() // "Sair" e "Excluir conta" chamam isto
    abrirBanco('u-teste-chave')
    expect(await lerChaveIa()).toBe('')
    await apagarBancoLocal()
  })
})
