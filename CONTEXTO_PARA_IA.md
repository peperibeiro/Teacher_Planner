# CONTEXTO DO PROJETO — TEACHER PLANNER

Este arquivo permite que uma IA sem acesso a conversas anteriores continue o projeto. Leia-o antes de trabalhar e confirme sempre o estado real do Git e do código.

## 1. Projeto

**Teacher Planner** é uma aplicação web para uma professora de inglês (Livia) que oferece aulas particulares EAD. Organiza alunos, aulas, horários, tarefas, notificações e, em etapas futuras, informações financeiras e documentos.

- Repositório: https://github.com/peperibeiro/Teacher_Planner
- Branch de trabalho: `etapa-03-alunos`
- Branch principal: `main`
- Último estado documentado nesta exportação: consulte `git rev-parse HEAD` após clonar o bundle. O código Tarefa 6 foi reconstruído a partir dos arquivos fornecidos; não presuma que está publicado no GitHub.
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
- Conflitos consideram sobreposição real de intervalos. Aulas apenas encostadas não conflitam. Aulas canceladas não bloqueiam horários.
- Fuso `America/Sao_Paulo`; não depender do fuso local do navegador para regras de negócio.
- Recorrência semanal, IDs estáveis, `validFrom`/`validUntil`, geração limitada a 90 dias futuros.
- Mudanças preservam histórico; aulas concluídas, canceladas, com relatório ou protegidas não podem ser sobrescritas pela regeneração.

### Alunos
- Status `active` ou `paused`.
- Pausas impedem geração de aulas dentro do período; reativação não gera aulas retroativas durante a pausa.
- Meet e Drive são links individuais por aluno; não criar link global da professora.
- Preferência de cobrança por ausência: `unset | charge | no_charge`; sem efeitos financeiros nesta etapa.
- Valores são armazenados em centavos inteiros (`priceCents`).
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
- Etapa 3 — gestão de alunos: em andamento.
- Etapa 4 — estados das aulas, cancelamentos, reposições e faltas: não iniciada.
- Etapa 5 — relatórios, análises e financeiro: não iniciada.
- Etapa 6 — Supabase e persistência: não iniciada.
- Etapa 7 — documentos DOCX: não iniciada.
- Etapa 8 — automações e PWA: não iniciada.
- Etapa 9 — QA final, segurança e produção: não iniciada.

Não iniciar uma etapa futura antes de concluir a atual.

## 6. Estado funcional da Etapa 3 nesta exportação

