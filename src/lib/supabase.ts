import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigurado = Boolean(url && chave)

/**
 * Cliente público (anon/publishable). A service_role NUNCA entra no front-end.
 * flowType 'pkce': os links de e-mail voltam com ?code=..., compatível com o HashRouter.
 */
export const supabase = createClient(url ?? 'http://localhost:54321', chave ?? 'chave-ausente', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
