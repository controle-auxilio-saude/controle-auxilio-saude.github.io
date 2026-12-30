import { loadEnv, type Plugin } from 'vite'

/**
 * Content-Security-Policy por <meta> (o GitHub Pages não permite cabeçalhos HTTP).
 * Injetada SÓ no build: no `npm run dev` o Vite usa script inline e a política o quebraria.
 *
 * Limitações da CSP por <meta> (especificação): `frame-ancestors`, `report-uri` e `sandbox`
 * são ignorados; por isso não aparecem aqui.
 */
export function montarCsp(supabaseUrl: string | undefined): string {
  const conectar = ["'self'"]
  if (supabaseUrl) {
    const u = new URL(supabaseUrl)
    const host = u.host
    conectar.push(`https://${host}`, `wss://${host}`)
    // Supabase local (testes no próprio computador) usa http; na produção é sempre https
    if (u.protocol === 'http:' && /^(127\.0\.0\.1|localhost)$/.test(u.hostname)) conectar.push(`http://${host}`, `ws://${host}`)
  }
  conectar.push('https://api.anthropic.com') // modo IA opcional (src/knowledge/ia.ts)
  return [
    "default-src 'self'",
    "script-src 'self'",
    // 'unsafe-inline' em estilos: Recharts e os componentes de UI usam o atributo style
    "style-src 'self' 'unsafe-inline'",
    // data: e blob: para imagens geradas no próprio app
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${conectar.join(' ')}`,
    // só o service worker do próprio site (o compressor de fotos roda sem worker)
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

export function cspNoBuild(): Plugin {
  let csp = ''
  return {
    name: 'csp-meta',
    apply: 'build',
    configResolved(config) {
      const env = loadEnv(config.mode, config.envDir || process.cwd(), 'VITE_')
      const url = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL
      if (!url) config.logger.warn('[csp] VITE_SUPABASE_URL ausente: connect-src sem o Supabase.')
      csp = montarCsp(url)
    },
    transformIndexHtml() {
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }]
    },
  }
}
