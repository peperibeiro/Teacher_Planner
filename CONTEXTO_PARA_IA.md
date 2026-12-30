# Teacher Planner — contexto curto (5F.7)

Planner de uma professora de inglês (Livia). Vue 3, TypeScript, Pinia, Vitest. Dados em memória.
Branch `etapa-05-5f7`, a partir de `d7f8871` (5F.6). `main` não foi alterada; nada publicado.
Regras: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) (3.6 para o financeiro). Estado até a 5C: [docs/CONTEXTO_COMPLETO.md](docs/CONTEXTO_COMPLETO.md).

## Financeiro (`/financeiro`)
- `domain/finance.ts` (regras), `stores/finance.ts` (acompanha `data.allLessons`), `views/FinanceView.vue`, `features/finance/`.
- Uma cobrança por aula de origem; valor = `Lesson.priceCents`; nada é apagado.
- 5F.3 preços: `domain/price.ts` (`lessonPrice`, por hora ou fixo; sem `model` = fixo); `Lesson.hourlyCents` guarda o valor por hora; `Charge.hourly` a composição.
- 5F.3 controle: `domain/billing.ts`; `BillingPolicy.off` (geral) e `Student.billingOff` (aluno). Ocorrência desligada é decidida como `none`.
- 5F.4 reposição: `originIds` (`makeupForIds`/`makeupForId`); excedente sobre as origens cobradas gera revisão `...:excess`.
- 5F.4 complemento: `createComplement` (`ComplementForm.vue`), chave `complement:<reposição>`.
- 5F.5: cobrança cancelada não é crédito; reposição sem crédito cobra pela duração real (`makeupPrice`); chaves `:credit`, `:closed`, `:excess:<min>`; `coversLessonIds` impede cobrar as origens de novo.
- 5F.5: complemento cancelado é substituível (`replacesChargeId`); previsão separa `reviewCents`; `reopenedTaskIds` é lista.
- 5F.6: `makeupCoverage` (`domain/finance.ts`) é a fonte única de cobertura; `rootIds` (`domain/cancellation.ts`) atravessa cadeias. Complemento cobre só minutos da própria reposição (pode haver um segundo, só do restante); `paidByComplement` impede cobrar a mesma hora. `planCancellation` retorna `createdTasks`. Formulário mostra o resumo e exige confirmar tempo não aproveitado. Pendente: revisão da responsável.
- 5F.7: minutos por origem vêm de `Charge.coverageAllocations` (gravada no lançamento, na ordem de seleção, até os minutos cobrados; nunca recalculada). `coversLessonIds` só cita as origens. `originCoverage`/`makeupCoverage` são a única leitura. Registro antigo sem distribuição só é aceito com uma única origem e minutos registrados; senão é ambíguo: revisão manual e nenhum lançamento novo (cancelar a cobrança antiga esclarece; com pagamento, estornar antes).
- 5F.7: complemento ativo de reposição cancelada torna ambígua a nova reposição das mesmas origens, para não cobrar a hora duas vezes (**a confirmar**). Resumo em `features/finance/CoverageTotals.vue`.
- 5F.4 preço: `planReprice` ignora aula reagendada ou com `priceChanges`.
- 5F.2: `attentionReason` compara com o último `reviews[].seen` (sem revisão, com `basis`, imutável). `LessonBasis` inclui cancelamento, tipo, desfecho e vínculos; campo ausente (fotografia antiga) não é comparado.
- 5F.1: a cobrança guarda o estado da aula (`basis`) e as decisões (`reviews`); política "Aula perdida" (padrão: revisar); `financeOverview` é a fonte única para Home, perfil e Financeiro.

## Validação
5F.7: 1149 testes aprovados (66 arquivos); ESLint, typecheck e build sem erros. Sem conferência visual em navegador.

## Limitações
- Sem persistência: não usar como registro financeiro definitivo (Etapa 6).
- Previsão só alcança as aulas geradas (90 dias).
- 5E: duas abas avisam em duplicidade; sem aviso com o app fechado.
- Pendente: revisão manual da responsável (5D, 5E, 5F a 5F.7) e celular real.
