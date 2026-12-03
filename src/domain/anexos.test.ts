import { describe, expect, it } from 'vitest'
import { tipoDoAnexo, TIPOS_ANEXO } from './anexos'

describe('tipo do anexo', () => {
  it('aceita PDF e as imagens comuns', () => {
    expect(tipoDoAnexo('nota.pdf', 'application/pdf')).toBe('application/pdf')
    expect(tipoDoAnexo('foto.jpg', 'image/jpeg')).toBe('image/jpeg')
    expect(tipoDoAnexo('foto.png', 'image/png')).toBe('image/png')
    expect(tipoDoAnexo('IMG_1.HEIC', 'image/heic')).toBe('image/heic')
  })
  it('deduz pela extensão quando o navegador não informa o tipo', () => {
    expect(tipoDoAnexo('IMG_0001.HEIC', '')).toBe('image/heic')
    expect(tipoDoAnexo('recibo.PDF', 'application/octet-stream')).toBe('application/pdf')
    expect(tipoDoAnexo('foto.jpeg', undefined)).toBe('image/jpeg')
    expect(tipoDoAnexo('foto.jpg', 'image/jpg')).toBe('image/jpeg')
  })
  it('recusa SVG, executáveis e tipos desconhecidos', () => {
    expect(tipoDoAnexo('desenho.svg', 'image/svg+xml')).toBeNull()
    expect(tipoDoAnexo('x.svg', '')).toBeNull()
    expect(tipoDoAnexo('a.html', 'text/html')).toBeNull()
    expect(tipoDoAnexo('a.exe', '')).toBeNull()
    expect(TIPOS_ANEXO).not.toContain('image/svg+xml')
  })
})
