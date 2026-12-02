import type { Dependente, Parentesco, TipoDependente } from './tipos'

/**
 * Opções fixas da pergunta "De quem é?" e o tipo de dependente correspondente na
 * IN 334/2026, art. 5º, II (filho/filha: alínea c; esposa: alínea a; mãe/pai: alínea e).
 */
export const PARENTESCOS: Array<{ id: Exclude<Parentesco, 'outro'>; rotulo: string; tipo: TipoDependente }> = [
  { id: 'filho', rotulo: 'Filho', tipo: 'filho' },
  { id: 'filha', rotulo: 'Filha', tipo: 'filho' },
  { id: 'esposa', rotulo: 'Esposa', tipo: 'conjuge' },
  { id: 'mae', rotulo: 'Mãe', tipo: 'ascendente_1grau' },
  { id: 'pai', rotulo: 'Pai', tipo: 'ascendente_1grau' },
]

export const ROTULO_PARENTESCO: Record<Parentesco, string> = { filho: 'Filho', filha: 'Filha', esposa: 'Esposa', mae: 'Mãe', pai: 'Pai', outro: 'Outro' }

/** Valor de uma opção: 'titular', 'dep:<id>' (dependente existente) ou 'novo:<parentesco>' (criar ao salvar). */
export type ValorBeneficiario = 'titular' | `dep:${string}` | `novo:${Exclude<Parentesco, 'outro'>}`

export interface OpcaoBeneficiario {
  valor: ValorBeneficiario
  rotulo: string
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function opcoesBeneficiario(dependentes: Dependente[]): OpcaoBeneficiario[] {
  const ativos = dependentes.filter((d) => !d.deleted)
  const opcoes: OpcaoBeneficiario[] = [{ valor: 'titular', rotulo: 'Titular' }]
  const usados = new Set<string>()
  for (const p of PARENTESCOS) {
    const doParentesco = ativos.filter((d) => d.parentesco === p.id)
    if (doParentesco.length === 0) {
      opcoes.push({ valor: `novo:${p.id}`, rotulo: p.rotulo })
      continue
    }
    for (const d of doParentesco) {
      usados.add(d.id)
      opcoes.push({ valor: `dep:${d.id}`, rotulo: norm(d.nome) === norm(p.rotulo) ? p.rotulo : `${p.rotulo} — ${d.nome}` })
    }
  }
  // demais dependentes (outro parentesco ou cadastrados sem parentesco)
  for (const d of ativos.filter((x) => !usados.has(x.id))) opcoes.push({ valor: `dep:${d.id}`, rotulo: d.nome })
  return opcoes
}

export const valorDoBeneficiario = (beneficiarioId: string | null): ValorBeneficiario => (beneficiarioId ? `dep:${beneficiarioId}` : 'titular')

/** Dependente a criar quando a pessoa escolhe um parentesco ainda não cadastrado. */
export function dependenteDoParentesco(p: Exclude<Parentesco, 'outro'>, userId: string): Dependente {
  const def = PARENTESCOS.find((x) => x.id === p)!
  return {
    id: crypto.randomUUID(),
    user_id: userId,
    nome: def.rotulo,
    parentesco: p,
    cpf: null,
    data_nascimento: null,
    tipo: def.tipo,
    invalido_pcd: false,
    estudante: false,
    observacoes: 'Criado pela escolha rápida "De quem é?" — complete nome, CPF e nascimento',
  }
}
