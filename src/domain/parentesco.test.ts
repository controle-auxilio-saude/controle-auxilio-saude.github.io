import { describe, expect, it } from 'vitest'
import { dependenteDoParentesco, opcoesBeneficiario, valorDoBeneficiario } from './parentesco'
import type { Dependente } from './tipos'

const dep = (p: Partial<Dependente>): Dependente => ({ id: crypto.randomUUID(), user_id: 'u', nome: 'X', cpf: null, data_nascimento: null, tipo: 'filho', invalido_pcd: false, estudante: false, observacoes: null, ...p })

describe('De quem é?', () => {
  it('sem dependentes: Titular, Filho, Filha, Esposa, Mãe, Pai', () => {
    expect(opcoesBeneficiario([]).map((o) => o.rotulo)).toEqual(['Titular', 'Filho', 'Filha', 'Esposa', 'Mãe', 'Pai'])
    expect(opcoesBeneficiario([]).map((o) => o.valor)).toEqual(['titular', 'novo:filho', 'novo:filha', 'novo:esposa', 'novo:mae', 'novo:pai'])
  })
  it('reaproveita o dependente existente e mostra o nome quando houver', () => {
    const mae = dep({ nome: 'Mãe', parentesco: 'mae', tipo: 'ascendente_1grau' })
    const f1 = dep({ nome: 'Pedro', parentesco: 'filho' })
    const f2 = dep({ nome: 'João', parentesco: 'filho' })
    const outro = dep({ nome: 'Sobrinha sob guarda', tipo: 'tutela_curatela_guarda' })
    const ops = opcoesBeneficiario([mae, f1, f2, outro, dep({ nome: 'Removido', parentesco: 'pai', deleted: true })])
    expect(ops.map((o) => o.rotulo)).toEqual(['Titular', 'Filho — Pedro', 'Filho — João', 'Filha', 'Esposa', 'Mãe', 'Pai', 'Sobrinha sob guarda'])
    expect(ops.find((o) => o.rotulo === 'Mãe')?.valor).toBe(`dep:${mae.id}`)
  })
  it('o dependente criado tem o tipo legal correspondente (IN 334/2026, art. 5º, II)', () => {
    expect(dependenteDoParentesco('filha', 'u')).toMatchObject({ nome: 'Filha', parentesco: 'filha', tipo: 'filho' })
    expect(dependenteDoParentesco('esposa', 'u')).toMatchObject({ tipo: 'conjuge' })
    expect(dependenteDoParentesco('pai', 'u')).toMatchObject({ nome: 'Pai', tipo: 'ascendente_1grau' })
    expect(valorDoBeneficiario(null)).toBe('titular')
    expect(valorDoBeneficiario('abc')).toBe('dep:abc')
  })
})