### Implementado
- Domínio de alunos, validações, dinheiro, links, estatísticas e store.
- Cadastro/edição na camada de domínio e prévias de salvamento, pausa e reativação.
- Recorrência semanal e reconciliação de aulas com preservação do histórico.
- Conflitos por sobreposição real.
- Mocks de seis alunos.
- Paleta de aluno ajustada nos seis tons autorizados; Violet, Slate, tons `*-soft` e primária preservados.
- Calendário mensal compacto: indicadores com iniciais (até dois por dia e `+N` para excedentes), nomes no `aria-label`.
- Cadastro e edição completos (Tarefa 7): `features/students/{StudentForm,StudentPreview}.vue`, `useStudentForm.ts`, `domain/studentForm.ts`. Fluxo: preencher → "Ver prévia" → salvar (bloqueado em conflito; qualquer alteração descarta a prévia) → volta à listagem. A edição carrega `openSlots` e usa `ScheduleApply` (hoje ou a partir de uma data).
- Descarte seguro (Tarefa 7.1): confirmação "Continuar editando" / "Descartar alterações" ao sair com alterações (`features/students/{leaveGuard,useLeaveProtection}.ts`, `LeaveDialog.vue`) e aviso nativo ao atualizar/fechar. Ver seção 16 do handoff.
- Correção de domínio (Tarefa 7): se o período da programação muda junto com os horários, a reconciliação parte de hoje.
- Componentes reutilizáveis: `BaseField`, `BaseSelect`, `BaseTextarea`, `FieldError`, `ColorPicker` e `colorUsage`.
- Rotas: `/alunos`, `/alunos/novo`, `/alunos/:id`, `/alunos/:id/editar`; menu ativo nas subrotas; mensagem para ID inexistente.
- Listagem de alunos: busca instantânea sem diferenciar acentos/maiúsculas, filtros Todos/Ativos/Pausados, ordenação A–Z/Z–A, cartões, valores por aula, programação semanal e estados vazio/sem resultado/carregamento/erro.
- Pausa e reativação na interface (Tarefa 8): botões Pausar/Reativar nos cartões e `features/students/StudentStatusDrawer.vue` (`BaseDrawer`) com data efetiva/retorno, prévia do impacto (removidas, preservadas com motivo, mantidas até a data), bloqueio por conflito e textos "Pausa programada para"/"Retorno programado para". Lógica sem DOM em `useStatusDialog.ts`; regras de apresentação em `domain/studentStatus.ts`. `planPause`/`planResume` bloqueiam pausar quem já está pausado e reativar quem já está ativo (`plan.blocked`). Ver seção 17 do handoff.
- Tarefa 8.1: com retorno programado, nova pausa só a partir dele (`blocked: 'before_return'`; aviso e `min` no painel). Handoff, seção 18.
- Tarefa 8.2: cartão em ordem cronológica e textos corretos ao cancelar uma nova pausa com retorno programado. Handoff, seção 19.
- Tarefa 9A: perfil individual em `/alunos/:id` (dados, links, análise, financeiro estimado, pausar/reativar). Handoff, seção 20.
- Tarefa 9B: calendário do aluno no perfil (Mensal, Semanal, Diária) em `features/students/{StudentCalendar.vue,useStudentCalendar.ts}`, reutilizando os componentes globais sem alterá-los; estado local, independente de `stores/agenda.ts`. Handoff, seção 21.

- Tarefa 10: integração e regressão. Datas pt-BR no planner; edição iniciada no perfil volta ao perfil; tarefas pendentes de aulas removidas ficam ocultas (provisório; `tasks`/`notifications` são derivadas de `allTasks`/`allNotifications`); endereço desconhecido vai ao Início; testes em `src/integration/`. Handoff, seção 22.
- Tarefa 10.1: a professora é identificada como Livia (`demoTeacher` em `src/mocks/demo.ts`); os "Ana" nos testes são alunos ou valores fictícios. Handoff, seção 23.

### Ainda pendente na Etapa 3
1. Revisão aprofundada: **feita** na Tarefa 11 (`docs/ETAPA_03_AUDIT.md`); as correções aguardam aprovação.
2. QA visual, responsivo, teclado e acessibilidade manual pela responsável ao final da Etapa 3.

Não marcar a Etapa 3 como concluída até cumprir o handoff e os critérios de aceite.

### Ponto de atenção da listagem
- `src/domain/studentList.ts` contém `listStudents`, `normalizeName` e `weeklyPlan`.
- `StudentCard.vue` exibe a programação atual/próxima e notas sobre início, mudanças, pausas e retorno. Revisar essa apresentação nos cenários de pausa durante o QA funcional; não alterar comportamento de domínio sem confirmar a regra.
- Busca, filtro e ordenação são estado local da tela e voltam ao padrão ao sair. Persistência desses controles não foi definida como requisito.

