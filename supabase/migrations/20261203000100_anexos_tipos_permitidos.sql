-- Restringe os tipos de arquivo do bucket privado "anexos" aos que o app aceita como anexo
-- (src/domain/anexos.ts — TIPOS_ANEXO): PDF e imagens comuns de câmera, scanner e captura de tela.
-- SVG fica de fora (pode conter script). O limite de 10 MB continua.
-- Os arquivos de importação (xlsx, xls, csv, docx) são lidos só no navegador e não vão para o Storage.
-- Arquivos já gravados não são afetados; a regra vale para novos envios.
--
-- Para desfazer:
--   update storage.buckets set allowed_mime_types = null where id = 'anexos';

update storage.buckets
set allowed_mime_types = array[
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/gif',
  'image/avif',
  'image/bmp',
  'image/tiff'
]
where id = 'anexos';
