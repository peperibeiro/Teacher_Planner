# Teacher Planner — contexto curto (5D)

Planner de uma professora de inglês (Livia). Vue 3, TypeScript, Pinia, Vitest. Dados em memória.
Branch `etapa-05-5d`, a partir de `a501e0a` (5C.1). `main` não foi alterada; nada publicado.
Regras: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) 3.5. Estado anterior: [docs/CONTEXTO_COMPLETO.md](docs/CONTEXTO_COMPLETO.md) (não inclui a 5D).

## 5D
- Tarefas manuais: CRUD, concluir/reabrir, filtros, ordenação (`domain/manualTasks.ts`, `domain/taskFilters.ts`).
- Preparação automática: `domain/prepTasks.ts`, sincronizada ao carregar, ao abrir Tarefas, quando aulas/planos/antecedência mudam e na virada do dia.
- Antecedência em Configurações (`localStorage`). Tarefas manuais ficam só em memória, como os demais dados.
- Preparação ainda aceita conclusão manual, como antes.

Pendente: revisão visual (navegador/celular) e confirmação das decisões marcadas em `docs/DECISIONS.md`.
