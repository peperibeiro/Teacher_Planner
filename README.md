# Caderno de Aulas

Aplicação web responsiva para uma professora de inglês particular (EAD) gerir agenda, alunos, tarefas, planos de aula, relatórios, faltas e financeiro. Interface em português do Brasil; fuso padrão `America/Sao_Paulo`.

> **Estado atual:** Etapa 1 (base visual e navegação), revisada. A Home já traz calendário mensal, planner semanal de 48 intervalos de 30 minutos e a seção "Aulas de hoje", com **dados de exemplo**. Alunos, tarefas, financeiro e persistência chegam nas próximas etapas (ver `docs/BUILD_ROADMAP.md`).

## Tecnologias
Vue 3 (Composition API, `<script setup>`), TypeScript estrito, Vite, Vue Router, Pinia, date-fns e `@lucide/vue` (ícones). Testes com Vitest. Backend previsto: Supabase (Etapa 6 em diante).

## Instalação
Requisitos: Node.js 22.13 ou superior (exigência do Vitest 5 e do ESLint 10) e npm.

```bash
git clone https://github.com/peperibeiro/Teacher_Planner.git
cd Teacher_Planner
npm ci
npm run dev
```

O servidor local abre em `http://localhost:5173`.

## Comandos
| Comando | Função |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run lint` | análise estática (ESLint) |
| `npm run typecheck` | verificação de tipos (vue-tsc) |
| `npm test` | testes (Vitest) |
| `npm run build` | verificação de tipos e build de produção em `dist/` |
| `npm run preview` | serve o build localmente |

## Estrutura
```
src/domain/     regras puras (calendário, links) com testes
src/features/   telas compostas (calendário e planner)
src/components/ componentes genéricos
src/mocks/      dados de exemplo (substituídos pelo Supabase depois)
src/services/   fronteira de dados
src/styles/     tokens.css (cores e medidas) e base.css
docs/           especificação, modelo de dados, design, arquitetura, decisões e roteiro
```

## Documentação
Leia `CLAUDE.md` e a pasta `docs/` antes de qualquer alteração: `PRODUCT_SPEC.md`, `DATA_MODEL.md`, `DESIGN_SYSTEM.md`, `TECHNICAL_ARCHITECTURE.md`, `BUILD_ROADMAP.md` e `DECISIONS.md`.

## Deploy
Pensado para a Vercel (`vercel.json` já reescreve as rotas para `index.html`).
