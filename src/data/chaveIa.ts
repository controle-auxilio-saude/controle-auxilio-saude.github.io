import { useLiveQuery } from 'dexie-react-hooks'
import { banco } from './db'

/**
 * Chave da API da Anthropic (modo IA opcional): fica SÓ neste aparelho, na tabela `meta` do banco
 * local, que não sincroniza com o servidor (src/data/sync.ts só envia TABELAS_SYNC). O banco local é
 * apagado no "Sair" e na exclusão da conta (apagarBancoLocal), e a chave vai junto.
 */
const CHAVE = 'chaveIa'

export async function lerChaveIa(): Promise<string> {
  return (await banco().meta.get(CHAVE))?.valor ?? ''
}

export async function salvarChaveIa(valor: string): Promise<void> {
  const v = valor.trim()
  if (v) await banco().meta.put({ chave: CHAVE, valor: v })
  else await banco().meta.delete(CHAVE)
}

export const useChaveIa = (): string => useLiveQuery(lerChaveIa, []) ?? ''

/**
 * Dado antigo: versões anteriores guardavam a chave em configuracoes.preferencias. Se este aparelho
 * ainda a tiver, move para o local seguro e tira da configuração (o próximo envio limpa o servidor).
 */
export async function migrarChaveIaAntiga(): Promise<void> {
  const db = banco()
  for (const c of await db.configuracoes.toArray()) {
    const prefs = (c.preferencias ?? {}) as Record<string, unknown>
    if (!('chaveIa' in prefs)) continue
    const antiga = typeof prefs.chaveIa === 'string' ? prefs.chaveIa : ''
    if (antiga && !(await lerChaveIa())) await salvarChaveIa(antiga)
    const { chaveIa: _remover, ...resto } = prefs
    void _remover
    await db.configuracoes.put({ ...c, preferencias: resto, _dirty: Date.now() })
  }
}
