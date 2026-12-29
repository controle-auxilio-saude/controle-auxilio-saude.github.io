import { ordenarTitulares } from '@/domain/titulares'
import type { Titular } from '@/domain/tipos'
import { banco, TABELAS_SYNC, usuarioDoBanco } from './db'
import { agendarSync } from './sync'

/** Backup em .json com todas as tabelas do usuário. Os arquivos anexados não entram (use o ZIP). */
export async function gerarBackup(): Promise<Blob> {
  const db = banco()
  const dados: Record<string, unknown[]> = {}
  for (const t of TABELAS_SYNC) {
    dados[t] = (await db.table(t).toArray()).map(({ _dirty, _upload, blob, dados, ...resto }) => (void _dirty, void _upload, void blob, void dados, resto))
  }
  const conteudo = { app: 'controle-despesas-auxilio-saude', versao: 1, gerado_em: new Date().toISOString(), dados }
  return new Blob([JSON.stringify(conteudo, null, 2)], { type: 'application/json' })
}

export interface ResultadoRestauracao { linhas: number }

/** Restaura um backup: as linhas passam a pertencer ao usuário atual e são sincronizadas. */
export async function restaurarBackup(arquivo: File): Promise<ResultadoRestauracao> {
  const json = JSON.parse(await arquivo.text()) as { app?: string; versao?: number; dados?: Record<string, Array<Record<string, unknown>>> }
  if (json.app !== 'controle-despesas-auxilio-saude' || !json.dados) throw new Error('Arquivo de backup inválido.')
  const db = banco()
  const uid = usuarioDoBanco()
  const marca = Date.now()
  let linhas = 0
  const trocaTitular = new Map<string, string>()
  await db.transaction('rw', TABELAS_SYNC.map((t) => db.table(t)), async () => {
    for (const t of TABELAS_SYNC) {
      const lista = json.dados?.[t] ?? []
      // configurações são únicas por usuário: substitui a atual
      if (t === 'configuracoes' && lista.length) {
        const atuais = await db.table(t).toArray()
        lista[0] = { ...lista[0], id: atuais[0]?.id ?? lista[0].id }
        lista.splice(1)
      }
      // titulares (D-035): o principal do backup vira o principal atual; os demais entram como estão
      if (t === 'titulares' && lista.length) {
        const doBackup = ordenarTitulares(lista as unknown as Titular[])
        const atual = ordenarTitulares(await db.titulares.toArray())[0]
        if (atual && doBackup[0] && doBackup[0].id !== atual.id) {
          trocaTitular.set(doBackup[0].id, atual.id)
          const i = lista.findIndex((l) => l.id === doBackup[0].id)
          lista[i] = { ...lista[i], id: atual.id, ordem: 0 }
        }
      }
      if (t !== 'titulares' && trocaTitular.size) {
        for (const l of lista) if (typeof l.titular_id === 'string' && trocaTitular.has(l.titular_id)) l.titular_id = trocaTitular.get(l.titular_id)
      }
      const anexosSemArquivo = t === 'anexos' ? lista.filter((a) => String(a.storage_path ?? '').startsWith(`${uid}/`)) : lista
      for (const l of anexosSemArquivo) {
        // backup antigo pode trazer a chave da API em preferencias: nunca restaura segredo
        if (t === 'configuracoes' && l.preferencias && typeof l.preferencias === 'object') {
          const { chaveIa: _remover, ...prefs } = l.preferencias as Record<string, unknown>
          void _remover
          l.preferencias = prefs
        }
        await db.table(t).put({ ...l, user_id: uid, _dirty: marca })
        linhas++
      }
    }
  })
  agendarSync(0)
  return { linhas }
}
