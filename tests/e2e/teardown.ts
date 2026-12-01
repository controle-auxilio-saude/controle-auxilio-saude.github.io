import { admin, temSupabase } from './apoio'

/** Remove os usuários criados pelos testes E2E (e-mails e2e-…@example.com). */
export default async function teardown() {
  if (!temSupabase) return
  const cli = admin()
  for (let pagina = 1; pagina < 20; pagina++) {
    const { data } = await cli.auth.admin.listUsers({ page: pagina, perPage: 200 })
    const alvos = (data?.users ?? []).filter((u) => u.email?.startsWith('e2e-') && u.email.endsWith('@example.com'))
    for (const u of alvos) await cli.auth.admin.deleteUser(u.id)
    if (!data || data.users.length < 200) break
  }
}
