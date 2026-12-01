import { Accessibility, Activity, Brain, Dumbbell, Glasses, Globe, Hospital, Microscope, Milk, Pill, ShieldPlus, Smile, Sparkles, Stethoscope, Syringe, type LucideIcon } from 'lucide-react'
import type { CategoriaId } from '@/domain/categorias'
import { cn } from '@/lib/utils'

export const ICONES: Record<CategoriaId, LucideIcon> = {
  plano: ShieldPlus,
  consultas: Stethoscope,
  hospitalar: Hospital,
  exames: Microscope,
  odontologia: Smile,
  medicamentos: Pill,
  vacinas: Syringe,
  oculos: Glasses,
  orteses: Accessibility,
  nutricao: Milk,
  fisioterapia: Activity,
  psicoterapia: Brain,
  nao_convencionais: Sparkles,
  atividade_fisica: Dumbbell,
  exterior: Globe,
}

/** Paleta própria das categorias nos gráficos (contraste conferido em claro e escuro). */
export const CORES: Record<CategoriaId, string> = {
  plano: '#0f766e',
  consultas: '#2563eb',
  hospitalar: '#b91c1c',
  exames: '#7c3aed',
  odontologia: '#0891b2',
  medicamentos: '#d97706',
  vacinas: '#16a34a',
  oculos: '#db2777',
  orteses: '#4b5563',
  nutricao: '#65a30d',
  fisioterapia: '#ea580c',
  psicoterapia: '#9333ea',
  nao_convencionais: '#0d9488',
  atividade_fisica: '#1d4ed8',
  exterior: '#64748b',
}

export function IconeCategoria({ categoria, className }: { categoria: CategoriaId; className?: string }) {
  const I = ICONES[categoria]
  return (
    <span className={cn('grid size-10 shrink-0 place-items-center rounded-full text-white', className)} style={{ background: CORES[categoria] }} aria-hidden>
      <I className="size-5" />
    </span>
  )
}