## 7. Validação técnica conhecida
Executada na Tarefa 7.1 (22/12/2026, Node 22.24, sem alterar o lockfile):
- Antes da Tarefa 7: 465 testes; depois dela: 507 (27 arquivos).
- Depois da 7.1: `npm run lint`, `npm run typecheck`, `npm run build` sem erros; `npm test` 535/535 (28 arquivos), também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`.
- Depois da Tarefa 8 (23/12/2026, Node 22): lint, typecheck e build sem erros; `npm test` **564/564 (30 arquivos)**, também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`. Chromium automatizado (32 passos, sem erros de console): pausa hoje/futura, data inválida, Esc e foco, duplo clique, filtros, calendário, reativação, pausa programada cancelada, conflito real bloqueando a reativação, Tab preso no painel e sem rolagem horizontal em 375, 768 e 1440 px.
- Chromium automatizado (7.1): cancelar, menu, voltar, recarregar, teclado, foco, menu "Mais" no celular e saída após salvar.
- Chromium automatizado (7): cadastro, validação, conflito, duplo clique, edição com data efetiva; 375, 768, 1024 e 1440 px sem rolagem horizontal; console sem erros.
- Depois da Tarefa 8.1 (24/12/2026, Node 22): lint, typecheck e build sem erros; `npm test` 578/578 (31 arquivos), também em Tóquio e Los Angeles; painel de pausa no Chromium em 1440 e 375 px.
- Depois da Tarefa 8.2 (24/12/2026, Node 22): lint, typecheck e build sem erros; `npm test` 587/587 (32 arquivos), também em Tóquio e Los Angeles; fluxo no Chromium em 1440 e 375 px.
- Depois da Tarefa 9A (24/12/2026, Node 22): lint, typecheck e build sem erros; `npm test` 597/597 (33 arquivos), também em Tóquio e Los Angeles; perfil no Chromium em 1440, 1024, 768 e 375 px.
- Depois da Tarefa 9B (24/12/2026, Node 22): lint, typecheck e build sem erros; `npm test` 606/606 (34 arquivos), também em Tóquio e Los Angeles; calendário do perfil no Chromium em 1440, 1024, 768 e 375 px.

- Depois da Tarefa 10 (24/12/2026, Node 22): lint, typecheck e build sem erros; `npm test` **618/618 (35 arquivos)**, também em Tóquio e Los Angeles; fluxos integrados no Chromium em 1440×900 e 375×812.

- Depois da Tarefa 10.1 (24/12/2026, Node 22): lint, typecheck e build sem erros; `npm test` **619/619 (36 arquivos)**.

Os testes não têm ambiente DOM (só Node e SSR): a lógica do formulário é testada pelo composable `useStudentForm`. O QA visual/manual completo permanece com a responsável no fechamento da Etapa 3.

### Limitações conhecidas (não mudar regra sem confirmar)
- Aulas e conflitos cobrem só os próximos 90 dias; `extendHorizon` ignora sem aviso alunos que entrariam em conflito.
- Aluno pausado: conflitos só são verificados na reativação.
- Aula futura protegida ou cancelada permanece no horário antigo; ao mudar o horário, o mesmo dia ganha também a aula nova.
- O início de um horário aceita qualquer minuto; só a duração é restrita a múltiplos de 30.
- O aviso nativo ao atualizar/fechar pode não aparecer em alguns navegadores (iPhone/iPad); não testado em aparelho real.
- Depois de salvar, o formulário volta à listagem, exceto quando a edição começou no perfil.
- Os dados vivem em memória: recarregar a página repõe os mocks (em QA, navegue pelos links do app).
- O campo de data usa o formato do navegador; só tem `min` quando há retorno programado.

## 8. Histórico Git e reconstrução

O bundle original fornecido continha o histórico real até `33c5ce7` (branch `etapa-03-alunos`). O patch consolidado anterior à Tarefa 6 e o diff da Tarefa 6 permitiram reconstruir o código atual.

Como os objetos dos commits pós-`33c5ce7` não estavam no bundle original e não foram encontrados na auditoria remota da Tarefa 6, eles não podiam ser preservados com seus hashes antigos. Foram criados commits locais transparentes:
- `282df5f` — recuperação do estado consolidado anterior à Tarefa 6, aplicado a partir do patch fornecido.
- `74fadf0` — implementação da listagem, busca e filtros da Tarefa 6, aplicada a partir do diff fornecido.

