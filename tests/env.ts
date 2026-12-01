import { readFileSync, existsSync } from 'node:fs'

/** Lê .env e .env.test (ambos fora do Git) para os testes de integração. */
export function carregarEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const f of ['.env', '.env.test']) {
    if (!existsSync(f)) continue
    for (const linha of readFileSync(f, 'utf8').split('\n')) {
      const m = linha.match(/^([A-Z0-9_]+)=(.*)$/)
      if (m) env[m[1]] = m[2].trim()
    }
  }
  return { ...env, ...(process.env as Record<string, string>) }
}
