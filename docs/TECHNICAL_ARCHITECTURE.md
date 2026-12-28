# Arquitetura técnica

## Stack
**Em uso:** Vue 3 (Composition API, `<script setup>`), TypeScript estrito, Vite, Vue Router, Pinia, @lucide/vue, date-fns com @date-fns/tz, CSS próprio, Vitest, Vercel.
**Planejado, não instalado:** Supabase (6), Docxtemplater + PizZip (7), Chart.js com vue-chartjs (5B), Supabase Cron (8). Qualquer dependência nova exige aprovação.

## Arquitetura real (até 4D)
Aplicação só de frontend, com dados em memória vindos de `mocks/` por `services/`. `domain/` tem as regras puras; `stores/data.ts` é a fonte única (`allLessons`, `allTasks`, `allNotifications`, com visões operacionais); `features/` e `views/` são a interface. Relógio em `app/clock.ts`. Não há camada `data/` de repositórios nem `supabase/`.

## Estrutura planejada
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

## Estrutura atual (Etapa 2)
Acréscimos sobre a Etapa 1: `domain/time.ts` (fuso), `domain/tasks.ts`, `domain/notifications.ts`, `domain/summary.ts`; `features/tasks/` (TaskPanel, TaskList, TaskItem, TaskDetailDrawer, labels), `features/notifications/NotificationsPanel.vue`, `features/calendar/StudentFilter.vue`; `components/ErrorState.vue` e `DataState.vue` (carregando, erro e conteúdo); `mocks/tasks.ts`; `stores/data.ts` (dados e ações simuladas) e `stores/agenda.ts` (data selecionada, visão e filtro por aluno). `WeekPlanner` aceita `mode="week" | "day"`. Os drawers de aula e tarefa ficam no `AppShell`, abertos por `stores/ui.ts`.

## Fuso horário
- Fuso oficial: `America/Sao_Paulo`, definido em `domain/time.ts` com `@date-fns/tz` 1.5 (`TZDate`), compatível com date-fns 4 e sem outras dependências. A alternativa nativa (`Intl.DateTimeFormat` com `timeZone`) só resolve a formatação; somar dias, achar início de semana ou comparar dias continuaria dependendo do fuso do navegador.
- Toda função de `domain/calendar.ts` converte a entrada com `toSP` antes de calcular. Os testes rodam iguais com `TZ=UTC`, `Asia/Tokyo` e `America/Los_Angeles`.
- O Brasil não tem horário de verão desde 2019; a biblioteca usa o banco de fusos, então datas antigas continuam corretas.

## Restrições de custos e infraestrutura
Orçamento mensal pretendido: **US$ 0** (ver `CLAUDE.md`).
- **Supabase Free:** respeitar as cotas vigentes de banco, Storage, Auth, transferência, Edge Functions e execuções agendadas (https://supabase.com/pricing), conferindo os números na Etapa 6. O plano gratuito pode pausar projetos inativos e não inclui backups automáticos.
- **Backup sem custo [P]:** exportação periódica feita pela própria professora (JSON/CSV pela aplicação) e `pg_dump` agendado fora do Supabase, guardados em um disco ou Drive dela; testar a restauração antes do lançamento (Etapa 9). O arquivo de backup contém dados de alunos e deve ficar privado.
- **Pausa por inatividade [P]:** abrir o app ao menos uma vez por semana ou agendar uma consulta leve gratuita; avaliar na Etapa 6.
- **Alertas de consumo [P, não implementados]:** avisar em 70%, 85% e 95% de cada cota (banco, Storage, transferência, execuções).
- **Sem redundância:** não guardar o mesmo arquivo duas vezes (um DOCX por versão de aula) e limpar versões antigas só com autorização.

### Vercel e uso profissional
Nos documentos da Vercel (fair use e plano Hobby), o plano Hobby é restrito a **uso pessoal e não comercial**; uso comercial exige Pro ou Enterprise, que são pagos. Como a professora usará o app em sua atividade profissional remunerada, **o plano gratuito provavelmente não é permitido** (a interpretação final é da Vercel; vale perguntar ao suporte antes de publicar com dados reais). Nada foi alterado na hospedagem.
Alternativas gratuitas a avaliar, sem migrar sem autorização: **Cloudflare Pages** (o site oficial informa sites, assentos, requisições e banda ilimitados; confirmar nos termos que o uso comercial é permitido) e **Netlify Free** (fontes de terceiros indicam uso comercial permitido, com 100 GB de banda e cota de créditos; confirmar nos termos). O app é uma SPA estática, então a mudança seria apenas de hospedagem; o `vercel.json` precisaria de equivalente.

## Desempenho do calendário
O índice `Map<AAAA-MM-DD, Lesson[]>` é construído em `stores/agenda.ts` (uma vez por mudança de aulas ou filtro) e compartilhado por Home e Calendário. `dayKey` (em `domain/time.ts`) usa um `Intl.DateTimeFormat` com `America/Sao_Paulo` e coincide com a data de `toSP` (coberto por teste). Medições e método: `docs/PERFORMANCE.md`.

### `shallowRef` e imutabilidade
As listas da store de dados são `shallowRef` para evitar um proxy por aula e por tarefa. A reatividade só enxerga a **troca da lista inteira**: sempre produzir uma lista nova (`map`, `filter`, `[...lista, item]`) e atribuí-la. Alterar um elemento diretamente (`lessons.value[0].status = ...`) ou chamar `push` não atualiza a interface, o índice por dia nem os indicadores. As ações atuais (`completeTask`, `markRead`, `markAllRead`) já seguem esse padrão, e `lessonIndex.test.ts` documenta o contrato.

