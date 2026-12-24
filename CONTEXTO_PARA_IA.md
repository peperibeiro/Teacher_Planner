# CONTEXTO DO PROJETO — TEACHER PLANNER

Este arquivo permite que uma IA sem acesso a conversas anteriores continue o projeto. Leia-o antes de trabalhar e confirme sempre o estado real do Git e do código.

## 1. Projeto

**Teacher Planner** é uma aplicação web para uma professora de inglês (Livia) que oferece aulas particulares EAD. Organiza alunos, aulas, horários, tarefas, notificações e, em etapas futuras, informações financeiras e documentos.

- Repositório: https://github.com/peperibeiro/Teacher_Planner
- Branch de trabalho: `etapa-04-05-desenvolvimento` (a Etapa 3 foi mesclada em `main`, `4175ec8`, `v0.3.0-alpha.1`)
- Branch principal: `main`
- Último estado: Tarefa 4A.2 (cancelamento de aulas). HEAD: `git rev-parse HEAD` após clonar o bundle. Não presuma que está publicado no GitHub.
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
- Consulte o GitHub em modo somente leitura e compare branches/commits com o bundle local. A última auditoria em 22/12/2026 (e as de 24/12/2026, inclusive a da Tarefa 9B) encontrou `main` em `b2d9c18` e não encontrou a branch `etapa-03-alunos` no remoto; essa informação é histórica e deve ser verificada novamente.
- Nunca presuma acesso automático ao GitHub. Se indisponível, diga isso e trabalhe apenas com arquivos fornecidos, sem inventar estado remoto.
- Não fazer push, merge, force push ou escrita remota sem autorização expressa.
- Não descartar alterações locais.

## 3. Tecnologias e arquitetura

