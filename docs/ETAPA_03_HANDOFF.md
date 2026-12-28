# Etapa 3 — documento de transferência (savepoint)

> **Documento histórico** (Handoff da Etapa 3). Estado atual em [VISAO_E_ROADMAP.md](VISAO_E_ROADMAP.md).

> **Atualização:** as seções 1 a 12 são o registro do savepoint original; onde falam em pendências, vale a seção 25.

Escrito para que outra IA continue a Etapa 3 sem o histórico da conversa. Complementa `CLAUDE.md`, `docs/` e `README.md`; não os substitui. Em conflito, valem `CLAUDE.md` e o prompt da Etapa 3 (resumido na seção 9).

## 1. Projeto e tecnologias
**Teacher Planner** (pasta/pacote `caderno-de-aulas`): aplicação web para **uma professora** de inglês EAD gerir agenda, alunos, tarefas, planos de aula, relatórios, faltas e financeiro. Interface em pt-BR, fuso fixo `America/Sao_Paulo`, orçamento **US$ 0/mês**.
Repositório: https://github.com/peperibeiro/Teacher_Planner (trabalho sempre em branch; **nunca na `main`**; sem merge automático).

Stack (versões do `package.json`): Vue 3.5 (Composition API, `<script setup>`), TypeScript 6 estrito, Vite 8, Vue Router 5, Pinia 4, date-fns 4 + **@date-fns/tz 1.5**, **@lucide/vue** (não `lucide-vue-next`), fontes Inter e Outfit/DM Serif via @fontsource, Vitest 5, ESLint 10, vue-tsc. Deploy atual: Vercel (`vercel.json` com rewrite). Backend previsto: Supabase Free (Etapa 6; **não criar nem conectar agora**).
Scripts: `npm run dev | lint | typecheck | test | build`. Ferramenta de medição: `tools/perf/` (Python + Playwright; ver `docs/PERFORMANCE.md`).

