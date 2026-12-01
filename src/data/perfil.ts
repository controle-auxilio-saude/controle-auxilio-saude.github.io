import { supabase } from '@/lib/supabase'
import { banco } from './db'

export async function marcarOnboardingConcluido() {
  const { data: u } = await supabase.auth.getUser()
  const id = u.user?.id
  if (!id) return
  // marca localmente primeiro (funciona offline) e depois no servidor
  const local = await banco().perfil.get(id)
  if (local) await banco().perfil.put({ ...local, onboarding_concluido: true })
  const { data } = await supabase.from('perfis').update({ onboarding_concluido: true }).eq('id', id).select().maybeSingle()
  if (data) await banco().perfil.put(data)
}
