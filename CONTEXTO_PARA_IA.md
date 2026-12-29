# Teacher Planner — contexto curto (5F.2)

Planner de uma professora de inglês (Livia). Vue 3, TypeScript, Pinia, Vitest. Dados em memória.
Branch `etapa-05-5f2`, a partir de `ca15310` (5F.1). `main` não foi alterada; nada publicado.
Regras: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) (3.6 para o financeiro). Estado até a 5C: [docs/CONTEXTO_COMPLETO.md](docs/CONTEXTO_COMPLETO.md).

## Financeiro (`/financeiro`)
- `domain/finance.ts` (regras), `stores/finance.ts` (acompanha `data.allLessons`), `views/FinanceView.vue`, `features/finance/`.
- Uma cobrança por aula de origem; valor = `Lesson.priceCents`; nada é apagado.
- 5F.2: `attentionReason` compara com o último `reviews[].seen` (sem revisão, com `basis`, imutável). `LessonBasis` inclui cancelamento, tipo, desfecho e vínculos; campo ausente (fotografia antiga) não é comparado.
- 5F.1: a cobrança guarda o estado da aula (`basis`) e as decisões (`reviews`); política "Aula perdida" (padrão: revisar); `financeOverview` é a fonte única para Home, perfil e Financeiro.

## Validação
`npm test` (1085/1085), lint, typecheck e build aprovados. Sem mudança de tela nesta etapa; sem conferência visual.

## Limitações
- Sem persistência: não usar como registro financeiro definitivo (Etapa 6).
- Previsão só alcança as aulas geradas (90 dias).
- Cobrança cancelada continua ocupando a ocorrência: não se cria outra para a mesma aula.
- 5E: duas abas avisam em duplicidade; sem aviso com o app fechado.
- Pendente: revisão manual da responsável (5D, 5E, 5F, 5F.1) e celular real.
