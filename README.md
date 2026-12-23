# Caderno de Aulas

Aplicação web responsiva para uma professora de inglês particular (EAD) gerir agenda, alunos, tarefas, planos de aula, relatórios, faltas e financeiro. Interface em português do Brasil; fuso padrão `America/Sao_Paulo`.

> **Estado atual:** Etapas 0–2 concluídas; Etapa 3 (gestão de alunos) em andamento. Já estão implementados a camada de domínio/store dos alunos, recorrência, paleta ajustada, calendário compacto com iniciais, componentes reutilizáveis de formulário, rotas de alunos e listagem com busca, filtros e ordenação. Ainda faltam os formulários completos de cadastro/edição, pausa/reativação na interface, perfil individual, integração final e QA manual da Etapa 3. Os dados continuam em memória nesta etapa. Consulte `docs/ETAPA_03_HANDOFF.md` para o estado detalhado. Orçamento do projeto: **US$ 0 por mês** (ver `CLAUDE.md`).

## Tecnologias
Vue 3 (Composition API, `<script setup>`), TypeScript estrito, Vite, Vue Router, Pinia, date-fns, `@date-fns/tz` (fuso America/Sao_Paulo) e `@lucide/vue` (ícones). Testes com Vitest. Backend previsto: Supabase (Etapa 6 em diante).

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
