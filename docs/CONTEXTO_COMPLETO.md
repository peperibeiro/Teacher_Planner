# CONTEXTO DO PROJETO — TEACHER PLANNER

Para uma IA sem acesso a conversas anteriores. Atualizado em 28/12/2026 na branch `etapa-05-5c1` (a partir de `db10b16`, 5C); a 5C foi criada de `9452ec8` (5B); a `main` em `c5e8b1b` contém só até o 4D. Confira o HEAD com `git rev-parse HEAD`.

## 1. Propósito
Planner de uma única professora de inglês particular EAD (Livia).
Prioridade: **Aluno → Agenda → Planejamento → Aula → Avaliação → Análise da evolução → Continuidade do ensino.**
Não implementar multiusuário nem generalizar agora.

## 2. Estado atual
- **IMPLEMENTADO:** etapas 0–5C (alunos, recorrência, preços, calendários, tarefas, notificações, estados das aulas, reposições, avulsas, arquivamento, ações em linhas, durações de 15 a 120 min, modo escuro, avaliação por aula, análise individual, menu Aulas e planejamento). Dados em memória com mocks: recarregar repõe tudo, inclusive apaga avaliações, níveis e planejamentos salvos (só o tema persiste).
- **VALIDAÇÃO TÉCNICA:** `npm ci`, lint, typecheck, Vitest e build do 4D **aprovados, conforme confirmação da usuária**.
- **PENDENTE:** validação manual do 4D (só conta com confirmação da usuária), revisão humana do 4C, QA com leitor de tela e celular real.
- **5A:** validada tecnicamente (`npm ci`, Vitest, lint, typecheck, build; conferência visual em desktop e celular no Chromium); revisão da responsável pendente.
- **4E:** validada tecnicamente; revisão da responsável pendente.
- **5B:** aba Análise no perfil (`features/students/analysis`, `domain/analysis.ts`, `domain/levels.ts`, `store.developmentLevels`); validada com Vitest, lint, typecheck, build e Chromium (desktop, celular, claro e escuro); revisão da responsável pendente.
- **5C:** concluída: menu `/aulas`, `LessonPlan` (`domain/lessonPlan.ts`, `features/lessons/`), quadro de 5 colunas; validada com Vitest, lint, typecheck, build e Chromium (1440 e 375 px); revisão da responsável pendente.
- **PLANEJADO:** 5D → 5E → 5F → 6 → 7 → 8 (PWA e notificações avançadas) → 9 (QA e lançamento).
- **Próximo passo:** 5D, só a pedido. Pendentes: revisão da 4E, 5A, 5B, 5C e checklist manual do 4D.
- **Requisitos oficiais:** [docs/Teacher_Planner_Documento_Mestre.md](Teacher_Planner_Documento_Mestre.md).

Detalhes e critérios: [docs/VISAO_E_ROADMAP.md](VISAO_E_ROADMAP.md).

## 3. Fontes e como começar
1. [Documento-Mestre](Teacher_Planner_Documento_Mestre.md) para requisitos e visão.
2. Código e `package.json` para o que existe de fato.
3. `CLAUDE.md`, `docs/` e este arquivo.
4. O pedido da tarefa atual define o que fazer.

- Confira `git status`, branch, `git log --oneline -10` e HEAD. Preserve alterações locais.
- Branch de trabalho: `etapa-05-5c1`. `main` em `c5e8b1b`, com as etapas 0–4D.
- Verificar o remoto antes de usar; nada da 5C foi publicado.
- Sem push, merge, force push ou release sem autorização.
- Git: [histórico completo](HISTORICO.md), com commits, resultados e limitações de cada entrega.

## 4. Tecnologia
Vue 3, TypeScript, Vite, Pinia, Vue Router, `@date-fns/tz`, CSS próprio, Vitest, ESLint, `vue-tsc`. Node 22.18+ (linha 22) ou 24.11+.
Comandos: `npm ci`, `npm run dev`, `lint`, `typecheck`, `test`, `build`.

| Onde | O quê |
|---|---|
| `src/domain/` | regras puras |
| `src/stores/data.ts` | fonte única: `allLessons`, `allTasks`, `allNotifications`; `lessons` etc. são visões |
| `src/features/` | calendário, alunos, tarefas, notificações |
| `src/mocks/`, `src/services/` | dados de exemplo e fronteira de dados |

Modelos: `docs/DATA_MODEL.md`. Arquitetura: `docs/TECHNICAL_ARCHITECTURE.md`.

## 5. Regras de negócio que não podem ser quebradas

### Planejamento e quadro (5C)
- Um `LessonPlan` por ocorrência; concluído só com link https. Situação e coluna são derivadas, nunca armazenadas. Faltas não são cancelamentos e não entram no quadro. Planos e versões nunca são apagados. Regras em `docs/PRODUCT_SPEC.md` 3.9.1.

