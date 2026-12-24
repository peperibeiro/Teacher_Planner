# Caderno de Aulas

Aplicação web responsiva para uma professora de inglês particular (EAD) gerir agenda, alunos, tarefas, planos de aula, relatórios, faltas e financeiro. Interface em português do Brasil; fuso padrão `America/Sao_Paulo`.

> **Estado atual:** Etapas 0–3 concluídas (Etapa 3 em `main`, `v0.3.0-alpha.1`). Bloco 4A da Etapa 4 **em andamento**: 4A.1 (conclusão e faltas) feita; 4A.2 (cancelamento) implementada, com correções; 4A.3 (alteração individual de data, horário e duração) implementada, aguardando auditoria; 4A.4 não iniciada. Os dados continuam em memória (persistência é a Etapa 6). Para continuar o trabalho, ver `CONTEXTO_PARA_IA.md`. Orçamento do projeto: **US$ 0 por mês** (ver `CLAUDE.md`).

## Tecnologias
Vue 3 (Composition API, `<script setup>`), TypeScript estrito, Vite, Vue Router, Pinia, date-fns, `@date-fns/tz` (fuso America/Sao_Paulo) e `@lucide/vue` (ícones). Testes com Vitest. Backend previsto: Supabase (Etapa 6 em diante).

## Instalação
Requisitos: Node.js 22.18 ou superior na linha 22, ou 24.11 ou superior (exigência de `ast-walker-scope`, dependência do Vue Router), e npm.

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
src/domain/     regras puras (fuso, calendário, tarefas, notificações, resumo, links) com testes
src/features/   telas compostas (calendário e planner, tarefas, notificações)
src/components/ componentes genéricos
src/mocks/      dados de exemplo (substituídos pelo Supabase depois)
src/services/   fronteira de dados
src/stores/     estado Pinia (dados, agenda, interface)
src/styles/     tokens.css (cores e medidas) e base.css
docs/           especificação, modelo de dados, design, arquitetura, decisões e roteiro
```

## Documentação
Leia `CLAUDE.md` e a pasta `docs/` antes de qualquer alteração: `PRODUCT_SPEC.md`, `DATA_MODEL.md`, `DESIGN_SYSTEM.md`, `TECHNICAL_ARCHITECTURE.md`, `BUILD_ROADMAP.md` e `DECISIONS.md`.

## Deploy
Hoje usa a Vercel (`vercel.json` reescreve as rotas para `index.html`). Atenção: o plano gratuito da Vercel é restrito a uso não comercial; ver `docs/TECHNICAL_ARCHITECTURE.md` antes de publicar com dados reais.
