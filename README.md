# Caderno de Aulas

Aplicação web responsiva para uma professora de inglês particular (EAD) gerir agenda, alunos, tarefas, planos de aula, relatórios, faltas e financeiro. Interface em português do Brasil; fuso padrão `America/Sao_Paulo`.

> **Estado atual:** etapas 0–4D **implementadas**, com dados em memória (mocks), sem persistência nem login. `npm ci`, lint, typecheck, Vitest e build do 4D **aprovados, conforme confirmação da usuária**. Estão **pendentes** a validação manual do 4D e a revisão humana do 4C. `main` contém as etapas 0–3 (`v0.3.0-alpha.1`); a Etapa 4 está em branch de trabalho. Próximas: 4E a 9 (8: PWA e notificações avançadas; 9: QA e lançamento), em [docs/VISAO_E_ROADMAP.md](docs/VISAO_E_ROADMAP.md).

Prioridade do produto: **Aluno → Agenda → Planejamento → Aula → Avaliação → Análise da evolução → Continuidade do ensino.** Feito para uma única professora.

## Tecnologias
Vue 3 (Composition API, `<script setup>`), TypeScript estrito, Vite, Vue Router, Pinia, date-fns, `@date-fns/tz` (fuso America/Sao_Paulo) e `@lucide/vue` (ícones). Testes com Vitest. Backend **planejado**: Supabase (Etapa 6).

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
- [docs/Teacher_Planner_Documento_Mestre.md](docs/Teacher_Planner_Documento_Mestre.md): referência oficial dos requisitos.
- [CONTEXTO_PARA_IA.md](CONTEXTO_PARA_IA.md): ponto de partida para qualquer IA.
- [docs/VISAO_E_ROADMAP.md](docs/VISAO_E_ROADMAP.md): visão, estado e próximas etapas.
- `docs/`: `PRODUCT_SPEC`, `BUILD_ROADMAP`, `DATA_MODEL`, `TECHNICAL_ARCHITECTURE`, `DESIGN_SYSTEM`, `DECISIONS`, `HISTORICO` e `PERFORMANCE`.
- `CLAUDE.md`: instruções permanentes.

## Deploy
Hoje usa a Vercel (`vercel.json` reescreve as rotas para `index.html`). Atenção: o plano gratuito da Vercel é restrito a uso não comercial; ver `docs/TECHNICAL_ARCHITECTURE.md` antes de publicar com dados reais.
