# Teacher Planner — contexto curto (5E)

Planner de uma professora de inglês (Livia). Vue 3, TypeScript, Pinia, Vitest. Dados em memória.
Branch `etapa-05-5e`, a partir de `6244194` (5D). `main` não foi alterada; nada publicado.
Regras: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md). Estado até a 5C: [docs/CONTEXTO_COMPLETO.md](docs/CONTEXTO_COMPLETO.md). Documentos em `docs/` não foram atualizados para a 5E.

## 5E — Temporizador (`/temporizador`)
- `domain/timer.ts` (regras), `stores/timer.ts` (estado único, `localStorage` `teacher-planner:timer`), `views/TimerView.vue`, `features/timer/TimerAlertBanner.vue`; relógio ligado no `AppShell`.
- Início manual; tempo por `Date.now()`; uma sessão; aula travada enquanto roda ou pausada; não muda a aula nem a agenda.
- Alertas: 10 min (sessão > 10), término e intervalo opcional. Vários vencidos juntos geram um aviso só.
- Notificação do navegador só com permissão pedida por botão. Sem Push nem Service Worker (etapa 8).
- Testes: `integration/temporizador5e.test.ts`. 1055/1055, lint, typecheck e build aprovados.

## 5D
- Tarefas manuais, filtros e preparação automática (`domain/prepTasks.ts`); antecedência em `localStorage`.

## Limitações
- Duas abas abertas avisam em duplicidade.
- Com o app fechado não há aviso; em segundo plano o navegador pode atrasar o alerta.
- Em alguns navegadores móveis só o aviso na tela funciona.
- Pendente: revisão manual da responsável (5D e 5E) e teste em celular real.
