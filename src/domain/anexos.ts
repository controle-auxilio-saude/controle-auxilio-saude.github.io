/**
 * Tipos de arquivo aceitos como anexo (nota fiscal, recibo, receita). A mesma lista está no bucket
 * "anexos" do Storage (migração 20261203000100). SVG fica de fora: pode conter script.
 */
export const TIPOS_ANEXO = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/gif',
  'image/avif',
  'image/bmp',
  'image/tiff',
] as const

const POR_EXTENSAO: Record<string, (typeof TIPOS_ANEXO)[number]> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  gif: 'image/gif',
  avif: 'image/avif',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
}

/**
 * Tipo do anexo: o informado pelo navegador ou, se vier vazio/genérico (ex.: HEIC no Chrome do
 * Windows), o deduzido pela extensão. Retorna null se não for um tipo aceito.
 */
export function tipoDoAnexo(nome: string, tipoInformado: string | null | undefined): string | null {
  const t = (tipoInformado ?? '').toLowerCase().trim()
  if ((TIPOS_ANEXO as readonly string[]).includes(t)) return t
  if (t === 'image/jpg' || t === 'image/pjpeg') return 'image/jpeg'
  if (t === '' || t === 'application/octet-stream') {
    const ext = nome.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? ''
    return POR_EXTENSAO[ext] ?? null
  }
  return null
}

export const ACCEPT_ANEXO = [...TIPOS_ANEXO, '.heic', '.heif'].join(',')
