import { competenciaDe } from '@/domain/datas'
import { novaDespesa } from '@/domain/fabrica'
import type { Dependente, Despesa } from '@/domain/tipos'
import { banco, usuarioDoBanco } from './db'
import { excluir, salvarVarios } from './repositorio'

/** Dados de demonstração 100% fictícios (nomes, CNPJs e valores inventados). */
export const MARCA_DEMO = '[DEMO]'

export async function carregarDemo(ano: number): Promise<number> {
  const uid = usuarioDoBanco()
  const filho: Dependente = { id: crypto.randomUUID(), user_id: uid, nome: `${MARCA_DEMO} Filho Exemplo`, cpf: '000.000.000-00', data_nascimento: `${ano - 10}-05-10`, tipo: 'filho', invalido_pcd: false, estudante: false, observacoes: MARCA_DEMO }
  const conj: Dependente = { ...filho, id: crypto.randomUUID(), nome: `${MARCA_DEMO} Cônjuge Exemplo`, data_nascimento: `${ano - 38}-02-01`, tipo: 'conjuge' }
  await salvarVarios('dependentes', [filho, conj])
  const d = (mes: number, dia: number, valor: number, p: Partial<Despesa>) => {
    const data = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
    return novaDespesa({ user_id: uid, data_despesa: data, competencia: competenciaDe(data), valor_pago: valor, observacoes: MARCA_DEMO, ...p })
  }
  const plano = { categoria: 'plano' as const, subcategoria: 'plano-saude-odonto', prestador_nome: 'Operadora Fictícia Saúde', prestador_doc: '00.000.000/0001-01', prestador_tipo: 'PJ' as const }
  const despesas: Despesa[] = []
  for (let m = 4; m <= 11; m++) {
    const status = m <= 8 ? 'liberado' : m <= 10 ? 'em_analise' : 'lancado'
    despesas.push(d(m, 5, 890, { ...plano, status, valor_solicitado: m <= 10 ? 890 : null, valor_reembolsado: m <= 8 ? 890 : null, numero_documento: `PL-${m}` }))
    despesas.push(d(m, 12, 119.9, { categoria: 'atividade_fisica', subcategoria: 'academias', prestador_nome: 'Academia Exemplo Fit', prestador_doc: '00.000.000/0001-02', prestador_tipo: 'PJ', status, valor_solicitado: m <= 10 ? 119.9 : null, valor_reembolsado: m <= 8 ? 119.9 : null, numero_documento: `AC-${m}` }))
  }
  despesas.push(
    d(5, 20, 350, { categoria: 'consultas', subcategoria: 'consultas', prestador_nome: 'Clínica Fictícia Bem-Estar', prestador_doc: '00.000.000/0001-03', prestador_tipo: 'PJ', beneficiario_id: filho.id, status: 'liberado', valor_solicitado: 350, valor_reembolsado: 300, valor_glosado: 50, glosa: 'parcial', motivo_glosa: 'Valor considerado após desconto (exemplo fictício).' }),
    d(6, 3, 640, { categoria: 'oculos', subcategoria: 'oculos-lentes', prestador_nome: 'Ótica Modelo', prestador_doc: '00.000.000/0001-04', prestador_tipo: 'PJ', beneficiario_id: conj.id, status: 'liberado', valor_solicitado: 640, valor_reembolsado: 280 }),
    d(7, 15, 210.5, { categoria: 'medicamentos', subcategoria: 'medicamento-uso-continuo', prestador_nome: 'Drogaria Exemplo', prestador_doc: '00.000.000/0001-05', prestador_tipo: 'PJ', status: 'liberado', valor_solicitado: 210.5, valor_reembolsado: 0, valor_glosado: 210.5, glosa: 'total', motivo_glosa: 'Falta de documentação (exemplo fictício).' }),
    d(8, 22, 480, { categoria: 'exames', subcategoria: 'exames', prestador_nome: 'Laboratório Imaginário', prestador_doc: '00.000.000/0001-06', prestador_tipo: 'PJ', status: 'liberado', valor_solicitado: 480, valor_reembolsado: 280 }),
    d(9, 9, 150, { categoria: 'fisioterapia', subcategoria: 'fisio-fono-to', prestador_nome: 'Fisio Exemplo', prestador_doc: '00.000.000/0001-07', prestador_tipo: 'PJ', status: 'em_analise', valor_solicitado: 150 }),
    d(10, 2, 95, { categoria: 'vacinas', subcategoria: 'vacinas', prestador_nome: 'Clínica de Vacinas Modelo', prestador_doc: '00.000.000/0001-08', prestador_tipo: 'PJ', beneficiario_id: filho.id, status: 'recepcionado', valor_solicitado: 95 }),
    d(11, 18, 260, { categoria: 'psicoterapia', subcategoria: 'psicoterapia', prestador_nome: 'Psicóloga Fictícia', prestador_tipo: 'PF', prestador_registro: 'CRP 00/00000', status: 'lancado' }),
  )
  await salvarVarios('despesas', despesas)
  return despesas.length
}

export async function removerDemo(): Promise<number> {
  const db = banco()
  let n = 0
  for (const t of ['despesas', 'dependentes'] as const) {
    const lista = await db.table(t).filter((x: { observacoes?: string | null; deleted?: boolean }) => !x.deleted && (x.observacoes ?? '').includes(MARCA_DEMO)).toArray()
    for (const x of lista) {
      await excluir(t, x.id)
      n++
    }
  }
  return n
}