- Vue 3, TypeScript, Vite, Pinia, Vue Router e CSS.
- Vitest para testes; Playwright/Chromium quando necessário.
- `@date-fns/tz` para regras temporais em `America/Sao_Paulo`.
- ESLint e `vue-tsc` para lint e typecheck.
- Node exigido pelo projeto: verificar `package.json` e README; documentação atual indica Node 22.13+.
- Comandos: `npm ci`, `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- Store principal: `src/stores/data.ts`; estado de agenda/filtros em `src/stores/agenda.ts`; dados de exemplo em `src/mocks/` e serviços em `src/services/`.
- Regras puras em `src/domain/`; UI em `src/views/`, `src/features/`, `src/components/` e `src/layout/`.
- Listas da store usam `shallowRef`: substituir arrays completos, não mutar internamente com `push` ou atribuição em elementos.
- Calendário usa índice por dia (`indexLessonsByDay`/`lessonsForDay`). Não colocar `lessonsOnDay` O(n) em loops de renderização nem criar `TZDate` repetidamente durante render.

## 4. Regras de negócio que não podem ser quebradas

### Aulas e horários
- Duração em múltiplos de 30 minutos, mínimo 30 e máximo 480; não existe aula de 45 minutos.
- Conflitos consideram sobreposição real de intervalos. Aulas apenas encostadas não conflitam. Aulas canceladas não bloqueiam outros horários ou alunos, mas **protegem o próprio aluno naquela data e hora de início** (a recorrência não recria).
- Reposição do próprio aluno no mesmo início: a aula regular não é criada e a prévia avisa. Sobreposição parcial bloqueia.
- A janela cria o que não conflita e informa o resto; conflitos entre programações além de 90 dias também são verificados. Edição que não muda a programação não fica presa a conflito antigo.
- Cada operação usa a hora atual (`nowSP()`), nunca a do carregamento.
- Fuso `America/Sao_Paulo`; não depender do fuso local do navegador para regras de negócio.
- Recorrência semanal, IDs estáveis, `validFrom`/`validUntil`, geração limitada a 90 dias futuros.
- Mudanças preservam histórico; aulas concluídas, canceladas, com relatório ou protegidas não podem ser sobrescritas pela regeneração.

### Alunos
- Status `active` ou `paused`.
- Pausas impedem geração de aulas dentro do período; reativação não gera aulas retroativas durante a pausa.
- Meet e Drive são links individuais por aluno; não criar link global da professora.
- Preferência de cobrança por ausência: `unset | charge | no_charge`; sem efeitos financeiros nesta etapa.
- Valores em centavos inteiros. **Cada aula congela o seu (`Lesson.priceCents`)**; o aluno tem `priceHistory` com vigências (`domain/price.ts`). Mudança de valor tem data própria (padrão hoje) e só altera aulas normais futuras, agendadas e sem histórico. Reposição vale 0: a cobrança é da original.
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
- Etapa 3 — gestão de alunos: mesclada em `main`.
- Etapa 4 — estados das aulas, cancelamentos, reposições e faltas: em andamento (4A.1 e 4A.2 feitas; 4A.3 e 4B não iniciadas).
- Etapa 5 — relatórios, análises e financeiro: não iniciada.
- Etapa 6 — Supabase e persistência: não iniciada.
- Etapa 7 — documentos DOCX: não iniciada.
- Etapa 8 — automações e PWA: não iniciada.
- Etapa 9 — QA final, segurança e produção: não iniciada.

Não iniciar uma etapa futura antes de concluir a atual.

## 6. Estado funcional da Etapa 3

**Implementado:** listagem com busca, filtros e ordenação; cadastro e edição com prévia e descarte seguro; pausa e reativação; perfil com calendário individual (mensal, semanal, diário); recorrência, reconciliação e conflitos; valor por aula com vigência; resumo semanal; rotas `/alunos`, `/alunos/novo`, `/alunos/:id`, `/alunos/:id/editar`. A professora é identificada como Livia (`demoTeacher`).

**Onde ficam as regras:** `domain/{reconcile,studentPlan,price,horizon,conflicts,schedule,studentStatus}.ts`; relógio em `app/clock.ts` e `stores/data.ts`; fechamento de painéis em `app/panels.ts`. Regressões em `src/integration/`.

**Pendente:** QA visual, responsivo, teclado, leitor de tela e celular real pela responsável. Não marcar a Etapa 3 como concluída antes disso. Não iniciar a Etapa 4 sem pedido.

**Auditoria (Tarefa 11):** `docs/ETAPA_03_AUDIT.md` é o registro histórico do diagnóstico; todos os achados A, M e B foram tratados na Tarefa 12 (handoff, seção 25).

## 6.1. Tarefa 4A.1 (24/12/2026)

Base: `main` em `4175ec8` (tag `v0.3.0-alpha.1`). Branch local `tarefa-4a1-conclusao-faltas`, sem push. Regras em `domain/lessonOutcome.ts`, ação `setLessonOutcome` na store, interface em `features/calendar/{LessonOutcomeActions.vue,useLessonOutcome.ts}`. **Testes, typecheck, lint e build não foram executados** (ambiente sem dependências): rodar antes de integrar. O enunciado recebido estava cortado no item 5 dos testes. Pendente: efeito do resultado sobre tarefas (ex.: alerta de falta continua após corrigir a aula).

## 6.2. Tarefa 4A.2 (24/12/2026): cancelamento
Regras em `domain/cancellation.ts`; ação `cancelLesson` na store; interface em `features/calendar/{LessonCancelActions.vue,useLessonCancel.ts}`; testes em `features/calendar/lessonCancel.test.ts`. Regras na especificação (3.3) e em `DECISIONS.md`. `Lesson.cancellation` guarda motivo, responsável, momento e situação anterior.

Validação (Node 22): lint, typecheck e build sem erros; `npm test` 683/683 (40 arquivos), também em Tóquio e Los Angeles; a 4A.1, antes não testada, passou com 665/665; fluxo no Chromium em 375 e 1440 px.

Pendências: reposição e "aula perdida" (4B); o alerta de falta pendente continua se a aula com falta for cancelada (regra não definida); o previsto da Home ainda soma canceladas; a cancelada de exemplo nos mocks não tem motivo registrado. O prompt completo da 4A.2 chegou truncado e foi completado por esclarecimentos da responsável.

**Próxima tarefa:** aguardar a revisão da responsável. Não iniciar a 4A.3 sem pedido.

## 7. Validação técnica (Tarefa 12, 24/12/2026, Node 22)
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

A Tarefa 12 acrescentou sobre `0b11bdb` cinco commits de correção e testes (`aabcf2f`, `e9355d6`, `57828c3`, `546ac1f`, `079c34f`) e, depois deles, o commit de documentação (e correções da revisão) que é o HEAD.

## 10. Protocolo de entrega obrigatório para próximas IAs

Toda entrega deve manter o projeto fácil de transferir a outra IA sem histórico de conversa. Produzir e conferir, no mesmo HEAD:
1. `tarefa-<id>.zip`: código completo atualizado (sem `.git`, `node_modules` e temporários), incluindo este contexto.
2. `tarefa-<id>.bundle`: Git bundle verdadeiro com a branch de trabalho e a branch `main`/referência base quando disponível; validar com `git bundle verify` e `git bundle list-heads`.
3. `tarefa-<id>.patch`: um único patch consolidado desde a base estável (`4175ec8`); validar com `git apply --check` em uma cópia limpa da base correspondente.
4. `CONTEXTO_PARA_IA.md`: atualizado, autossuficiente e correspondente ao HEAD.

Os quatro artefatos devem refletir o mesmo HEAD. Registrar o hash do HEAD no relatório e, se possível, SHA-256 dos artefatos. Não inventar histórico, hashes ou resultados de testes. Se não houver fonte Git suficiente, explicar a limitação e preservar as fontes originais.

Sempre conferir GitHub em modo somente leitura antes de implementar; não presumir que a branch local foi publicada. Não fazer push/merge sem autorização.
