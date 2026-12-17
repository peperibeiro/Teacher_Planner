# Arquitetura técnica

## Stack
Vue 3 (Composition API, `<script setup>`), TypeScript estrito, Vite, Vue Router, Pinia, @lucide/vue (ícones), date-fns com @date-fns/tz, Supabase (Postgres, Auth, Storage, Edge Functions, Cron), Vercel, Docxtemplater + PizZip, Chart.js com vue-chartjs (Etapa 5), Vitest e Playwright.
Não há troca de tecnologia recomendada. Acréscimos: @date-fns/tz para o fuso e Supabase Cron para rotinas.

## Estrutura
```
src/
  app/          router, layouts
  components/   componentes genéricos
  features/     students, calendar, lessons, tasks, reports, finance, settings
  domain/       regras puras: recorrência, tarefas, cobrança, faltas
  data/         interfaces de repositório; mock/ e supabase/
  stores/       Pinia
  styles/       tokens
supabase/       migrations/, functions/
tests/
```
`domain/` não importa Vue nem Supabase. Telas usam só as interfaces de `data/`, o que permite trocar mock por banco sem refazer o visual.

## Fronteiras
| Frontend | Backend |
|---|---|
| Telas, validação amigável, prévia de recorrência | Constraints e RLS |
| Cálculos exibidos | Operações atômicas (cancelar e criar tarefa; agendar reposição), via funções SQL |
| Download por URL assinada curta | Geração do DOCX (Edge Function) |
| — | Cron: estender a janela de 90 dias e criar tarefas faltantes |

Só a chave pública do Supabase vai ao navegador. A chave secreta nunca.
Tarefas "urgentes" são calculadas por `due_at`; não dependem de timers do navegador. A Supabase documenta o agendamento de funções com pg_cron: https://supabase.com/docs/guides/functions/schedule-functions

## Datas
Banco em UTC; recorrência guarda hora local e é convertida com o fuso configurado. Testar virada de mês, ano e meia-noite.

## Análise do "Plano de Aula AALI.docx"
**Campos em vermelho (FF0000): seis**, cada um em um único trecho de texto:

| Rótulo | Exemplo atual | Placeholder | Origem |
|---|---|---|---|
| ALUNO | João Silva | `{aluno}` | students.name |
| NÍVEL DO ALUNO | Intermediate (English Conversation - Book 2) | `{nivel}` | students.level |
| PROFESSOR | Thales | `{professora}` | teacher_settings.teacher_name |
| DATA | 26/02/2025 | `{data}` (dd/MM/aaaa) | lessons.starts_at |
| HORÁRIO | 10:00 - 10h45 (4x45min) | `{horario}` | início, fim e resumo semanal opcional (calculado da recorrência) |
| CONTEÚDOS | Simple Past…, Auxiliary DID | `{conteudos}` | lessons.contents, sugerido pelo modelo |

**Elementos fixos:** aviso "Criar uma cópia", título, rótulos, Objetivos, Metodologia (Warm up 10, Acting out 25, Wrap up 10), Recursos didáticos, Recursos extras (links), Assignments, marca Aliança e rodapé. Os links em azul não são campos.

**Estrutura:** A4 retrato, tabelas, quebras manuais. Na conversão local com LibreOffice saíram 3 páginas: (1) cabeçalho, objetivos e título da metodologia; (2) metodologia e recursos didáticos; (3) extras e assignments. Marca e fundo são duas imagens de página inteira atrás do texto; a página 3 saiu sem fundo, e na 2 o texto encostou no logo. **Comparar no Microsoft Word antes da Etapa 7.**

**Conversão pontual (Etapa 7)**
1. Guardar o original intocado.
2. Numa cópia, trocar somente o texto dos seis trechos pelos placeholders, mantendo as propriedades (inclusive o vermelho). O texto atual não contém chaves que conflitem.
3. Comparar o XML: nenhuma outra alteração permitida.

**Geração**
- Docxtemplater preenche uma cópia do modelo; valor obrigatório ausente impede a geração.
- Testar nomes e conteúdos longos, que podem deslocar a paginação.
- Cada geração cria nova versão; anteriores ficam guardadas.
- Se data ou horário mudarem, marcar o documento como desatualizado.
- Gatilho: botão "Gerar plano" na aula [P]. Geração automática em lote só depois de definir os modelos, para não anexar conteúdos errados.
- A compatibilidade das bibliotecas com o runtime Deno das Edge Functions deve ser provada num teste no início da Etapa 7. Alternativa: função Node na Vercel.

**Configurável:** modelo por aula, exibição do resumo semanal (dinâmico, vindo da recorrência), nome da professora.

## Deploy
Vercel com preview por branch. SPA exige rewrite para `index.html` em `vercel.json` (https://vercel.com/docs/frameworks/frontend/vite). Variáveis: URL e chave pública do Supabase. Conferir os limites dos planos antes de publicar.

## Estrutura atual (Etapa 1 revisada)
```
index.html, vite.config.ts, tsconfig.json, eslint.config.js, vercel.json
src/
  main.ts, App.vue
  app/        router.ts, navigation.ts (fonte única dos itens de menu)
  layout/     AppShell, SideNav, BottomNav, TopBar
  components/ BaseButton, BaseBadge, BaseCard, BaseField, BaseDrawer, BaseAvatar, EmptyState, LoadingState
  views/      HomeView, CalendarView, StudentsView, TasksView, FinanceView, SettingsView, PlaceholderPage
  domain/     types.ts, calendar.ts (mês, semana, 48 intervalos, posição dos blocos), links.ts (+ testes)
  features/calendar/  MonthCalendar, WeekPlanner, TodayLessons, LessonDetailDrawer, labels.ts
  mocks/      demo.ts (alunos, aulas geradas em torno da data atual, chaves das 8 cores de aluno)
  services/   demoService.ts (fronteira que a Etapa 6 troca pelo Supabase; `colorOf` devolve tokens CSS)
  stores/     ui.ts (painéis de notificações e "Mais")
  styles/     tokens.css (única fonte das cores), base.css
  utils/      format.ts (+ format.test.ts)
```
Comandos: `npm run dev`, `lint`, `typecheck`, `test`, `build`.
