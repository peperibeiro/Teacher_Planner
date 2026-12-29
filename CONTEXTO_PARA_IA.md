# Teacher Planner — contexto curto (5F)

Planner de uma professora de inglês (Livia). Vue 3, TypeScript, Pinia, Vitest. Dados em memória.
Branch `etapa-05-5f`, a partir de `d6c1744` (5E). `main` não foi alterada; nada publicado.
Regras: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) (3.6 para o financeiro). Estado até a 5C: [docs/CONTEXTO_COMPLETO.md](docs/CONTEXTO_COMPLETO.md).

## 5F — Financeiro (`/financeiro`)
- `domain/finance.ts` (regras), `stores/finance.ts` (acompanha `data.allLessons`; ligado no `AppShell`), `views/FinanceView.vue` e `features/finance/`.
- Uma cobrança por aula de origem; valor = `Lesson.priceCents`; nada é apagado (cancelamento e estorno).
- Só aula concluída cobra por padrão; falta, cancelamentos e reposição vão para revisão. Política não age no passado já decidido.
- Testes: `domain/finance.test.ts`. 1065/1065, lint, typecheck e build aprovados; fumaça em 1440 e 375 px.

## Limitações
- Sem persistência: não usar como registro financeiro definitivo (Etapa 6).
- Previsão só alcança as aulas geradas (90 dias). Home e perfil ainda mostram as estimativas anteriores, calculadas de outra forma.
- Os dados de exemplo geram cobranças para as aulas passadas concluídas, em parte já vencidas.
- 5E: duas abas avisam em duplicidade; sem aviso com o app fechado.
- Pendente: revisão manual da responsável (5D, 5E, 5F) e celular real.