## 2. Estado das etapas
| Etapa | Estado |
|---|---|
| 1 Base visual, navegação, calendário mensal e planner semanal na Home | concluída e na `main` |
| 2 Tarefas, notificações, página Calendário (mês/semana/dia), filtro por aluno, fuso `America/Sao_Paulo`, otimização do calendário (índice de aulas por dia) | concluída e na `main` (PRs #1 e #2) |
| 3 Alunos, perfil e agenda recorrente | **em andamento**: domínio, store, mocks, paleta, calendário compacto, componentes reutilizáveis, rotas e listagem com busca/filtros/ordenação implementados. Testes, lint, typecheck, build e fluxo da listagem no Chromium foram reportados como aprovados na Tarefa 6; QA visual/manual fica para o fim da Etapa 3. Cadastro/edição implementados (seção 15). Pausa/reativação (seção 17) perfil individual (seção 20) e calendário do aluno (seção 21) implementados. Integração e regressão (seção 22) feitas; faltam a revisão aprofundada e o QA humano |
| 4 em diante | não iniciadas. **Não começar a Etapa 4.** |

## 3. Branch e commits
- Branch de trabalho local: `etapa-03-alunos`, baseada no histórico original cujo savepoint é `33c5ce7`; a base de Etapa 3 veio de `main` em `b2d9c18`.
- Na auditoria do GitHub registrada na Tarefa 6 (22/12/2026), `main` estava em `b2d9c18` e a branch `etapa-03-alunos` não existia nas referências remotas. Essa constatação é histórica e deve ser conferida novamente antes de qualquer operação remota.
- Como os objetos dos commits posteriores a `33c5ce7` não estavam no bundle original, a continuidade foi reconstruída localmente com commits explícitos: `282df5f` (snapshot recuperado do patch consolidado anterior à Tarefa 6) e `74fadf0` (implementação da listagem, reconstruída do diff da Tarefa 6). Esses hashes são novos; não representam os commits perdidos.
- Não houve push nem merge. O bundle atualizado deve transportar `main` em `b2d9c18` e `etapa-03-alunos` no HEAD atual. Confirme o HEAD no próprio repositório; não presuma que ele já foi publicado no GitHub.

## 4. O que já existe na Etapa 3 (camada de domínio)
Tudo é lógica pura, testada, sem interface.
- **Recorrência** (`domain/schedule.ts`): `generateOccurrences(studentId, schedule, {from,to}, pauses)` gera aulas por horário semanal, respeitando data inicial/final, vigência de cada horário e pausas. Sem relógio e sem fuso do navegador (aritmética de datas em `domain/dateKey.ts`; cada hora local vira instante com `spDate`). Id estável da aula: `aluno:slot:AAAA-MM-DD:HHmm`.
- **Mudança de agenda com vigência** (`applyScheduleChange`): horários idênticos continuam; os alterados são encerrados na véspera (`validUntil`) e substituídos por horários novos com outro id (`validFrom`). Assim cada aula aponta o horário que a originou (`Lesson.ruleId`).
- **Reconciliação** (`domain/reconcile.ts`): `planReconcile` devolve `{toCreate, toRemove, preserved}`. Só é **editável** uma aula futura, `scheduled`, `kind: 'normal'`, com `ruleId`, sem `hasReport` e sem reposição apontando para ela. Janela de 90 dias (`HORIZON_DAYS`). Idempotente. Ocorrência nova **não** é criada em instante já ocupado por aula do aluno que permanece (correção do `bb8bec0`).
- **Conflitos** (`domain/conflicts.ts`): `detectConflicts(candidatas, índiceDeAulasAtivas, idsIgnorados)`; sobreposição de intervalos reais (encostar não conflita), vale entre alunos e dentro do mesmo aluno, inclusive aulas que cruzam a meia-noite. Aulas **canceladas não bloqueiam**. `describeConflict` devolve aluno, data, horário e duração.
- **Planos** (`domain/studentPlan.ts`): `planSaveStudent` (cadastro/edição, com `apply: from_now | from_date`), `planPause`, `planResume`, `applyStudentPlan`, `activeIndexOf`, `nextStudentId` (`student-N`). Todos puros: servem à **prévia** e ao salvamento. `StudentPlan` traz `ok`, `conflicts`, `toCreate`, `toRemove`, `preserved`, `student`, `isNew`, `scheduleChanged`, `effectiveFrom`.
- **Validação** (`domain/studentValidation.ts`): `validateStudentForm(input, colorKeys)` → `{errors, draft}`; `domain/money.ts` (reais ⇄ centavos); `domain/links.ts` (`isValidMeetUrl`, `isValidDriveUrl`; só https, sem credenciais/porta, host exato).
- **Resumos** (`domain/studentStats.ts`): `lessonStats`, `studentFinance` (tudo é **estimativa**), cobertos por `studentStats.test.ts`.
- **Store** (`stores/data.ts`): `previewStudent`, `saveStudent` (só aplica se `plan.ok`), `previewPause/previewResume`, `pauseStudent`, `resumeStudent`, `extendHorizon` (chamado no `load`), `activeIndex`. Listas em `shallowRef`, substituídas de forma imutável. O índice `lessonsByDay` da agenda é reconstruído automaticamente quando `lessons` muda.
- **Mocks** (`mocks/demo.ts`, `services/demoService.ts`): 6 alunos com agendas reais (`maria`, `pedro`, `joana`, `lucas`, `beatriz`, `rafael`); `rafael` está **pausado** desde 20 dias atrás. Aulas de 60 dias antes a 90 depois de hoje, geradas pela mesma função do cadastro; passado = concluída; um cancelamento (Pedro), uma falta (Beatriz) e a reposição `pedro-makeup` hoje às 13:00. Níveis em inglês. Sem links de Meet/Drive (não há links fictícios).

## 5. Arquivos
**Criados:** `src/domain/{money,dateKey,schedule,conflicts,reconcile,studentValidation,studentPlan,studentStats}.ts`; testes `src/domain/{recurrence,conflicts,studentPlan}.test.ts`; `src/test/helpers.ts` (relógio fixo `NOW` = seg 21/12/2026 10:00 SP, `draft`, `ctxOf`, `lessonAt`).
**Modificados:** `src/domain/types.ts` (Student: `status`, `priceCents`, `schedule`, `pauses`, `absencePolicy`; Lesson: `ruleId`, `hasReport`, `makeupForId`), `domain/links.ts`, `domain/summary.ts` (+teste; valores em centavos), `mocks/demo.ts`, `services/demoService.ts`, `stores/data.ts`.
**Intocados até `33c5ce7`** (alterados depois; ver seções 7 e 8): `styles/tokens.css`, rotas, views, componentes e demais `docs/`. `README.md` e `CLAUDE.md` seguem sem alteração.
Já existentes e reutilizáveis: `BaseButton` (aceita `href`, abre em nova aba com `rel="noopener noreferrer"`), `BaseField`, `BaseCard`, `BaseBadge`, `BaseAvatar`, `BaseDrawer` (Esc, foco), `EmptyState`, `LoadingState`, `ErrorState`, `DataState`, `features/calendar/{MonthCalendar,WeekPlanner,TodayLessons,StudentFilter,LessonDetailDrawer}`. `MonthCalendar`/`WeekPlanner` recebem `lessonsByDay: Map` (índice) e `studentsById`; `LessonDetailDrawer` já usa os links do aluno.

## 6. Regras e decisões já tomadas
- Duração: **múltiplos de 30, mínimo 30, máximo 480**. **Não existe 45 min** (decisão do prompt da Etapa 3; o exemplo do DOCX é só exemplo). A grade continua em intervalos de 30 min.
- Dia da semana ISO (1 = segunda … 7 = domingo). Datas de regra = chaves `AAAA-MM-DD` de São Paulo. Instantes = `Date`/`TZDate`; **nunca** `new Date()` em regra de negócio nem `getHours()` do navegador; use `domain/time.ts` (`spDate`, `toSP`, `dayKey`). Atenção: `TZDate.toISOString()` devolve com offset (`-03:00`); para UTC use `new Date(x.getTime()).toISOString()`.
- Valor por aula em **centavos inteiros** (`priceCents`). Previsto/estimado ≠ recebido; não há pagamentos nesta etapa.
- Pausa: `pauses: [{from, to?}]`; nada é gerado dentro de uma pausa; `status` `paused` enquanto houver intervalo aberto. Pausar remove só aulas futuras elegíveis; histórico, canceladas, reposições e aulas com relatório ficam. Reativar exige data de retorno ≥ hoje, usa a programação cadastrada, **não** recria aulas do período pausado e verifica conflitos antes.
- Editar agenda: `from_now` (a partir de hoje) ou `from_date` (a partir de uma data ≥ hoje); o passado nunca é alterado. Salvar de novo o mesmo cadastro não cria nem remove nada.
- Cadastro **bloqueado** se houver conflito (`plan.ok === false`); mostrar aluno, data, horário e duração. Prévia = `store.previewStudent(...)` (pura, sem efeitos).
- Política de falta: `unset | charge | no_charge` (só preferência cadastrada).
- Links: individuais por aluno; **nenhum link global** (nada de Meet nas Configurações). Link ausente → estado informativo, nunca link fictício. Abrir em nova aba com `noopener noreferrer`.
- Desempenho: aulas por dia sempre pelo **índice** (`indexLessonsByDay`/`lessonsForDay`); `lessonsOnDay` é O(n) e há um teste que **falha** se aparecer em `.vue`. Não criar `TZDate` em laços de renderização. Listas da store em `shallowRef`: **substituir a lista inteira**, nunca `lista[0].x = …` nem `push`.
- Tarefas e notificações continuam geradas só no carregamento (mocks); aulas novas **não** geram tarefas (isso é Etapa 4).
- Os dados vivem só em memória: recarregar a página zera os cadastros (persistência é a Etapa 6).

## 7. Testes e resultados conhecidos (no commit `bb8bec0`)
- `npm test`: **104 testes, 12 arquivos, todos passando**; também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`.
- `npm run typecheck`, `npm run lint`, `npm run build`: sem erros.
- O teste de regressão da duplicação foi verificado: **falha** com a correção desligada (3 testes) e passa com ela.
- Cobertos: geração (4×30, 2×60, vários horários no mesmo dia, datas inicial/final, janela de 90 dias, mês/ano, fevereiro de 28/29 dias, 23:30 cruzando a meia-noite, determinismo), vigência de horários, conflitos (mesmo horário, parcial, mesmo aluno, encostadas, cancelada, meia-noite), idempotência, preservação de histórico, edição `from_now`/`from_date`, pausa e reativação.
- **Cobertos depois** (`money.test.ts`, `links.test.ts`): conversão de dinheiro (ponto só como milhar em grupos de três ou como decimal) e links do Meet/Drive (exigem `https://` e nenhuma porta); `studentValidation.test.ts` (sem mudança de código; hoje aceita cadastro sem horários e valor zero). `studentStats.test.ts` (`firstFuture` agora é a aula mais próxima em qualquer ordem). `stores/students.test.ts` (integração: prévia, cadastro, índice, filtro, indicadores, cor, salvamento repetido; relógio fixo com `vi.setSystemTime`). Pausa/reativação na store **concluídas**. A validação mais recente da Tarefa 6 reporta a suíte completa aprovada; ver seção 14. A listagem foi exercitada em Chromium automatizado, mas a revisão visual/manual completa de toda a Etapa 3 continua reservada à responsável.
- Depois de `33c5ce7`, foram adicionados testes para paleta, calendário compacto, formulários, rotas e listagem. Na Tarefa 6, o relatório do implementador registra `npm ci`, lint, typecheck, build e **465/465 testes** aprovados, além da suíte em `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`. Esses resultados são reportados pela execução da Tarefa 6; não foram rerodados durante a reconstrução do histórico descrita nesta versão do handoff.

## 8. Plano original em tarefas (histórico; itens 1 a 13 concluídos)
Cada tarefa deve terminar com `typecheck`, testes pertinentes e commit próprio.
1. **Testes de domínio faltantes:** `money` e `links` **feitos**. `studentValidation` **feito**. `studentStats` **feito**. Na tela financeira (tarefa 12), `monthEstimateCents` é só o **restante** do mês (aulas futuras agendadas); o previsto da Home (`summarize`) soma todas as aulas normais do mês, inclusive concluídas e canceladas. Rotular de forma a não confundir os dois.
2. **Testes de integração da store:** cadastro e edição **feitos** (`stores/students.test.ts`); pausa e reativação **feitas**. No formulário, usar o `id` devolvido e bloquear o duplo envio: sem `id`, o reenvio só é barrado por conflito de horário, então um cadastro **sem horários** enviado duas vezes duplica o aluno.
3. ~~Corrigir o risco conhecido nº 1 (seção 10)~~ **feito**.
4. **Paleta:** escurecer **somente** os seis tons fortes (autorizado): `blue #6e9bd8→#6494d5`, `teal #5fb5a0→#4aa18c`, `rose #e58cae→#de6d98`, `coral #ee9a7c→#e76e44`, `amber #d9a93e→#b88a24`, `olive #9db45a→#859a46` (≥ 3:1 contra branco, matiz preservado). Não mexer em `violet`, `slate`, nos fundos `*-soft` nem no resto da paleta. Teste: texto `#272633` sobre cada `soft` ≥ 4,5:1; forte × branco ≥ 3:1; ΔE76 entre fortes ≥ 15 em visão normal. Limitação a documentar: em simulação de daltonismo restam pares próximos (deuteranopia: teal/rose ΔE ≈ 4,9, coral/amber ≈ 8; protanopia: rose/slate ≈ 5,6) (a cor nunca pode ser a única identificação: nome ou iniciais).
   - **Estado em 2026-12-22: implementada e validada automaticamente segundo o relatório da Tarefa 6.** A suíte completa passou com 465 testes; lint, typecheck e build também passaram. QA visual/manual e acessibilidade final continuam reservados à responsável no encerramento da Etapa 3.
   - Contraste com branco: blue 3,12; teal 3,10; rose 3,11; coral 3,13; amber 3,13; olive 3,13.
   - `#272633` nos fundos: violet 11,23; blue 11,45; teal 12,06; rose 11,61; coral 11,86; amber 12,55; olive 12,24; slate 11,69. Fora do critério: `--primary-soft` 4,31 (sem texto).
   - Menor ΔE76: 33,05 (amber/olive) entre os seis; 21,43 (blue/slate) entre os oito.
   - Daltonismo simulado (tabela em `DESIGN_SYSTEM.md`): menor ΔE76 5,60 (protanopia, rose/slate), 4,92 (deuteranopia, teal/rose), 10,05 (tritanomalia, violet/slate). Tritanopia não foi simulada. Nenhum par tem aprovação registrada (ver `DECISIONS.md`).
   - Calendário compacto: corrigido (seção 10, item 9).
5. **Componentes de formulário: implementados e cobertos pela suíte automatizada reportada na Tarefa 6.** `BaseField` (`error`, `aria-invalid`, `aria-describedby`), `BaseSelect`, `BaseTextarea`, `FieldError`, `ColorPicker` (radios nativos com nome da cor; avisa cor em uso sem bloquear; recebe `colors` e `usedBy`) e `colorUsage(students, idEmEdição)`. Ainda aguardam uso nos formulários completos de cadastro/edição e QA visual/manual final.
6. **Rotas e navegação: implementadas e cobertas pelos testes automatizados reportados na Tarefa 6.**
   - `app/routes.ts`: `students` (`/alunos`), `student-create` (`/alunos/novo`), `student-detail` (`/alunos/:id`), `student-edit` (`/alunos/:id/editar`); as três novas carregam sob demanda.
   - Menu: `meta.nav` + `navCurrent` mantêm Alunos ativo nas subpáginas (SideNav e BottomNav; `aria-current`).
   - Id inexistente: `features/students/StudentRoute.vue` (base de perfil e edição) espera os dados e mostra "Aluno não encontrado" com link para `/alunos`; `findStudent` ignora chaves herdadas como `constructor`.
   - **Temporárias, a substituir:** `views/Student{Create,Detail,Edit}View.vue`. `StudentsView` já é a listagem funcional descrita na seção 14.
   - Endereços que não casam com nenhuma rota continuam sem página própria (já era assim).
7. **Lista de alunos (feita na Tarefa 6, ver seção 14):** busca por nome, filtro Todos/Ativos/Pausados, ordenação A–Z/Z–A, cartões (avatar com cor+iniciais, nível, status, programação semanal vigente ou próxima, avisos de mudança/pausa/retorno e valor), ações abrir perfil/editar, estados vazio, sem resultado, carregando e erro (`DataState`). Não há ações de pausar/reativar nos cartões nesta entrega.
8. **Feito (seção 17). Pausa e reativação na interface:** botões nos cartões e `StudentStatusDrawer` (`BaseDrawer`) com data efetiva/retorno, prévia do impacto (removidas, preservadas com motivo, mantidas até a data) e bloqueio da reativação com conflito.
9. **Feito (seção 15). Formulário (parte 1):** informações pessoais (nível com sugestões Beginner…Advanced mas texto livre), cor, valor em reais, links Meet/Drive, com `validateStudentForm`; campos empilhados no celular.
10. **Feito (seção 15). Formulário (parte 2):** editor de horários (vários por dia; duração em múltiplos de 30), data inicial/final, política de falta, **prévia** (contagem, datas, dias/horários) com avisos de conflito, botão de salvar bloqueado em conflito, confirmação indicando quantas aulas serão criadas e, na edição, o modo `from_now`/`from_date`. Pré-carregar a edição com `openSlots` (ver item 1 da seção 10).
11. **Perfil — cabeçalho e Visão geral:** nome, avatar, cor, nível, status, Editar; informações cadastradas; botões "Acessar aula (Meet)" e "Abrir materiais (Drive)" com os links daquele aluno e estado informativo quando ausentes.
12. **Perfil — Calendário, Análise, Relatórios, Financeiro:** calendário individual reutilizando `MonthCalendar`/`WeekPlanner` com um índice **só do aluno** (`computed` com `indexLessonsByDay`; não alterar o filtro global); Análise com contagens reais (`lessonStats`) e espaços vazios para gráficos (Etapa 5); Relatórios vazio; Financeiro com `studentFinance` rotulado como estimativa (valor por aula, aulas futuras, estimativa, sem "recebido").
13. **Integração e regressão:** aluno novo/editado/cor alterada refletidos em Home, planner, Calendário, filtros e indicadores; sem duplicatas; guarda `lessonsOnDay` continua passando; rodar `tools/perf/profile.py` e comparar com `docs/PERFORMANCE.md`.
14. **Verificação em navegador** a 375, 768 e 1440 px (sem rolagem horizontal, teclado, foco, Esc nos drawers) e capturas.
15. **Documentação** (somente edições pontuais, sem criar arquivos redundantes): `CLAUDE.md`, `README.md`, `docs/PRODUCT_SPEC.md` (resolver a pergunta aberta da linha ~131 sobre granularidade: **múltiplos de 30**), `docs/DESIGN_SYSTEM.md` (paleta nova e validação), `docs/DATA_MODEL.md` (campos de Student/Lesson/pausas/vigência), `docs/TECHNICAL_ARCHITECTURE.md`, `docs/BUILD_ROADMAP.md` (marcar Etapa 3 só ao cumprir **todos** os critérios), `docs/DECISIONS.md` (também as entradas de 2026-12-17 sobre 45 min).
16. **Fechamento:** `lint`, `typecheck`, testes em UTC/Tóquio/Los Angeles, `build`, commit(s), `git format-patch --stdout` (conferir que **não está vazio**), `git apply --check` em clone limpo da origem, relatório final. Não fazer merge; não iniciar a Etapa 4.

## 9. Critérios de aceite da Etapa 3 (resumo do prompt)
Cadastro, edição, busca/filtros, pausar/reativar, links individuais, programação semanal, prévia, geração sem duplicação, conflitos, histórico preservado, perfil, calendário individual sincronizado, resumos corretos de análise/financeiro, Home e Calendário recebendo as aulas automaticamente, desempenho da Etapa 2 preservado, fuso `America/Sao_Paulo`, responsividade, testes/lint/typecheck/build, nenhum serviço pago, documentação atualizada. **Fora de escopo:** relatórios pedagógicos completos, gráficos reais, avaliações, controle de faltas, reposição funcional, cobrança/pagamento, DOCX, Supabase, autenticação, notificações automáticas. Não preencher telas com dados inventados para parecer pronto.

## 10. Problemas conhecidos no savepoint (histórico; 3 e 5 resolvidos na Tarefa 12)
1. **Resolvido** (edição com mudança pendente; testes em `domain/scheduleChange.test.ts`). O formulário deve pré-carregar `openSlots` (não os horários "em vigor") e enviar `apply: from_date` só quando a professora escolher uma data: com os mesmos horários, uma data anterior antecipa a mudança pendente.
2. `planSaveStudent` para aluno **pausado** reconcilia com a pausa aberta (nada é gerado); editar dados de um pausado não deve reativá-lo.
3. `now` é fixado no `load`; não há atualização na virada do dia. `agenda.today` é definido na criação da store.
4. Ids de aluno novos são `student-N`; os mocks usam slugs (`maria`…). `nextStudentId` só considera o padrão `student-N`.
5. `extendHorizon` ignora (sem avisar) alunos cuja extensão geraria conflito.
6. Os mocks mudaram em relação à Etapa 2 (nível em inglês, aluno pausado, reposição às 13:00, aulas até +90 dias): capturas antigas não correspondem.
7. `@fontsource/dm-serif-display` ainda está em `package.json` embora o tema atual use Outfit; não remover sem checar `tokens.css`/`base.css`.
8. Os 6 tons fortes autorizados foram escurecidos e os testes de paleta passaram como parte da suíte de 465 testes reportada na Tarefa 6; QA visual/manual final permanece pendente.
9. **Calendário mensal abaixo de 1024 px: implementação e testes automatizados reportados como aprovados.** Indicadores com iniciais (até 2, depois "+N"; cancelada tracejada e riscada) e nomes no `aria-label` (`features/calendar/dayCell.ts`). A revisão visual/manual final e a avaliação de acessibilidade pela responsável ficam para o QA de encerramento. Alunos com as mesmas iniciais só se distinguem pela cor no indicador; o nome aparece na lista do dia.

## 11. Restrições e decisões visuais
- **US$ 0/mês**: nenhum serviço, API ou dependência paga; nada de Supabase/auth/persistência agora; não presumir que a Vercel gratuita é permitida (ver `docs/DECISIONS.md`); nenhuma dependência nova sem necessidade comprovada.
- Identidade pastel aprovada: lilás/roxo primário, lavanda, azul pastel, verde-menta, rosa pastel, branco; **botões usam `--primary` #6B5BD2** (o #8B7BE7 só em indicadores sem texto, por contraste). Sem cores fora dos tokens. Cantos arredondados, sombras discretas, poucas bordas.
- Cor do aluno **nunca** é a única identificação: sempre nome ou iniciais.
- Responsivo a 375/768/1440 px, sem rolagem horizontal; alvos de toque confortáveis; foco visível; Esc fecha drawers.
- Reutilizar componentes e funções existentes; não reconstruir calendário nem índice; não alterar o visual aprovado além da paleta autorizada.
- Toda entrega deve acompanhar projeto completo ZIP, Git bundle, patch único consolidado e `CONTEXTO_PARA_IA.md` autossuficiente, todos correspondentes ao mesmo HEAD. Validar `git bundle verify`, `git apply --check` em base limpa e integridade/comparação do ZIP; aguardar aprovação antes de seguir.

## 12. Próxima tarefa recomendada
QA humano da Etapa 3 (seção 25).

## 13. Comportamento da pausa e da reativação (atualizado na Tarefa 8)
- Pausar define `status: paused` na hora, mesmo com data futura (as aulas seguem até lá). A interface mostra "Pausa programada para DD/MM/AAAA".
- Reativar com retorno futuro define `active` na hora; a interface mostra "Retorno programado para DD/MM/AAAA" e as aulas só começam nessa data.
- Pausar um aluno já pausado e reativar um já ativo são **bloqueados no domínio** (`plan.blocked`, `ok: false`, nada muda). Antes da Tarefa 8, pausar de novo acrescentava outro intervalo aberto e reativar um ativo era silenciosamente aceito.
- Reativar um aluno cuja pausa **ainda não começou** apenas cancela a pausa (a data de retorno vale hoje).
- Com retorno programado, uma nova pausa só pode começar a partir dele (seção 18).

## 14. Tarefa 6: listagem, busca e filtros de alunos
**Base de trabalho:** ZIP de código recebido sem `.git`. Em consulta ao GitHub nesta tarefa, `main` estava em `b2d9c18` e não havia a branch `etapa-03-alunos`; `33c5ce7` e `af7e6e4` não foram encontrados remotamente. O histórico local posterior a `33c5ce7` foi reconstruído de forma transparente a partir do bundle original, do patch consolidado anterior à Tarefa 6 e do diff desta tarefa. Os commits novos `282df5f` e `74fadf0` registram a reconstrução e a Tarefa 6; não recriam os hashes históricos indisponíveis.

**Implementado**
- `views/StudentsView.vue`: título, cadastro, busca instantânea por nome, filtro Todos/Ativos/Pausados, ordenação A–Z/Z–A; carregando e erro via `DataState`.
- `features/students/{StudentCard,StudentResults}.vue`: cartões, lista vazia e busca sem resultado.
- `domain/studentList.ts`: busca, filtro, ordenação estável e resumo da programação (`weeklyPlan`).
- `BaseButton` ganhou `to` (link interno).

**Validação** (Node 22, `npm ci` sem alterar o lockfile)
- Antes das mudanças: lint, typecheck, build e 437 testes (22 arquivos) sem erros. Substitui as pendências de validação npm das seções 7, 8 e 12.
- Depois: lint, typecheck, build e 465 testes (24 arquivos) sem erros; testes também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`.
- Chromium automatizado: busca, filtro, combinação, limpar, ordenação e navegação para perfil e edição; 375, 768, 1024 e 1440 px sem rolagem horizontal.

**Pendências**
- QA visual, responsivo, de teclado e acessibilidade manual pela responsável ao final da Etapa 3.
- Busca, filtro e ordenação voltam ao padrão ao sair da tela; persistir esses controles não é requisito definido até aqui.
- Cadastro e edição estão completos; o perfil foi feito na Tarefa 9A (seção 20) e o calendário do aluno na 9B (seção 21); pausa e reativação já têm interface (seção 17). **A Etapa 3 não está concluída.**

## 15. Tarefa 7: cadastro e edição de alunos
**Conferência inicial (22/12/2026):** bundle, ZIP, patch e contexto correspondiam a `5751da4`; no GitHub, `main` em `b2d9c18` e a branch `etapa-03-alunos` ausente (`git ls-remote`). Nenhuma escrita remota.

**Implementado**
- `features/students/StudentForm.vue` (compartilhado), usado por `StudentCreateView` e `StudentEditView`.
- `features/students/useStudentForm.ts` (estado, prévia, salvamento único) e `StudentPreview.vue`.
- `domain/studentForm.ts`: carga do aluno (`openSlots`), validação da data da mudança, `ScheduleApply`.
- `features/students/labels.ts`; estilo `:disabled` em `BaseButton`.
- Correção em `domain/studentPlan.ts` (commit `ae9b012`): período alterado junto com mudança futura de horários deixava aulas fora do período.

**Validação** (Node 22, `npm ci` sem alterar o lockfile)
- Antes: lint, typecheck, build e 465 testes (24 arquivos).
- Depois: lint, typecheck, build e 507 testes (27 arquivos); testes também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`.
- Chromium automatizado (cadastro, erros, conflito, duplo clique, edição com data; 375, 768, 1024 e 1440 px sem rolagem horizontal; console sem erros). Não substitui o QA manual.

**Limitações e pendências (decidir antes de mudar regra)**
- Aulas e conflitos só são calculados 90 dias à frente. Aluno ou mudança que começa depois disso não é verificado no salvamento, e `extendHorizon` ignora sem aviso quem entrar em conflito.
- Aluno pausado: nada é gerado, então conflitos (inclusive entre os próprios horários) só aparecem na reativação.
- Aula futura protegida (com relatório) permanece no horário antigo; se o horário muda, o mesmo dia ganha também a aula nova. O mesmo vale para aulas canceladas futuras quando o horário muda.
- O início de um horário aceita qualquer minuto (regra atual do domínio); só a duração é de 30 em 30. Confirmar se o início também deve ser.
- ~~Sair do formulário não pede confirmação~~ resolvido na Tarefa 7.1 (seção 16).

## 16. Tarefa 7.1: descarte seguro de alterações
**Conferência inicial (22/12/2026):** repositório local e os quatro entregáveis da Tarefa 7 em `3c6a27f`; os anexos originais da conversa eram anteriores (`5751da4`). No GitHub, `main` em `b2d9c18` e `etapa-03-alunos` ausente.

**Comportamento**
- Há alteração quando o preenchido difere do carregado ao abrir ou do último salvamento (`formSnapshot`, em `domain/studentForm.ts`). Ordem dos horários não conta; data da mudança só conta enquanto é usada.
- Cancelar, links, menu, voltar/avançar do navegador e troca de aluno na mesma rota passam por uma única confirmação (`leaveGuard.ts`, `useLeaveProtection.ts`, `LeaveDialog.vue` sobre `BaseDrawer`). Fechar, Esc ou clicar fora continuam a edição.
- Atualizar ou fechar a página usa o aviso nativo (`beforeunload`).
- Depois de salvar não há aviso. Se o salvamento falha, os dados e a proteção permanecem.
- Correção em `BaseDrawer`: Shift+Tab a partir do painel escapava do diálogo (vale para todos os painéis).

**Validação**
- `npm run lint`, `typecheck` e `build` sem erros; `npm test` 535/535 (28 arquivos), também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`.
- Chromium automatizado (script temporário, fora do repositório): cancelar, menu, voltar, recarregar, teclado, foco, menu "Mais" em 375 px, saída após salvar; console sem erros. A ligação dos guards ao componente só é coberta por essa verificação, pois os testes não têm DOM.

**Limitações**
- O texto do aviso nativo é do navegador. Alguns navegadores, em especial no iPhone/iPad, podem não mostrá-lo; não testado em aparelho real.

## 17. Tarefa 8: interface de pausa e reativação
**Implementado**
- Botões **Pausar** (alunos ativos) e **Reativar** (pausados) em `StudentCard`, repassados por `StudentResults` a `StudentsView`, que abre `features/students/StudentStatusDrawer.vue` (`BaseDrawer`: painel lateral no desktop e folha inferior no celular). A confirmação volta como aviso `role="status"` na lista ("Fechar aviso" o dispensa).
- **Pausa:** data efetiva (padrão = hoje em São Paulo; recusa vazia, inválida e passada, com mensagem e botão desabilitado). Prévia: aulas futuras removidas (5 primeiras + "e mais N"), aulas que continuam normalmente até a data (pausa futura), aulas preservadas com o motivo (cancelada, reposição, com relatório, já tem reposição, situação especial). Pausa futura mostra "Pausa programada para DD/MM/AAAA" e explica que o aluno aparece como pausado agora, mas as aulas continuam até lá.
- **Reativação:** data de retorno (padrão = hoje). Prévia: quantas aulas serão geradas (primeira e última), aulas preservadas e, se o retorno for futuro, "Retorno programado para DD/MM/AAAA". **Conflitos:** alerta no topo do painel com aluno, data, horário e duração dos dois lados (5 primeiros + "e mais N") e botão de confirmar desabilitado; nada é salvo. Se a pausa ainda não começou, a data fica travada em hoje e o painel diz que a pausa programada será cancelada. Retorno além de 90 dias avisa que as aulas surgem quando a data entrar na janela.
- Cartões: "Pausa programada para…" e "Retorno programado para…" substituíram "Pausa a partir de" e "Retorna em" (`weeklyPlan`; cobre também pausa futura com retorno futuro).
- **Domínio:** `planPause`/`planResume` devolvem `ok: false` e `blocked: 'already_paused' | 'already_active'` sem alterar nada; aluno inexistente lança erro. `store.pauseStudent` agora só confirma se `plan.ok`. Nenhuma regra de recorrência, conflito, janela de 90 dias ou proteção de aulas foi alterada.
- `domain/studentStatus.ts` (puro): `validateEffectiveDate`, `pauseTiming`, `preserveReason`, `describeStatusImpact`, `statusMessage`. `features/students/useStatusDialog.ts`: lógica do painel sem DOM, sobre `previewPause/previewResume/pauseStudent/resumeStudent` (nenhuma regra repetida). Confirmar duas vezes não repete a ação (a situação do aluno muda e o composable ignora o segundo envio).

**Arquivos (commit `42259c4`)** — criados: `domain/studentStatus.ts` (+teste), `features/students/StudentStatusDrawer.vue`, `useStatusDialog.ts` (+teste). Alterados: `domain/{dateKey,studentList,studentPlan}.ts`, `domain/studentList.test.ts`, `features/students/{StudentCard,StudentResults}.vue`, `labels.ts`, `stores/data.ts`, `stores/students.test.ts`, `views/StudentsView.vue`.
**Testes alterados de propósito:** `studentList.test.ts` (novo texto das datas) e `students.test.ts` (reativar quem já está ativo agora é `ok: false, blocked: 'already_active'`).

**Validação executada (Node 22, sem alterar o lockfile)**
- `npm run lint`, `npm run typecheck` e `npm run build`: sem erros. `npm test`: **564/564 (30 arquivos)**, também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles` (antes: 535/535, 28 arquivos; +29 testes).
- Chromium automatizado (roteiro temporário fora do repositório, 32 passos, sem erros de console): Pausar hoje e com data futura, data passada, Esc (foco volta ao botão), duplo clique, filtros Ativos/Pausados, calendário (aulas da aluna pausada somem a partir da data; histórico e aulas até a data continuam), reativação hoje e futura, cancelamento de pausa programada, conflito real criado pelo formulário (alerta com nomes, data e horário; confirmar desabilitado), Tab preso no painel e nenhuma rolagem horizontal em 375, 768 e 1440 px.

**Limitações e pendências**
- O perfil veio depois (seção 20); depois de salvar, o formulário ainda volta para a lista.
- Os dados vivem em memória: **recarregar a página repõe os mocks**. Em QA, navegue pelos links do app (um `goto` por URL zera as pausas).
- Aluno pausado: conflitos só aparecem na reativação (limitação anterior); o painel mostra o bloqueio e o motivo.
- O campo de data usa o formato do navegador (dd/mm/aaaa em pt-BR); a validação é por mensagem (o campo só recebe `min` quando há retorno programado, seção 18).
- Não há "desfazer": a correção é pausar/reativar de novo. Não testado em aparelho real nem com leitor de tela; o QA visual manual é da responsável.

## 18. Tarefa 8.1: nova pausa só a partir do retorno programado
- Retorno = dia seguinte ao `to` mais distante que ainda não passou (`scheduledReturn`, `domain/studentPlan.ts`). `planPause` devolve `blocked: 'before_return'`, sem alterar nada, para datas anteriores. Vale para qualquer data antes do retorno, inclusive dias anteriores ao início de uma pausa já encerrada no futuro.
- Painel: aviso com o retorno, campo com `min` e data inicial igual ao retorno, mensagem de erro e confirmação desabilitada. O botão "Pausar" continua disponível. `BaseField` ganhou `min` opcional.
- Textos da pausa futura com retorno programado não dizem mais que as aulas continuam sem interrupção (`untilPauseText`).
- Testes: `features/students/scheduledReturn.test.ts` (14). `npm test` 578/578 (31 arquivos), também em Tóquio e Los Angeles; lint, typecheck e build sem erros; painel conferido no Chromium em 1440 e 375 px.

As duas inconsistências de texto observadas aqui foram corrigidas na Tarefa 8.2 (seção 19).

## 19. Tarefa 8.2: mensagens de pausa e retorno
- Cartão: notas de pausa e retorno em ordem cronológica; no mesmo dia, o retorno vem antes (`weeklyPlan`).
- Cancelar uma nova pausa quando há retorno programado: painel e aviso dizem que a pausa anterior permanece e quando as aulas voltam (se a anterior ainda não começou, também quando param). `StatusImpact` ganhou `suspendedFrom`; texto em `afterCancelText`. `planPause`/`planResume` não mudaram.
- Testes: `features/students/pauseMessages.test.ts` (9). `npm test` 587/587 (32 arquivos), também em Tóquio e Los Angeles; lint, typecheck e build sem erros; fluxo conferido no Chromium em 1440 e 375 px.

## 20. Tarefa 9A: perfil individual (`/alunos/:id`)
- `features/students/StudentProfile.vue` (tela) e `useStudentProfile.ts` (dados sem DOM, derivados da store). `StudentDetailView` só liga a rota a eles.
- Cabeçalho (avatar, nome, nível, status, avisos de pausa/retorno, Editar, Pausar/Reativar com o `StudentStatusDrawer`, voltar), informações, programação, links do aluno, análise (`lessonStats`) e financeiro estimado (`studentFinance`).
- `pauseNotes` foi extraída de `weeklyPlan` para o cabeçalho; o comportamento da listagem não mudou.
- Sem as abas de Relatórios e Faltas previstas na especificação (etapas futuras) ; o calendário veio na Tarefa 9B (seção 21).
- Testes: `StudentProfile.test.ts` (10). `npm test` 597/597 (33 arquivos), também em Tóquio e Los Angeles; lint, typecheck e build sem erros; Chromium em 1440, 1024, 768 e 375 px.
- Pendência: depois de salvar, o formulário ainda volta para a lista, não para o perfil.

## 21. Tarefa 9B: calendário individual do aluno
**Implementado**
- Seção "Calendário de aulas" no fim do perfil, com visões Mensal, Semanal e Diária.
- `features/students/StudentCalendar.vue` compõe `MonthCalendar`, `TodayLessons` e `WeekPlanner` (nenhum foi alterado). `useStudentCalendar.ts` guarda modo e dia escolhidos, o índice (`indexLessonsByDay`) e a lista do dia, em `computed`.
- As aulas são as de `useStudentProfile` (`data.lessons` filtradas por `studentId`), com canceladas e reposições. `agenda` não é lida nem alterada (só o tipo `CalendarMode` é importado).
- Detalhes pelo `LessonDetailDrawer` do `AppShell`, via `ui.openLessonId`.
- O estado é local: volta a Mensal/hoje ao sair do perfil ou trocar de aluno.

**Validação** (Node 22): lint, typecheck e build sem erros; `npm test` 606/606 (34 arquivos), também em Tóquio e Los Angeles. Chromium automatizado: três modos em 375, 768, 1024 e 1440 px sem rolagem horizontal; meses, "Hoje", setas do teclado, semana, dia, painel por lista e por bloco, Esc e retorno do foco; console sem erros. A navegação de meses e o clique não estão em `npm test` (sem DOM).

**Observações e pendências**
- Meses além da janela de 90 dias aparecem sem aulas; o aviso de vazio é por dia (e um geral se o aluno não tem nenhuma aula).
- Os botões de modo repetem a marcação e o estilo de `CalendarView.vue`, que não foi alterada.
- Já existente no `WeekPlanner`: no modo Diária, o CSS capitaliza "Segunda-Feira, 7 De Dezembro". Não alterado.
- QA visual manual pela responsável ao final da Etapa 3. **A Etapa 3 não está concluída.**

## 22. Tarefa 10: integração geral e regressão
**Base:** `449d602`. O ZIP, o bundle, o patch e o contexto recebidos coincidiam entre si. `etapa-03-alunos` continuava sem publicação no GitHub (`main` em `b2d9c18`). Uma versão anterior e diferente da Tarefa 8 (`99849d9`, `e5cb15b`), entregue em outra sessão, **não** faz parte deste histórico.

**Fluxos verificados:** cadastro → listagem, calendário global, calendário individual, perfil e Home; edição de dados, valor e horários com data de vigência; retorno após salvar; pausa imediata e programada; retorno imediato e futuro; bloqueio de pausa sobreposta; preservação de cancelada, falta e reposição; isolamento do calendário individual; aluno inexistente e endereço desconhecido.

**Correções**
- Datas pt-BR no planner: "Segunda-feira, 7 de dezembro" no modo Diária e "7 dez – 13 dez 2026" no Semanal (antes o CSS capitalizava cada palavra).
- Edição iniciada no perfil volta ao perfil.
- Tarefas pendentes e notificações de aulas removidas ficam ocultas (`stores/data.ts`: `allTasks`/`allNotifications` guardam tudo; `tasks`/`notifications` são derivadas).
- Endereço desconhecido redireciona para o Início.

Nenhuma regra de proteção de aulas, cancelamento ou reposição foi alterada.

**Testes** (Node 22): lint, typecheck e build sem erros; `npm test` 618/618 (35 arquivos), também em Tóquio e Los Angeles. Novo: `src/integration/etapa3.test.ts` (12). Ajustados: um resumo em `stores/students.test.ts` (tarefas ocultas deixam de contar) e o endereço de edição em `StudentProfile.test.ts`. Chromium automatizado em 1440×900 e 375×812: 24 verificações por tamanho, sem erros de console.

**Limites da validação:** não existe ação de cancelar aula na interface (Etapa 4); o cancelamento foi verificado só com a aula cancelada dos mocks (preservação). Sem leitor de tela, aparelho real ou outros navegadores.

**Para a revisão aprofundada (não decidido ou não tratado)**
1. O previsto da Home soma aulas canceladas e passadas do mês; a especificação [P] exclui as não cobráveis, ainda não definidas. A estimativa do perfil conta só aulas futuras agendadas.
2. Aulas criadas ou movidas por cadastro, edição ou reativação não ganham tarefa (Etapa 4). Confirmar também a regra provisória de ocultar tarefas.
3. `data.now` e a janela de 90 dias são calculados no carregamento: uma aba aberta por muito tempo não avança o "hoje".
4. Pela leitura do código (não testado), os painéis de aula e tarefa do `AppShell` não fecham ao usar "voltar" do navegador.
5. Aula futura protegida ou cancelada permanece no horário antigo ao mudar a programação.
6. Meses além de 90 dias aparecem sem aulas.

**QA humano pendente:** visual, responsivo, teclado, leitor de tela e celular real. **A Etapa 3 não está concluída.**

## 23. Tarefa 10.1: nome da professora
- A professora passa a ser identificada como **Livia** (antes, o nome genérico "Ana"). Fonte única: `demoTeacher` em `src/mocks/demo.ts`, lida pela store (`teacherName`) e exibida na saudação (`layout/TopBar.vue`).
- Grafia corrigida pela responsável: **Livia**, sem acento.
- Os "Ana" restantes são dados fictícios de testes (alunos e valores de formulário) e não representam a professora. Nenhum aluno foi renomeado.
- Teste novo: `src/layout/TopBar.test.ts`. `npm test` 619/619 (36 arquivos); lint, typecheck e build sem erros.

## 24. Tarefa 11: auditoria aprofundada
Relatório completo em `docs/ETAPA_03_AUDIT.md` (código auditado: `149ac6f`). Só diagnóstico: nenhuma funcionalidade foi alterada. Lint, typecheck, testes, build e Chromium **não foram executados** (sem dependências no ambiente); as regras foram reproduzidas no código de domínio com substitutos das bibliotecas de data.

Resultado: nenhum crítico, 3 altos, 5 médios, 6 baixos. **Aguardar aprovação antes de corrigir.** Ordem proposta: A-02 (relógio parado), A-01 (cancelada reocupada), A-03 (preço não congelado), M-01 (reposição engole ocorrência), M-03 (painéis no Voltar), B-01 a B-03, M-02 (extensão do horizonte), M-04 (documentação), M-05 (testes).

## 25. Tarefa 12: correções da auditoria
Base `0b11bdb`. `etapa-03-alunos` continuava ausente no GitHub (`main` em `b2d9c18`). Nenhuma escrita remota, nenhuma dependência nova.

| Achado | Onde |
|---|---|
| A-01 | `domain/reconcile.ts` |
| A-02 | `app/clock.ts`, `stores/data.ts` (`refreshNow`), `stores/agenda.ts` |
| A-03 | `domain/price.ts`, `types.ts`, `studentPlan.ts`, `summary.ts`, `studentStats.ts`, formulário |
| M-01 | `ReconcilePlan.skippedByMakeup`, prévias |
| M-02 | `domain/horizon.ts`, `HorizonWarning.vue`, `StudentPlan.unscheduled` |
| M-03 | `app/panels.ts` |
| M-04 | documentação desta tarefa |
| M-05 | `integration/auditoria.test.ts` |
| B-01 a B-06 | formulário, detalhe da aula, prévia, calendário, `studentList.ts`, `focusable.ts` |

**Testes alterados de propósito:** a regra antiga "cancelada não impede aula nova de outro horário" foi invertida (A-01); dois cenários de "cancelada de outro aluno não bloqueia" ganharam data final (sem ela as recorrências colidem depois de 90 dias); fixtures e expectativas ganharam `priceCents`, vigência e o total semanal.

**Validação** (Node 22): lint, typecheck e build sem erros; `npm test` 647/647 (37 arquivos), também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`. Fumaça no Chromium já instalado no ambiente (roteiro temporário fora do repositório, 390 e 1440 px): Voltar fecha o painel, "Cadastrar link" foca o campo, vigência e prévia de valor, erro e foco da data da mudança, continuação após a meia-noite, sem rolagem horizontal nem erros de console. Repetida no código final. Dos três últimos ajustes, o do painel de pausa na virada do dia não tem teste próprio nem foi exercitado no navegador.

**Limitações**
- O calendário mensal mostra a aula só no dia em que começa; a continuação aparece nas visões semanal, diária e na lista do dia.
- O aviso de conflitos da janela (`HorizonWarning`) não foi exercitado no navegador.
- Voltar com painel aberto muda de página e fecha o painel (não fica na página).
- Previsto da Home × perfil: critérios inalterados.
- Ocultação de tarefas continua provisória (Etapa 4).

**QA humano pendente:** visual, responsivo, teclado, leitor de tela e celular real (gesto de voltar, campos de data).
