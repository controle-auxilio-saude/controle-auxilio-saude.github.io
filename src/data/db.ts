import Dexie, { type Table } from 'dexie'
import type { Anexo, Configuracoes, Dependente, Despesa, Limite, LimiteAdicional, ModeloMapeamento, Perfil, Recebimento, Titular } from '@/domain/tipos'

/**
 * Cache offline (IndexedDB via Dexie). Um banco por usuário, apagado no "Sair".
 * _dirty: carimbo da última alteração local ainda não enviada (0 = sincronizado).
 */
export type Local<T> = T & { _dirty?: number }
/** O arquivo fica em `dados` (ArrayBuffer): o Safari/iPhone recusa guardar Blob/File no IndexedDB. `blob` é legado. */
export type AnexoLocal = Local<Anexo> & { dados?: ArrayBuffer; blob?: Blob; _upload?: number }

export const TABELAS_SYNC = ['titulares', 'dependentes', 'limites', 'limites_adicionais', 'configuracoes', 'modelos_mapeamento', 'despesas', 'anexos', 'recebimentos'] as const
export type TabelaSync = (typeof TABELAS_SYNC)[number]

export class BancoLocal extends Dexie {
  titulares!: Table<Local<Titular>, string>
  dependentes!: Table<Local<Dependente>, string>
  despesas!: Table<Local<Despesa>, string>
  anexos!: Table<AnexoLocal, string>
  limites!: Table<Local<Limite>, string>
  limites_adicionais!: Table<Local<LimiteAdicional>, string>
  configuracoes!: Table<Local<Configuracoes>, string>
  modelos_mapeamento!: Table<Local<ModeloMapeamento>, string>
  recebimentos!: Table<Local<Recebimento>, string>
  perfil!: Table<Perfil, string>
  meta!: Table<{ chave: string; valor: string }, string>

  constructor(userId: string) {
    super(`auxilio-saude-${userId}`)
    this.version(1).stores({
      titulares: 'id, _dirty',
      dependentes: 'id, _dirty',
      despesas: 'id, competencia, data_despesa, categoria, beneficiario_id, status, _dirty',
      anexos: 'id, despesa_id, _dirty',
      limites: 'id, _dirty',
      limites_adicionais: 'id, ano, _dirty',
      configuracoes: 'id, _dirty',
      modelos_mapeamento: 'id, _dirty',
      perfil: 'id',
      meta: 'chave',
    })
    this.version(2).stores({ recebimentos: 'id, data_recebimento, _dirty' })
    // D-035: vários titulares. Linhas já enviadas à nuvem deixam de ser "padrão deste aparelho",
    // senão a chegada de outro titular faria o aparelho descartar o titular principal.
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        for (const t of ['titulares', 'configuracoes', 'limites']) {
          await tx.table(t).toCollection().modify((r: { _padrao?: number; _dirty?: number }) => {
            if (r._padrao && !r._dirty) r._padrao = 0
          })
        }
        // A versão anterior apagava o titular principal da cópia local ao receber um segundo titular.
        // Sem o cursor, a próxima sincronização baixa todos os titulares de novo.
        await tx.table('meta').delete('pull:titulares')
      })
  }
}

let atual: BancoLocal | null = null
let usuarioAtual: string | null = null

export function abrirBanco(userId: string): BancoLocal {
  if (atual && usuarioAtual === userId) return atual
  atual?.close()
  atual = new BancoLocal(userId)
  usuarioAtual = userId
  return atual
}

export function banco(): BancoLocal {
  if (!atual) throw new Error('Banco local não aberto (usuário não autenticado).')
  return atual
}

export const usuarioDoBanco = (): string => {
  if (!usuarioAtual) throw new Error('Sem usuário')
  return usuarioAtual
}

export async function apagarBancoLocal(): Promise<void> {
  if (!atual) return
  const nome = atual.name
  atual.close()
  atual = null
  usuarioAtual = null
  await Dexie.delete(nome)
}
