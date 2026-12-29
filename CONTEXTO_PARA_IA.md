# Teacher Planner — contexto curto (5F.4)

Planner de uma professora de inglês (Livia). Vue 3, TypeScript, Pinia, Vitest. Dados em memória.
Branch `etapa-05-5f4`, a partir de `3e11829` (5F.3). `main` não foi alterada; nada publicado.
Regras: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) (3.6 para o financeiro). Estado até a 5C: [docs/CONTEXTO_COMPLETO.md](docs/CONTEXTO_COMPLETO.md).

## Financeiro (`/financeiro`)
- `domain/finance.ts` (regras), `stores/finance.ts` (acompanha `data.allLessons`), `views/FinanceView.vue`, `features/finance/`.
- Uma cobrança por aula de origem; valor = `Lesson.priceCents`; nada é apagado.
- 5F.3 preços: `domain/price.ts` (`lessonPrice`, por hora ou fixo; sem `model` = fixo); `Lesson.hourlyCents` guarda o valor por hora; `Charge.hourly` a composição.
- 5F.3 controle: `domain/billing.ts`; `BillingPolicy.off` (geral) e `Student.billingOff` (aluno). Ocorrência desligada é decidida como `none`.
- 5F.4 reposição: `originIds` (`makeupForIds`/`makeupForId`); excedente sobre as origens cobradas gera revisão `...:excess`.
- 5F.4 complemento: `createComplement` (`ComplementForm.vue`), chave `complement:<reposição>`; cobre as origens ligadas.
- 5F.4 preço: `planReprice` ignora aula reagendada ou com `priceChanges`.
- 5F.2: `attentionReason` compara com o último `reviews[].seen` (sem revisão, com `basis`, imutável). `LessonBasis` inclui cancelamento, tipo, desfecho e vínculos; campo ausente (fotografia antiga) não é comparado.
- 5F.1: a cobrança guarda o estado da aula (`basis`) e as decisões (`reviews`); política "Aula perdida" (padrão: revisar); `financeOverview` é a fonte única para Home, perfil e Financeiro.

## Validação
`npm test` (1116/1116), ESLint, typecheck e build aprovados. Sem conferência visual das telas alteradas.

## Limitações
- Complemento cancelado continua ocupando a reposição: não se lança outro.
- Sem persistência: não usar como registro financeiro definitivo (Etapa 6).
- Previsão só alcança as aulas geradas (90 dias).
- Cobrança cancelada continua ocupando a ocorrência: não se cria outra para a mesma aula.
- 5E: duas abas avisam em duplicidade; sem aviso com o app fechado.
- Pendente: revisão manual da responsável (5D, 5E, 5F, 5F.1) e celular real.