Esses commits são novos commits de reconstrução; não representam nem recriam os hashes históricos ausentes. Consulte `git log` e o bundle para o histórico efetivamente transportado. Nenhum push ou merge foi feito.

A Tarefa 7 acrescentou, sobre `5751da4`: `ae9b012` (correção de reconciliação), `fca9dc1` (formulários) e `3c6a27f` (documentação). A Tarefa 7.1 (`35d931f`) veio em seguida.

A Tarefa 8 acrescentou, sobre `35d931f`: `42259c4` (interface de pausa e reativação, testes) e `62ee827` (documentação). A Tarefa 8.1 acrescentou `37b79e1` sobre `62ee827`. A Tarefa 8.2 acrescentou `6e39744`. A Tarefa 9A acrescentou `6c4a192` sobre `6e39744`. A Tarefa 9B acrescentou `449d602` sobre `6c4a192`. A Tarefa 10 acrescentou um commit de código e testes e um de documentação sobre `449d602`; e a Tarefa 10.1, um commit sobre eles, seguida de um commit apenas de documentação da auditoria (Tarefa 11), que é o HEAD desta exportação. O bundle desta entrega contém o histórico completo (inclusive os commits `bb8bec0` e `8f1d9c2` da camada de domínio).

Na auditoria remota da Tarefa 7 (22/12/2026), `main` estava em `b2d9c18` e `etapa-03-alunos` não existia no GitHub. Sempre verificar novamente antes de qualquer ação remota.

## 9. Auditoria (Tarefa 11) e próxima tarefa

Auditoria de 24/12/2026 sobre `149ac6f`, só diagnóstico (`docs/ETAPA_03_AUDIT.md`). **Lint, typecheck, testes, build e Chromium não foram executados** nela; os números da seção 7 são históricos.

Correções propostas, por prioridade (nenhuma aplicada):
1. A-02 (Alto): `data.now` parado no carregamento permite remover aula já ocorrida.
2. A-01 (Alto): mudar duração/horário recria como agendada uma aula cancelada. Precisa de decisão; resolver antes da Etapa 4.
3. A-03 (Alto): novo valor por aula altera aulas já concluídas no previsto. Precisa de decisão.
4. M-01: reposição no mesmo instante faz a ocorrência sumir sem aviso. Precisa de decisão.
5. M-03: painéis continuam abertos ao usar Voltar.
6. B-01 a B-03: erro da data da mudança, "Cadastrar link" no detalhe da aula, texto de pausa futura.
7. M-02: extensão do horizonte descarta o aluno inteiro por um conflito (antes da Etapa 6).
8. M-04 (documentação) e M-05 (testes).

**Próximo passo:** a responsável aprovar quais correções fazer. Não iniciar a Etapa 4.

## 10. Protocolo de entrega obrigatório para próximas IAs

Toda entrega deve manter o projeto fácil de transferir a outra IA sem histórico de conversa. Produzir e conferir, no mesmo HEAD:
1. `etapa-03-alunos.zip`: código completo atualizado (sem `.git`, `node_modules` e temporários), incluindo este contexto.
2. `etapa-03-alunos.bundle`: Git bundle verdadeiro com a branch `etapa-03-alunos` e a branch `main`/referência base quando disponível; validar com `git bundle verify` e `git bundle list-heads`.
3. `etapa-03-alunos.patch`: um único patch consolidado desde o savepoint documentado; validar com `git apply --check` em uma cópia limpa da base correspondente.
4. `CONTEXTO_PARA_IA.md`: atualizado, autossuficiente e correspondente ao HEAD.

Os quatro artefatos devem refletir o mesmo HEAD. Registrar o hash do HEAD no relatório e, se possível, SHA-256 dos artefatos. Não inventar histórico, hashes ou resultados de testes. Se não houver fonte Git suficiente, explicar a limitação e preservar as fontes originais.

Sempre conferir GitHub em modo somente leitura antes de implementar; não presumir que a branch local foi publicada. Não fazer push/merge sem autorização.
