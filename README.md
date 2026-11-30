# Controle de Despesas do Auxílio Saúde

> Aplicativo independente, sem vínculo com a Polícia Federal ou com órgãos do Governo. Não substitui o portal oficial de reembolso. As informações têm como base normas públicas e devem ser conferidas nas fontes oficiais.

Controle pessoal dos gastos e reembolsos do auxílio-saúde, com checklist de documentos e tira-dúvidas baseado nas normas públicas que estão em `docs/fontes/`.

**Situação:** Etapa 1 concluída (estrutura, leitura das fontes, categorias da Matriz). O README completo (instalação, Supabase, SMTP, deploy) vem na etapa final.

## Rodar localmente

```bash
npm install
npm run dev      # app em http://localhost:5173
npm test         # testes unitários (Vitest)
npm run build
```

## Estrutura

- `docs/fontes/`: documentos de referência (fonte única de verdade)
- `docs/DECISOES.md`: decisões de projeto
- `src/domain/`: regras puras (categorias, checklist, avisos), com testes
- `src/data`, `src/features`, `src/lib/import`, `src/lib/export`, `src/knowledge`, `supabase/`: próximas etapas
