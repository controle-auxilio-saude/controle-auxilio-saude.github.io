import { hojeISO, idadeEm } from './datas'
import type { Dependente, SituacaoTitular, TipoDependente } from './tipos'

// IN 334/2026, art. 5º, II, alíneas a–f (rótulos resumidos do texto)
export const TIPOS_DEPENDENTE: Record<TipoDependente, { rotulo: string; ref: string }> = {
  conjuge: { rotulo: 'Cônjuge ou companheiro(a) em união estável', ref: 'IN 334/2026, art. 5º, II, a' },
  ex_conjuge_pensao: { rotulo: 'Ex-cônjuge ou ex-companheiro(a) com pensão alimentícia', ref: 'IN 334/2026, art. 5º, II, b' },
  filho: { rotulo: 'Filho(a)', ref: 'IN 334/2026, art. 5º, II, c' },
  enteado_tutelado_guarda: { rotulo: 'Enteado(a), menor sob tutela ou guarda judicial', ref: 'IN 334/2026, art. 5º, II, d' },
  ascendente_1grau: { rotulo: 'Pai ou mãe (ascendente de 1º grau) com dependência econômica', ref: 'IN 334/2026, art. 5º, II, e' },
  tutela_curatela_guarda: { rotulo: 'Pessoa sob tutela, curatela ou guarda judicial', ref: 'IN 334/2026, art. 5º, II, f' },
}

export const SITUACOES_TITULAR: Record<SituacaoTitular, string> = {
  ativo: 'Ativo',
  inativo: 'Inativo (aposentado)',
  cedido: 'Cedido',
  pensionista: 'Pensionista',
}

export interface AvisoDependente {
  nivel: 'erro' | 'aviso'
  texto: string
  ref: string
}

/**
 * Valida o enquadramento do dependente. Não bloqueia o cadastro (o app é de controle pessoal),
 * mas mostra o aviso com a regra.
 */
export function validarDependente(
  dep: Pick<Dependente, 'tipo' | 'data_nascimento' | 'invalido_pcd' | 'estudante'>,
  situacaoTitular: SituacaoTitular,
  referenciaISO: string = hojeISO(),
): AvisoDependente[] {
  const avisos: AvisoDependente[] = []

  // IN 334/2026, art. 5º, § 3º
  if (situacaoTitular === 'pensionista') {
    avisos.push({ nivel: 'erro', texto: 'O pensionista não pode incluir dependentes no auxílio-saúde.', ref: 'IN 334/2026, art. 5º, § 3º' })
  }

  // IN 334/2026, art. 5º, II, c (filho) e d (enteado/tutelado/guarda: mesmos requisitos da alínea c)
  if (dep.tipo === 'filho' || dep.tipo === 'enteado_tutelado_guarda') {
    const ref = dep.tipo === 'filho' ? 'IN 334/2026, art. 5º, II, c' : 'IN 334/2026, art. 5º, II, d (requisitos da alínea c)'
    if (!dep.data_nascimento) {
      avisos.push({ nivel: 'aviso', texto: 'Informe a data de nascimento para conferir a idade.', ref })
    } else if (!dep.invalido_pcd) {
      const idade = idadeEm(dep.data_nascimento, referenciaISO)
      if (idade >= 24) {
        avisos.push({ nivel: 'erro', texto: `Com ${idade} anos, só é dependente se for inválido ou pessoa com deficiência.`, ref })
      } else if (idade >= 21 && !dep.estudante) {
        avisos.push({ nivel: 'erro', texto: `Com ${idade} anos (21 a 24 incompletos), precisa ser estudante de curso reconhecido pelo MEC.`, ref })
      }
    }
  }

  // IN 334/2026, art. 5º, II, e — o resumo jornalístico cita "avós", mas a IN admite só o 1º grau
  if (dep.tipo === 'ascendente_1grau') {
    avisos.push({ nivel: 'aviso', texto: 'A IN admite apenas ascendentes de 1º grau (pai e mãe) com dependência econômica comprovada. Avós não entram, embora o resumo jornalístico os cite.', ref: 'IN 334/2026, art. 5º, II, e' })
  }

  // IN 334/2026, art. 5º, II, b
  if (dep.tipo === 'ex_conjuge_pensao') {
    avisos.push({ nivel: 'aviso', texto: 'Exige comprovação da percepção de pensão alimentícia.', ref: 'IN 334/2026, art. 5º, II, b' })
  }
  return avisos
}