### Aulas e horários
- Duração de 15, 30, 45, 60, 75, 90, 105 ou 120 min (`DURATIONS` em `domain/schedule.ts`); o início aceita qualquer minuto. Durações históricas são preservadas: podem ser mantidas na própria recorrência ou aula, mas não usadas em horário, aula avulsa ou reposição novos.
- Tema claro/escuro: `app/theme.ts`, `stores/theme.ts`, `styles/theme-dark.css`.
- Conflitos consideram sobreposição real de intervalos. Aulas apenas encostadas não conflitam. Aulas canceladas não bloqueiam outros horários ou alunos; as recorrentes e as reposições **protegem o próprio aluno naquela data e hora de início** (a recorrência não recria). **Avulsa** cancelada ou removida não protege nem bloqueia.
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
- **Tarefas:** "Verificar faltas" só fica pendente com falta do aluno; "Avaliar aula" só para aula concluída (criada ou reaberta ao concluir; cancelada se virar falta ou cancelamento; concluída **somente** ao salvar a avaliação). "Resolver cancelamento" não é afetada.
- Meet e Drive são links individuais por aluno; não criar link global da professora.
- Preferência de cobrança por ausência: `unset | charge | no_charge`; sem efeitos financeiros nesta etapa.
- Valores em centavos inteiros. **Cada aula congela o seu (`Lesson.priceCents`)**; o aluno tem `priceHistory` com vigências (`domain/price.ts`). Mudança de valor tem data própria (padrão hoje) e só altera aulas normais **recorrentes** futuras, agendadas e sem histórico (a avulsa mantém o valor do agendamento). Reposição vale 0: a cobrança é da original.
- Sem Supabase, autenticação ou persistência antes da Etapa 6. Dados ainda ficam em memória e reiniciar a aplicação repõe os mocks.

### Estados, cancelamento e reposição
- Concluir ou registrar falta só após o término da aula; o horário passar não conclui nada. Corrigir um resultado exige confirmação.
- Cancelar exige motivo e autor; a aula fica no histórico. A tarefa "Resolver cancelamento" termina com **remarcar** (reposição de valor 0, ligada à original) ou **perdida** (sem desfazer). No máximo uma reposição não cancelada por original; cancelar a reposição reabre a mesma tarefa.
- Alteração individual muda só aquela aula, preserva id e valor e não é sobrescrita pela recorrência.

### Avaliação por aula (5A)
- Entidade `LessonEvaluation` em `store.evaluations` (`domain/evaluation.ts`, `features/evaluation/`): uma por aula concluída; nunca apagada.
- Sugestões: calculadas na hora, só na próxima aula válida; nunca copiadas. Regra detalhada em `docs/PRODUCT_SPEC.md` 3.8.
- A confirmar: não buscar avaliação mais antiga quando a anterior não foi avaliada; avaliação de aula corrigida para falta/cancelada fica só para consulta.

### Remoção, arquivamento e restauração
- Remover da agenda é remoção lógica (`agendaRemoval`): só aula agendada sem relatório; não é cancelamento nem falta; "Desfazer" revalida conflito, pausa e programação.
- Arquivar não muda o `status`; o período arquivado bloqueia geração como uma pausa. Aulas regulares futuras só são retiradas pela opção explícita; reposição, avulsa, alterada ou com relatório bloqueiam.
- Restaurar aluno antes ativo devolve as aulas retiradas pelo arquivamento da data de retorno em diante; aula já iniciada não volta; conflito bloqueia a restauração inteira. Antes pausado volta pausado.

### Desempenho e visual
- Preservar o índice de calendário e `shallowRef`.
- Identidade visual pastel aprovada; primária dos botões `#6B5BD2`.
- Não mudar tokens, design system, tipografia ou espaçamentos sem necessidade e autorização.
- A cor não pode ser a única identificação de aluno; usar nome/iniciais.
- Interface pt-BR e responsiva.

## 6. Limitações conhecidas (não mudar regra sem confirmar)
- 5C.1: mudança de programação, pausa ou arquivamento ainda pode retirar aula futura com plano; o plano passa ao Histórico de planejamentos.
- Planos, versões e histórico ficam em memória: recarregar apaga.
- Aulas são geradas 90 dias à frente; a checagem posterior compara programações e pode acusar uma ocorrência que foi movida.
- Não há tela para ver ou restaurar aulas removidas depois que o aviso "Desfazer" vence.
- Aulas novas (cadastro, reposição, avulsa) não geram tarefa de preparação.
- O calendário mensal mostra aula que cruza a meia-noite só no dia do início.
- Previsto da Home soma canceladas, faltas e concluídas; o do perfil, só futuras agendadas. Falta definir o cobrável.
- Com o relógio simulado do Playwright a Home pode aparecer vazia em fuso adiantado; não usar `page.clock`.
- Testes sem DOM.

## 7. Entrega entre IAs
No mesmo HEAD: ZIP (sem `.git`, `node_modules`, temporários), bundle (`git bundle verify` e `list-heads`), patch desde a base pedida (`git apply --check` em cópia limpa) e este arquivo. Informar HEAD, branch, tamanhos e SHA-256. Não inventar histórico nem resultados.
