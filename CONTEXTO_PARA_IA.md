# Teacher Planner — contexto curto (5F.1)

Planner de uma professora de inglês (Livia). Vue 3, TypeScript, Pinia, Vitest. Dados em memória.
Branch `etapa-05-5f1`, a partir de `181886e` (5F). `main` não foi alterada; nada publicado.
Regras: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) (3.6 para o financeiro). Estado até a 5C: [docs/CONTEXTO_COMPLETO.md](docs/CONTEXTO_COMPLETO.md).

## Financeiro (`/financeiro`)
- `domain/finance.ts` (regras), `stores/finance.ts` (acompanha `data.allLessons`), `views/FinanceView.vue`, `features/finance/`.
- Uma cobrança por aula de origem; valor = `Lesson.priceCents`; nada é apagado.
- 5F.1: a cobrança guarda o estado da aula (`basis`) e as decisões (`reviews`); política "Aula perdida" (padrão: revisar); `financeOverview` é a fonte única para Home, perfil e Financeiro.

## Validação
`npm test` (1075 testes: 1073 na rodada completa; as 2 expectativas antigas foram corrigidas e seus arquivos reexecutados), lint, typecheck, build; sem rolagem horizontal em 375 e 1440 px (Home, Financeiro, perfil). Sem revisão visual detalhada.

## Limitações
- Sem persistência: não usar como registro financeiro definitivo (Etapa 6).
- Previsão só alcança as aulas geradas (90 dias).
- Aula mantida num aviso que volta ao estado original e depois repete a mesma alteração não avisa de novo.
- Cobrança cancelada continua ocupando a ocorrência: não se cria outra para a mesma aula.
- 5E: duas abas avisam em duplicidade; sem aviso com o app fechado.
- Pendente: revisão manual da responsável (5D, 5E, 5F, 5F.1) e celular real.
