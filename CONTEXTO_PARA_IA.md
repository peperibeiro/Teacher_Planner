# CONTEXTO DO PROJETO — TEACHER PLANNER

Este arquivo permite que uma IA sem acesso a conversas anteriores continue o projeto. Leia-o antes de trabalhar e confirme sempre o estado real do Git e do código.

## 1. Projeto

**Teacher Planner** é uma aplicação web para uma professora de inglês (Livia) que oferece aulas particulares EAD. Organiza alunos, aulas, horários, tarefas, notificações e, em etapas futuras, informações financeiras e documentos.

- Repositório: https://github.com/peperibeiro/Teacher_Planner
- Branch de trabalho: `etapa-04-05-4d` (anterior: `etapa-04-05-4c` (criada de `86b2dc8`; anterior: `etapa-04-05-desenvolvimento`) (a Etapa 3 foi mesclada em `main`, `4175ec8`, `v0.3.0-alpha.1`)
- Branch principal: `main`
- Último estado: **4D.1 (seção 6.13)** sobre `efbe8bf`, com validação oficial pendente. Antes: **4D implementado (seção 6.12), com validação incompleta**, branch `etapa-04-05-4d` sobre `5553b0d`. Antes: **4C implementado e corrigido (4C.1, seção 6.10)**; **4C.2 (seção 6.11)** sobre `2f8bb6c`, aguardando revisão. Nada publicado por esta entrega; o GitHub não foi consultado.
- Idioma da interface: português brasileiro.
- Fuso fixo: `America/Sao_Paulo`.
- Orçamento: US$ 0/mês; não adicionar serviços, APIs ou dependências pagas sem aprovação.

## 2. Fontes de verdade e como começar

A ordem de verificação é:
1. Código real e `package.json`/`package-lock.json` da branch em que está trabalhando.
2. `CLAUDE.md` e documentos em `docs/`.
3. Este contexto, que é um índice de continuidade e pode ficar desatualizado.
4. Prompt específico da tarefa atual.

Antes de modificar:
- Confira `git status`, branch, `git log --oneline --decorate -10` e `git rev-parse HEAD`.
- Consulte o GitHub em modo somente leitura e compare com o bundle. Em 24/12/2026, `main` remoto estava em `4175ec8` e a branch de desenvolvimento não estava publicada.
- Nunca presuma acesso automático ao GitHub. Se indisponível, diga isso e trabalhe apenas com arquivos fornecidos, sem inventar estado remoto.
- Não fazer push, merge, force push ou escrita remota sem autorização expressa.
- Não descartar alterações locais.

## 3. Tecnologias e arquitetura

- Vue 3, TypeScript, Vite, Pinia, Vue Router e CSS.
- Vitest para testes; Playwright/Chromium quando necessário.
- `@date-fns/tz` para regras temporais em `America/Sao_Paulo`.
- ESLint e `vue-tsc` para lint e typecheck.
- Node exigido pelo projeto: verificar `package.json` e README; a versão mínima é Node 22.18 na linha 22, ou 24.11+ (`ast-walker-scope`, dependência do Vue Router).
- Comandos: `npm ci`, `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- Store principal: `src/stores/data.ts`; estado de agenda/filtros em `src/stores/agenda.ts`; dados de exemplo em `src/mocks/` e serviços em `src/services/`.
- Regras puras em `src/domain/`; UI em `src/views/`, `src/features/`, `src/components/` e `src/layout/`.
- Listas da store usam `shallowRef`: substituir arrays completos, não mutar internamente com `push` ou atribuição em elementos.
- Calendário usa índice por dia (`indexLessonsByDay`/`lessonsForDay`). Não colocar `lessonsOnDay` O(n) em loops de renderização nem criar `TZDate` repetidamente durante render.

## 4. Regras de negócio que não podem ser quebradas

### Aulas e horários
- Duração em múltiplos de 30 minutos, mínimo 30 e máximo 480; não existe aula de 45 minutos.
- Conflitos consideram sobreposição real de intervalos. Aulas apenas encostadas não conflitam. Aulas canceladas não bloqueiam outros horários ou alunos, mas **protegem o próprio aluno naquela data e hora de início** (a recorrência não recria). Exceção (4C.2): **avulsa** cancelada ou removida não protege nem bloqueia.
- Reposição do próprio aluno no mesmo início: a aula regular não é criada e a prévia avisa. Sobreposição parcial bloqueia.
- A janela cria o que não conflita e informa o resto; conflitos entre programações além de 90 dias também são verificados. Edição que não muda a programação não fica presa a conflito antigo.
- Cada operação usa a hora atual (`nowSP()`), nunca a do carregamento.
- Fuso `America/Sao_Paulo`; não depender do fuso local do navegador para regras de negócio.
- Recorrência semanal, IDs estáveis, `validFrom`/`validUntil`, geração limitada a 90 dias futuros.
- Mudanças preservam histórico; aulas concluídas, canceladas, com relatório ou protegidas não podem ser sobrescritas pela regeneração.

### Alunos
- Status `active` ou `paused`.
- **Nenhuma aula acontece durante uma pausa** (sobreposição de qualquer trecho, inclusive pela meia-noite; `domain/pauses.ts`). A pausa não é registrada enquanto houver aula agendada futura no período; nada é cancelado ou removido automaticamente. Só a pedido explícito (`withdrawRegular`) as ocorrências regulares intocadas são retiradas; elas não são recuperadas dentro do período pausado, e a reativação gera aulas somente a partir do retorno. Reposição, aula alterada, avulsa ou com relatório precisa ser cancelada, reagendada ou removida antes. Não se repõe nem se move aula para dentro de pausa. Reativação não gera aulas retroativas.
- **Aula agendada (normal ou reposição) não ganha início no passado.** Mudar só a duração de uma aula passada continua permitido.
- **Desfazer remoção** revalida pausa, programação e conflitos; inválido, a aula continua removida. O valor congelado original é mantido.
- **Tarefas:** "Verificar faltas" só fica pendente com falta do aluno; "Avaliar aula" só para aula concluída (criada ou reaberta ao concluir; cancelada se virar falta ou cancelamento). "Resolver cancelamento" não é afetada.
- Meet e Drive são links individuais por aluno; não criar link global da professora.
- Preferência de cobrança por ausência: `unset | charge | no_charge`; sem efeitos financeiros nesta etapa.
- Valores em centavos inteiros. **Cada aula congela o seu (`Lesson.priceCents`)**; o aluno tem `priceHistory` com vigências (`domain/price.ts`). Mudança de valor tem data própria (padrão hoje) e só altera aulas normais **recorrentes** futuras, agendadas e sem histórico (a avulsa mantém o valor do agendamento). Reposição vale 0: a cobrança é da original.
- Sem Supabase, autenticação ou persistência antes da Etapa 6. Dados ainda ficam em memória e reiniciar a aplicação repõe os mocks.

### Desempenho e visual
- Preservar o índice de calendário e `shallowRef`.
- Identidade visual pastel aprovada; primária dos botões `#6B5BD2`.
- Não mudar tokens, design system, tipografia ou espaçamentos sem necessidade e autorização.
- A cor não pode ser a única identificação de aluno; usar nome/iniciais.
- Interface pt-BR e responsiva.

## 5. Etapas do roadmap

- Etapa 0 — planejamento e especificações: concluída.
- Etapa 1 — estrutura inicial e interface: concluída.
- Etapa 2 — calendário, tarefas e notificações: concluída.
- Etapa 3 — gestão de alunos: concluída (em `main`, `v0.3.0-alpha.1`).
- Etapa 4 — estados das aulas, cancelamentos, reposições e faltas: em andamento (4A e 4B concluídos; 4C implementado e testado, aguardando revisão; 4D implementado, ver 6.12; **5A é o próximo bloco**, não iniciado).
- Etapa 5 — relatórios, análises e financeiro: não iniciada.
- Etapa 6 — Supabase e persistência: não iniciada.
- Etapa 7 — documentos DOCX: não iniciada.
- Etapa 8 — automações e PWA: não iniciada.
- Etapa 9 — QA final, segurança e produção: não iniciada.

Não iniciar uma etapa futura antes de concluir a atual.

## 6. Estado funcional da Etapa 3

**Implementado:** listagem com busca, filtros e ordenação; cadastro e edição com prévia e descarte seguro; pausa e reativação; perfil com calendário individual (mensal, semanal, diário); recorrência, reconciliação e conflitos; valor por aula com vigência; resumo semanal; rotas `/alunos`, `/alunos/novo`, `/alunos/:id`, `/alunos/:id/editar`. A professora é identificada como Livia (`demoTeacher`).

**Onde ficam as regras:** `domain/{reconcile,studentPlan,price,horizon,conflicts,schedule,studentStatus}.ts`; relógio em `app/clock.ts` e `stores/data.ts`; fechamento de painéis em `app/panels.ts`. Regressões em `src/integration/`.

A etapa está concluída. Não há registro neste repositório de QA com leitor de tela ou celular real.

**Auditoria (Tarefa 11):** `docs/ETAPA_03_AUDIT.md` é o registro histórico do diagnóstico; todos os achados A, M e B foram tratados na Tarefa 12 (handoff, seção 25).

## 6.1. Tarefa 4A.1 (24/12/2026): conclusão e faltas
Regras em `domain/lessonOutcome.ts`, ação `setLessonOutcome` na store, interface em `features/calendar/{LessonOutcomeActions.vue,useLessonOutcome.ts}`. Commit `f5747ec`, base `4175ec8`. Na entrega original não houve execução de testes; eles foram executados depois, na 4A.2 (665/665). O resultado registrado muda só `Lesson.status`.

## 6.2. Tarefa 4A.2 (24/12/2026): cancelamento
Regras em `domain/cancellation.ts`; ação `cancelLesson` na store; interface em `features/calendar/{LessonCancelActions.vue,useLessonCancel.ts}`; testes em `features/calendar/lessonCancel.test.ts`. `Lesson.cancellation` guarda motivo, responsável, momento e situação anterior. Commit `ec95b6e` (683/683).

## 6.3. Correções finais da 4A.2 (24/12/2026)
- `Lesson.resolution` (`pending | makeup_scheduled | lost`), iniciado em `pending` ao cancelar e exibido nos detalhes da aula. É independente do estado da tarefa.
- A cancelada de exemplo (Pedro) tem motivo, responsável, momento, situação anterior e resolução; a tarefa de exemplo nasce no momento do cancelamento.
- A confirmação explica: fica no histórico, tarefa de resolução, remarcar ou perdida depois, ainda não executados.
- Cancelar aula que estava como falta do aluno cancela o `absence_alert` pendente dela; concluídos e outros alertas não mudam.
- README, roteiro, especificação, modelo de dados, decisões e este contexto atualizados. Dependências e lockfile inalterados.

### Limitações e pontos para a 4A.3 ou 4B
- No exemplo, a aula cancelada de Pedro já tem uma reposição marcada, mas a resolução é `pending` (pedido desta tarefa). Na 4B ela deve passar a `makeup_scheduled`.
- Se a falta for antes corrigida para "concluída" ou "falta da professora" e só depois cancelada, o alerta de falta continua pendente (a regra vale para a situação anterior imediata).
- Reposição e aula perdida não existem (4B); "Resolver cancelamento" não pode ser concluída.
- `CLAUDE.md` agora descreve a convenção `all*` (fonte) e visões derivadas (corrigido na 4A.4).
- QA visual e manual pela responsável.

A 4A.2 corrigida foi aprovada pela responsável (`ea9a11a`).

## 6.4. Tarefa 4A.3 (24/12/2026): alteração individual de data, horário e duração
Regras em `domain/lessonChange.ts` (`planLessonChange`); ações `previewLessonChange` e `changeLesson` na store; interface em `features/calendar/{LessonChangeActions.vue,useLessonChange.ts}`, no painel de detalhes; testes em `features/calendar/lessonChange.test.ts`.

- **Identidade:** `lesson.id` (`aluno:regra:data:HHmm`, da origem) nunca muda nem é recalculado. `Lesson.origin {start, durationMinutes}` é gravado na primeira alteração.
- **Exceções e reconciliação:** aula com `origin` não é editável pelo reconciliador; se recorrente, ocupa o instante atual e o de origem (`heldInstants`). Sobrevive a ampliação da janela, mudança ou remoção da regra, pausa e reativação, inclusive além de 90 dias. As demais ocorrências seguem a programação.
- **Estados:** agendada altera; concluída e falta corrigem com confirmação (sem terminar no futuro); cancelada não. Reposição agendada mantém `kind`, `makeupForId` e valor zero.
- **Conflitos:** `detectConflicts` (o mesmo de sempre) contra aulas não canceladas e a programação ainda sem aula criada em volta da data. Recusado, nada é salvo.
- **Tarefas:** só pendentes daquela aula (plano: início − 3 dias; avaliação: fim + 30 min; alerta de falta: texto). IDs, concluídas, canceladas, "Resolver cancelamento" e notificações guardadas não mudam.
- **Arquivos alterados:** `domain/{lessonChange (novo),reconcile,studentStatus,tasks,types}.ts`, `stores/data.ts`, `mocks/tasks.ts`, `features/calendar/{LessonChangeActions.vue,useLessonChange.ts,lessonChange.test.ts (novos),LessonDetailDrawer.vue}`, `features/students/labels.ts` e documentação. Dependências e lockfile inalterados.

### Limitações da 4A.3
- Se a programação mudar o horário da regra no dia de origem (ex.: 09:00 → 10:00), a aula regular nova daquela semana também é criada, além da exceção (mesmo comportamento das outras aulas protegidas). Decisão da responsável.
- Aula alterada dentro de um período de pausa continua na agenda.
- A verificação de conflito ao editar ou reativar um aluno, além de 90 dias, compara só programações; uma exceção levada para lá aparece quando a janela chegar.
- Notificações refletem o texto da tarefa: a de uma pendente passa a mostrar a nova data; tarefas concluídas mantêm o texto antigo.
- Testes sem DOM; o formulário foi conferido no Chromium em 1440 e 375 px. QA manual pela responsável.

## 6.5. Tarefa 4A.4 (24/12/2026): remover da agenda, com desfazer
Regras em `domain/agendaRemoval.ts` (`removalBlock`, `planAgendaRemoval`, `planAgendaRestore`, `isOperational`); ações `lessonRemovalBlock`, `removeLessonFromAgenda` e `restoreLessonToAgenda` na store; aviso em `stores/toast.ts` + `components/ToastHost.vue`; fluxo em `features/calendar/{lessonRemoval.ts,useLessonRemoval.ts,LessonRemoveActions.vue}`, no painel de detalhes. Testes: `domain/agendaRemoval.test.ts` (25) e `features/calendar/lessonRemoval.test.ts` (34).

- **Modelo:** `Lesson.agendaRemoval {removedAt, previousStatus, taskIds}`. `status` **não muda** (não existe `removed` em `LessonStatus`); `id`, `origin`, `ruleId`, `priceCents`, `kind`, `makeupForId` ficam como estavam. Não é cancelamento (sem `resolution`, sem tarefa de resolução), nem falta, nem exclusão física.
- **Fonte única:** `store.allLessons` guarda todas, inclusive as removidas; `store.lessons` é a visão operacional (sem removidas), no padrão de `allTasks`/`tasks`. Calendários, planner, perfil, resumos, estimativas e o índice por dia usam `lessons`; recorrência, `planContext` e as regras de ação recebem `allLessons`. Escrever sempre em `allLessons`, substituindo a lista.
- **Elegibilidade:** só `scheduled` sem `hasReport`, futura ou passada. Bloqueadas: concluída, cancelada, falta do aluno e da professora, com relatório, já removida e **reposição cuja original está cancelada** (`makeup_of_cancelled`, mensagem aponta a Etapa 4B). A interface esconde a seção quando a aula não é elegível, e mostra o motivo no caso da reposição.
- **Recorrência:** a removida nunca é editável pelo reconciliador (`isEditableFuture`), segura o instante atual e o de origem (`heldInstants`), e fica fora de prévias (`preserved`), do aviso de reposição, do horizonte, do índice de conflitos e do reajuste de preço (`planReprice`; o preço congelado não muda). Não reaparece ao ampliar a janela, repetir a reconciliação, mudar duração ou horário da programação, remover a regra, nem para aula movida pela 4A.3 (nem na data original nem na nova).
- **Cancelar, alterar e registrar resultado** tratam a removida como inexistente (`not_found`).
- **Tarefas e notificações:** as tarefas **pendentes** da aula (exceto "Resolver cancelamento") viram `cancelled` e seus ids ficam em `agendaRemoval.taskIds`; concluídas e canceladas antigas não mudam; nada é criado ou apagado. Ao desfazer só essas voltam a `pending` (mesmo id, prazo e notificação, sem duplicar). Tarefas canceladas aparecem na aba "Canceladas".
- **Desfazer:** apaga o registro e a **mesma** aula volta como estava. Desfazer de novo é recusado (`not_removed`). Se surgiu conflito depois da remoção, a aula continua removida e o aviso diz com quem; a verificação inclui ocorrências das programações ainda não geradas em volta da data (`pendingOccurrences`, também além dos 90 dias), com as exceções individuais. Funciona depois que o painel fecha (o aviso guarda uma função das stores).
- **Interface:** o botão "Remover da agenda" fica separado das outras ações, sem modal. Ao remover, o painel fecha e aparece o aviso "Aula removida da agenda." com "Desfazer" (~6 s, `TOAST_MS`). O foco vai para "Desfazer"; o aviso pausa com o mouse ou com foco que a pessoa move; os avisos com "Desfazer" se empilham e nenhum aviso os substitui, cada um com o seu prazo (um aviso sem ação só substitui outro sem ação); região ao vivo (`role="status"`, erros `alert`).
- **Arquivos:** novos `domain/agendaRemoval.ts`, `stores/toast.ts`, `components/ToastHost.vue`, `features/calendar/{lessonRemoval.ts,useLessonRemoval.ts,LessonRemoveActions.vue}` e os dois arquivos de teste; alterados `domain/{types,reconcile,conflicts,horizon,studentPlan,lessonChange,cancellation,lessonOutcome}.ts`, `stores/data.ts`, `layout/AppShell.vue`, `features/calendar/LessonDetailDrawer.vue`, a escrita de 9 testes existentes (`data.lessons =` → `data.allLessons =`), `CLAUDE.md` e docs. Dependências e lockfile inalterados.

### Limitações da 4A.4
- Avisos de remoções seguidas têm o mesmo texto: visualmente não dizem a qual aula cada "Desfazer" pertence (o texto é o do enunciado).
- Depois que o aviso vence, não há tela para ver ou restaurar aulas removidas (fora do escopo; sem auditoria).
- Remover libera o horário e a janela pode criar, de outro aluno, uma aula que estava em conflito; se isso acontecer, desfazer é recusado com o motivo.
- Dados em memória: recarregar repõe os mocks.
- Testes sem DOM. O aviso e o fluxo foram conferidos no Chromium (1440, 768 e 375 px); a verificação achou e corrigiu dois defeitos (foco automático mantinha o aviso para sempre; token de cor inexistente deixava o aviso ilegível no celular). QA visual e manual pela responsável.
- O contexto da 4A.3 dizia "aguardando auditoria"; esta entrega a tratou como aprovada pelo enunciado da 4A.4 (registrado em `docs/DECISIONS.md`).

**Revisão de 27/12/2026 (antes da entrega final):** corrigidos dois pontos em que a implementação não cumpria o enunciado (aviso novo apagava um "Desfazer" válido; desfazer ignorava a recorrência ainda não gerada) e um teste que dependia do dia da execução (falhava aos domingos). Testes: `features/calendar/lessonRemovalAudit.test.ts` (6).

**Próximo passo registrado na 4A.4:** auditoria geral do Bloco 4A. A responsável enviou em seguida o enunciado da 4B (seção 6.6).

## 6.6. Bloco 4B (27/12/2026): reposição e aula perdida
Regras em `domain/makeup.ts` (`resolutionBlock`, `planMakeup`, `planLost`) e em `domain/cancellation.ts` (`activeMakeup`; cancelamento de reposição); ações `previewMakeup`, `scheduleMakeup` e `markLessonLost` na store; interface em `features/tasks/{CancellationResolution.vue,useCancellationResolution.ts}`, dentro do painel da tarefa; vínculos original/reposição em `features/calendar/LessonCancelActions.vue`. Testes: `features/tasks/cancellationResolution.test.ts`.

- **Reposição:** aula nova `makeup:<idOriginal>:<n>`, `kind: 'makeup'`, `makeupForId` = original, `priceCents: 0`, sem `ruleId`, `scheduled`. Começa depois de agora. Conflito contra qualquer aluno e contra a programação ainda não gerada em volta da data (`pendingOccurrences`). Original vai a `makeup_scheduled`, tarefa a `done`, notificação lida, numa única gravação.
- **Uma ativa:** qualquer reposição não cancelada (agendada, concluída ou falta) bloqueia outra.
- **Cancelar a reposição:** fica `cancelled` sem `resolution` própria; a original volta a `pending`; a **mesma** tarefa volta a `pending` (id e `createdAt` mantidos, `dueAt` = novo cancelamento) e a notificação dela a não lida.
- **Perdida:** confirmação na própria tela; original `cancelled` + `lost`; tarefa concluída; nada criado; sem desfazer.
- **Intactos:** programação semanal, valores, previsão (reposição não entra), remoção da agenda (reposição de cancelada continua bloqueada, com mensagem nova).
- **Exemplo:** o cancelamento do Pedro agora é `makeup_scheduled` com a tarefa concluída; cancelar a reposição dele (hoje, 13:00) reabre a tarefa.
- Decisões em `docs/DECISIONS.md` (27/12/2026).

### Limitações do 4B
- A reposição não gera tarefa de plano nem de avaliação (aulas novas não geram tarefas; comportamento anterior).
- Editar ou reativar um aluno compara, além de 90 dias, só programações: uma reposição distante aparece como conflito quando a janela chegar (limitação já registrada na 4A.3).
- "Aula perdida" não pode ser desfeita; não há efeito financeiro (Etapa 5).
- QA visual e manual pela responsável; sem teste com leitor de tela ou celular real.

### Defeito pré-existente encontrado (não corrigido)
- Com o navegador em fuso adiantado em relação a São Paulo (verificado com `Asia/Tokyo`), a Home mostra "Nenhuma aula neste dia" para hoje. Reproduzido igual no build da base `e699bc5`. Contraria a regra de não depender do fuso do navegador; os testes em `TZ=Asia/Tokyo` rodam sem DOM e não o pegam. Investigar `stores/agenda.ts` (`startOfDay`) e a tela.

Os Blocos 4A e 4B foram auditados (seção 6.7) e corrigidos (seção 6.8).

## 7. Validação técnica

**Bloco 4B (27/12/2026, Node 22.24):** ver os resultados na seção 6.7.

### 6.7. Resultados do 4B
Executados sobre o código final (`a84bcc6`; o commit seguinte altera só documentação): `npm ci`, `npm run lint`, `npm run typecheck` e `npm run build` sem erros; `npm test` **824/824 (45 arquivos)**, também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`. Chromium (build de produção, fuso do navegador America/Sao_Paulo, relógio fixo em 21/12/2026), 1440×900 e 375×740: validação de campo, conflito, remarcar com duplo clique, cancelar a reposição, reabrir a tarefa, cancelar a nova e marcar como perdida; sem erros no console e sem rolagem horizontal. Quatro expectativas de testes da 4A foram atualizadas porque a regra mudou (reabrir a tarefa, exemplo com reposição e dois textos).

**Atual (4A.4 revisada, 27/12/2026, Node 22.24):** `npm ci`, lint, typecheck e build sem erros; `npm test` **796/796 (44 arquivos)**, também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`. Fluxo com duas remoções e desfazer no Chromium em 1440 e 375 px.

**4A.4 antes da revisão:** registrado 790/790; em um domingo, 789/790 pelo teste dependente da data.

**4A.3 (Node 22.24):** 731/731 (41 arquivos).

**Correções da 4A.2:** 693/693 (40 arquivos).

### Histórico: Tarefa 12 (encerramento da Etapa 3)
- Antes das mudanças: lint, typecheck e 619/619 testes.
- Depois: lint, typecheck e build sem erros; `npm test` **647/647 (37 arquivos)**, também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`.
- Fumaça no Chromium do ambiente (roteiro temporário, 390 e 1440 px), repetida no código final; ver handoff, seção 25. Os testes do repositório não têm DOM.

### Limitações conhecidas (não mudar regra sem confirmar)
- Aulas são geradas só 90 dias à frente (conflitos entre programações são verificados além disso).
- O calendário mensal mostra aula que cruza a meia-noite só no dia do início.
- O previsto da Home soma canceladas, faltas e concluídas do mês; o do perfil, só futuras agendadas. Falta definir o que é cobrável.
- Resumo semanal interpretado como total de minutos da semana (a confirmar).
- Aluno pausado: conflitos do período da pausa só na reativação.
- Aula futura protegida permanece no horário antigo; o mesmo dia pode ganhar também a aula nova.
- Tarefas de aulas removidas ficam ocultas (provisório); aulas novas não geram tarefas (Etapa 4).
- O aviso nativo ao fechar pode não aparecer em iPhone/iPad.
- Dados em memória: recarregar repõe os mocks.

## 8. Histórico Git e reconstrução

O bundle original fornecido continha o histórico real até `33c5ce7` (branch `etapa-03-alunos`). O patch consolidado anterior à Tarefa 6 e o diff da Tarefa 6 permitiram reconstruir o código atual.

Como os objetos dos commits pós-`33c5ce7` não estavam no bundle original e não foram encontrados na auditoria remota da Tarefa 6, eles não podiam ser preservados com seus hashes antigos. Foram criados commits locais transparentes:
- `282df5f` — recuperação do estado consolidado anterior à Tarefa 6, aplicado a partir do patch fornecido.
- `74fadf0` — implementação da listagem, busca e filtros da Tarefa 6, aplicada a partir do diff fornecido.

Esses commits são novos commits de reconstrução; não representam nem recriam os hashes históricos ausentes. Consulte `git log` e o bundle para o histórico efetivamente transportado. Nenhum push ou merge foi feito.

A Tarefa 7 acrescentou, sobre `5751da4`: `ae9b012` (correção de reconciliação), `fca9dc1` (formulários) e `3c6a27f` (documentação). A Tarefa 7.1 (`35d931f`) veio em seguida.

A Tarefa 8 acrescentou, sobre `35d931f`: `42259c4` (interface de pausa e reativação, testes) e `62ee827` (documentação). A Tarefa 8.1 acrescentou `37b79e1` sobre `62ee827`. A Tarefa 8.2 acrescentou `6e39744`. A Tarefa 9A acrescentou `6c4a192` sobre `6e39744`. A Tarefa 9B acrescentou `449d602` sobre `6c4a192`. A Tarefa 10 acrescentou um commit de código e testes e um de documentação sobre `449d602`; e a Tarefa 10.1, um commit sobre eles, seguida de um commit apenas de documentação da auditoria (Tarefa 11), base da Tarefa 12. O bundle desta entrega contém o histórico completo (inclusive os commits `bb8bec0` e `8f1d9c2` da camada de domínio).

Na auditoria remota da Tarefa 7 (22/12/2026), `main` estava em `b2d9c18` e `etapa-03-alunos` não existia no GitHub. Sempre verificar novamente antes de qualquer ação remota.

A Tarefa 12 acrescentou sobre `0b11bdb` cinco commits de correção e testes (`aabcf2f`, `e9355d6`, `57828c3`, `546ac1f`, `079c34f`) e, depois deles, o commit de documentação (e correções da revisão) que é o HEAD daquela tarefa.

## 8.1. Etapa 4 (branch `etapa-04-05-desenvolvimento`)
| Referência | Commit |
|---|---|
| Base estável da Etapa 3 (`main`) | `4175ec87cf91680b9f98dcfdb799e9195d3432ca` |
| 4A.1 aprovada | `f5747ec7a06ac3a31c46ebf31fa3889e92f6da2e` |
| 4A.2 | `ec95b6e4bd630590ee18fd9ecc4854f7a6f5e1dc` |
| Correções da 4A.2 (código e testes) | `0047be5890c273cd2a82377f84cf0ad7aa480d7c` |
| 4A.2 aprovada (base da 4A.3) | `ea9a11ad67eab44ce4eb709cd9462c152586d020` |
| 4A.3 (código e testes) | `255d620a4a7e15764b8eeab4c9c93cdfaa103b4e` |
| 4A.3 aprovada (base da 4A.4) | `6f8d032e9fa2d750179c73f90af57c5f14a92aff` |
| 4A.4 (domínio e store) | `e632b0a3f8a146ea39f581a26f9e165cf63f986b` |
| 4A.4 (aviso e interface) | `550bb842c06dfa76c1237ec53264b648341da34e` |
| 4A.4 (documentação original) | `3b4ebdc52eeb11f2ef485aa9d5e9f4259adcb927` |
| 4A.4 (correções da revisão) | `f50a36821bcf046cc0884f199d1235b6aadb8513` |
| 4A.4 entregue (base do 4B) | `e699bc5d87a1c66e7677b278c9f77d3c424e1452` |
| 4B (domínio e store) | `1562cd45760e899373294759b07207722ee897ca` |
| 4B (interface, vínculos e testes) | `a84bcc6df9b843cd94890533b1784dd903a7ca34` |

O HEAD desta entrega é o commit seguinte ao de código e altera **somente documentação** (um arquivo não pode conter o hash do próprio commit).

## 10. Protocolo de entrega obrigatório para próximas IAs

Toda entrega deve manter o projeto fácil de transferir a outra IA sem histórico de conversa. Produzir e conferir, no mesmo HEAD:
1. `tarefa-<id>.zip`: código completo atualizado (sem `.git`, `node_modules` e temporários), incluindo este contexto.
2. `tarefa-<id>.bundle`: Git bundle verdadeiro com a branch de trabalho e a branch `main`/referência base quando disponível; validar com `git bundle verify` e `git bundle list-heads`.
3. `tarefa-<id>.patch`: um único patch consolidado desde a base que o enunciado pedir (no 4B, `e699bc5`); validar com `git apply --check` em uma cópia limpa dessa base e conferir que o resultado é a árvore do HEAD.
4. `CONTEXTO_PARA_IA.md`: atualizado, autossuficiente e correspondente ao HEAD.

Os quatro artefatos devem refletir o mesmo HEAD. Registrar o hash do HEAD no relatório e, se possível, SHA-256 dos artefatos. Não inventar histórico, hashes ou resultados de testes. Se não houver fonte Git suficiente, explicar a limitação e preservar as fontes originais.

Sempre conferir GitHub em modo somente leitura antes de implementar; não presumir que a branch local foi publicada. Não fazer push/merge sem autorização.

## 6.7. Auditoria 4A + 4B (27/12/2026)
Relatório: `docs/AUDITORIA_4A_4B.md`. Base `8f07bde`; só documentação foi alterada. 824/824 em três fusos; lint, typecheck e build sem erros.

Confirmado: A1 (desfazer remoção apaga a aula após pausa ou mudança de programação), A2 (alerta de falta obsoleto após correção), A3 (conflito com exceções além de 90 dias só aparece depois), B1 (desfazer mantém valor antigo), B2 (reposição pode ser movida para o passado). Nenhum crítico ou alto.

Aguardam decisão: exceção x mudança de recorrência; aula ou reposição em pausa; mover agendada para o passado; avaliação pendente após falta. A "Home vazia em Tóquio" só se reproduz com o relógio simulado do Playwright; não usar `page.clock` nas conferências.

Os achados e as decisões acima foram tratados na seção 6.8.

## 6.8. Correções finais da auditoria 4A/4B (27/12/2026)
A1, A2, A3 e B2 corrigidos; B1 resolvido por decisão (valor original mantido); pausas e passado decididos (regras na seção 4, que substituem o que as seções anteriores dizem, inclusive "aluno pausado pode receber reposição"). `npm test` 853/853 (46 arquivos) em São Paulo, Tóquio e Los Angeles; lint, typecheck e build sem erros; Chromium 1440 e 375 px (pausa bloqueada e com a opção; mover para o passado). Testes: `src/integration/correcoes4ab.test.ts`.

**Limitações:** a opção de retirar aulas regulares no painel de pausa (desmarcada por padrão, com confirmação da pausa) foi aprovada pela responsável em 27/12/2026; a verificação além de 90 dias ainda pode acusar, pela comparação de programações, uma ocorrência que foi movida; aulas avulsas não existem no domínio; dados em memória.

**Próximo passo:** revisão e integração manual pela responsável. Não iniciar o 4C sem pedido.

## 6.9. Bloco 4C (27/12/2026): aulas avulsas e duplo clique
4A e 4B concluídos.

- **Avulsa:** `domain/{oneOffLesson,oneOff}.ts`; ações `previewOneOff`/`createOneOff` (mesma função); `features/calendar/{OneOffLesson.vue,useOneOffLesson.ts}` na tela Calendário e no perfil. ID `single:<aluno>:<data>:<HHmm>:<n>`; `normal`, `scheduled`, `priceOn` congelado, sem `ruleId`/`origin`/`makeupForId`, sem tarefas no cadastro. `planLessonChange` não grava `origin` nela; `planReprice` a ignora.
- **Ações existentes:** as mesmas das demais aulas. Concluir cria a tarefa de avaliação e cancelar cria "Resolver cancelamento" (regras já existentes).
- **Duplo clique:** `MonthCalendar.vue` + `features/calendar/dayActivation.ts`; vale o dia do primeiro clique (a grade pode trocar de mês). Uma aula emite `open` (a tela grava `ui.openLessonId`); zero ou várias emitem `reveal` e a tela rola até `TodayLessons` (na Home, a lista dentro do planner).
- **Validação:** `npm test` ver relatório da entrega; lint, typecheck e build sem erros; Chromium 1440 e 375 px (toque emulado, sem celular real nem leitor de tela).
- **Limitações:** o botão de cadastro não existe na Home; os testes de duplo clique são sem DOM; dados em memória.

## 6.10. Correções 4C.1 (27/12/2026)
- **Preço no formulário:** `useOneOffLesson.price` (`priceOn` na data, em BRL), atualizado com aluno e data; a criação grava o mesmo valor, congelado.
- **Programação x avulsa:** `silentlyHolds` (`domain/reconcile.ts`) faz a avulsa ativa não ocupar o instante em silêncio, na janela e em `knownFarConflicts`; a ocorrência regular chega a `detectConflicts` e bloqueia a mudança. `describeConflict` devolve `oneOffDate`, exibido na prévia da edição e na reativação. Avulsa cancelada ou removida segue protegendo o instante. `knownFarConflicts` passou a olhar também o último dia da janela (virada da meia-noite).
- **Limitação:** aulas regulares alteradas individualmente mantêm a regra anterior (no mesmo instante, a nova ocorrência é omitida sem aviso).
- **Validação:** testes de `integration`, `domain`, `calendar`, `students` e `stores` (749, em São Paulo), lint, typecheck e build sem erros; Chromium 1440 e 375 px. Testes novos: `src/integration/correcoes4c.test.ts`. A suíte completa não foi repetida.

## 6.11. Correções 4C.2 (27/12/2026)
Substitui o que a 6.10 diz sobre `silentlyHolds`, avulsa cancelada ou removida e a limitação das aulas alteradas.
- `heldInstants` (`domain/reconcile.ts`) é o único ponto: avulsa não segura instante; recorrente deslocada e ativa segura só a origem; as demais como antes. Vale para a janela, a checagem além de 90 dias e `pendingOccurrences`.
- Sobreposição chega a `detectConflicts` e bloqueia; `describeConflict` devolve `exception {kind: 'avulsa' | 'alterada', date}`, exibido na edição e na reativação.
- D1 mantida: sem sobreposição, a ocorrência da mesma semana é criada. Janela de 90 dias inalterada.
- **Atenção:** a frase do `CLAUDE.md` "cancelada protege aluno + data + início" não vale para avulsas (decisão em `docs/DECISIONS.md`).
- **Validação:** testes de `integration`, `domain`, `calendar`, `students`, `tasks` e `stores` (786, em São Paulo), lint, typecheck e build sem erros. Sem conferência visual nesta correção; a suíte completa não foi repetida.

## 6.12. Bloco 4D (27/12/2026): arquivar e restaurar alunos
- Regras: `domain/archive.ts` (`planArchive`) e `planRestoreStudent` em `domain/studentPlan.ts`; `blockedPeriods`/`isArchivedFor` em `domain/pauses.ts`. Store: `previewArchive`, `archiveStudent`, `previewRestoreStudent`, `restoreStudent`. UI: `features/students/{StudentArchiveDrawer.vue,useArchiveDialog.ts}`, perfil, cartão e filtro "Arquivados". Testes: `src/integration/arquivamento4d.test.ts`.
- Aulas retiradas ao arquivar: ver 6.13 (substitui a regra original, em que não voltavam).
- **Validação incompleta:** sem rede nem dependências, **não foram executados Vitest, ESLint, `vue-tsc`, build nem conferência visual**. Feito: `tsc` estrito em `src/domain` (tipos de `date-fns` substituídos) e os testes sem DOM com `bun test` e substitutos mínimos de Vue, Pinia e date-fns: 17/17 novos passaram; 729 passaram e 90 falharam no total, com o mesmo conjunto de falhas da base `5553b0d` (limites dos substitutos). Os `.vue` não foram compilados.
- **Antes de integrar:** `npm ci && npm run lint && npm run typecheck && npm test && npm run build` e conferir arquivar/restaurar em 1440 e 375 px.

## 6.13. 4D.1 (27/12/2026): restauração da agenda
**Aprovado funcionalmente pela responsável** (aula já iniciada não volta; conflito bloqueia tudo). Falta a validação oficial antes da integração.
- `agendaRemoval.byArchive` marca a remoção feita pelo arquivamento. `planRestoreStudent` desfaz, via `planAgendaRestore`, as marcadas de aluno antes ativo, ainda não iniciadas e da data de retorno em diante (mesmas aulas, ids e tarefas); a recorrência completa o que faltar. Anteriores e remoções manuais continuam removidas; conflito bloqueia tudo. Aluno antes pausado não recupera nada.
- **Validação oficial não executada** (sem acesso ao registro npm): Vitest, ESLint, `vue-tsc`, build e conferência visual seguem pendentes. Auxiliar, não oficial: `tsc` estrito em `src/domain` e `bun test` com substitutos (22/22 do arquivamento; 734 passam e 90 falham no total, mesmo conjunto de falhas da base `5553b0d`). Os `.vue` não foram compilados.
- **Antes de integrar:** `npm ci && npm run lint && npm run typecheck && npm test && npm run build`.
