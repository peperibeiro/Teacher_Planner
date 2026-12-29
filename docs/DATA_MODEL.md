# Modelo de dados

**PLANEJADO (Etapa 6):** o esquema abaixo ainda não existe. O modelo implementado, em memória, está nas seções finais.

PostgreSQL (Supabase). Todas as tabelas têm `id uuid`, `teacher_id uuid` (→ `auth.users`), `created_at`, `updated_at`. Exceção: em `teacher_settings`, `teacher_id` é a chave.

## Enums
| Enum | Valores |
|---|---|
| lesson_type | normal, makeup |
| lesson_status | scheduled, completed, cancelled, student_absence, teacher_absence |
| cancel_actor | student, teacher |
| resolution | pending, makeup_scheduled, lost |
| billing_status | pending, billable, not_billable |
| billing_policy | charge, do_not_charge, decide |
| rating | good, average, insufficient |
| content_coverage | complete, incomplete |
| task_type | prepare_plan, review_lesson, resolve_cancellation, absence_alert |
| task_status | pending, done, cancelled |
| absence_window | all_time, monthly, since_last_communication |

## Entidades
**teacher_settings:** teacher_name, timezone (padrão America/Sao_Paulo), absence_threshold?, absence_window?, default_template_id?, show_weekly_summary (exibir o resumo semanal no horário do plano; o texto é calculado da recorrência cadastrada, por exemplo "4 encontros por semana, 120 min", sem valor fixo).

**students:** name, level, age?, objective, notes, color_key, drive_url?, price_per_lesson numeric(10,2), meet_url? (https, individual), policy_student_absence, policy_student_cancel, policy_teacher, policy_lost (billing_policy), active_from, active_until?.

**schedule_rules:** student_id, weekday (ISO 1=segunda…7=domingo), start_time (hora local), duration_minutes, valid_from, valid_until?.

**lessons:** student_id, schedule_rule_id?, occurrence_date? (data de origem na regra), starts_at e ends_at (timestamptz), lesson_type, status, cancel_reason?, cancelled_at?, cancelled_by?, status_before_cancel?, resolution?, makeup_for_id?, price_snapshot, billing_status, contents?, template_id?.

**lesson_reports:** lesson_id (único), participation, comprehension, reading, writing, pronunciation, engagement (rating), content_completed, showed_progress, progress_notes, observations, next_suggestions.

**tasks:** type, student_id, lesson_id?, dedupe_key, title, due_at, status, completed_at?.

**plan_templates:** name, storage_path, version, default_contents?, active.

**plan_documents:** lesson_id, template_id, template_version, version, storage_path, file_name, values jsonb (valores usados), generated_at.

**absence_communications:** student_id, period_start?, period_end, absence_count, lesson_ids, communicated_at, notes.

**payments:** student_id, amount, paid_at, reference_month, notes.

## Relações
- student 1—N schedule_rules, lessons, payments, absence_communications
- lesson 1—0..1 report; 1—N plan_documents e tasks
- lesson original 1—N reposições (no máximo uma ativa)

## Integridade
1. `duration_minutes` em (15, 30, 45, 60, 75, 90, 105, 120) para registros novos; a migração da Etapa 6 deve aceitar as durações históricas.
2. `ends_at > starts_at`.
3. Sem sobreposição entre aulas não canceladas da mesma professora (constraint de exclusão).
4. Único (schedule_rule_id, occurrence_date): regenerar não duplica.
5. `cancelled` exige motivo, data, autor e resolução.
6. `makeup` exige `makeup_for_id` apontando para uma aula **normal**, do mesmo aluno e professora.
7. Índice único parcial em `makeup_for_id` para reposições não canceladas.
8. Reposição tem `billing_status = not_billable`.
9. Único (teacher_id, dedupe_key) em tasks: `tipo:lesson_id`; alerta de faltas usa `absence:student_id:ciclo`.
10. Relatório só para aula concluída.
11. Aulas, relatórios e pagamentos não são apagados em cascata; aluno é inativado.
12. FKs compostas com teacher_id impedem ligar dados de donos diferentes.

## Links
**Arquivamento (4D):** `Student.archive {archivedAt, previousStatus}` presente enquanto arquivado (`status` não muda) e `Student.archivedPeriods [{from, to?}]`, períodos sem geração de aulas, além das pausas. No banco: `archived_at?`, `status_before_archive?` e os períodos em tabela própria, como as pausas.

`Lesson.agendaRemoval.byArchive` (4D.1) marca a remoção feita pelo arquivamento; remoções manuais não têm. No banco: origem da remoção junto de `agenda_removed_at`. Restaurar um aluno que estava ativo desfaz só as marcadas, ainda não iniciadas e da data de retorno em diante.

`students.meet_url` e `students.drive_url` são opcionais, individuais e validados como `https` (no app em `src/domain/links.ts`; no banco, por constraint `CHECK (url ~ '^https://')`). Não há link global em `teacher_settings`.

## Segurança
- RLS em todas as tabelas: `teacher_id = auth.uid()` em leitura e escrita.
- Buckets privados `plan-templates` e `plan-documents`, caminho iniciado pelo teacher_id, com políticas equivalentes.
- Cadastro público desativado; a conta é criada no painel.
- Migrations SQL versionadas.

## Valores derivados (não armazenar)
Previsto, faturável, recebido, contagem de faltas e médias dos gráficos.

## Notas da Etapa 2
- `tasks.status` continua `pending`, `done` ou `cancelled`. A urgência é derivada de `due_at` e nunca é gravada.
- **notifications [P, a confirmar na Etapa 8]:** `task_id`, `created_at`, `read_at?`. Título e resumo vêm da tarefa; no banco há uma notificação por tarefa e a mesma chave de deduplicação.

## Modelo atual no aplicativo (Etapa 3, em memória)
Fonte: `src/domain/types.ts`. A Etapa 6 converte para as tabelas acima.

| Campo | Significado |
|---|---|
| `Student.status`, `pauses [{from, to?}]` | `active` ou `paused`; nada é gerado dentro de uma pausa |
| `Student.schedule {startDate, endDate?, slots}` | horários semanais; cada um com `validFrom?` e `validUntil?` |
| `Student.priceCents` | último valor definido (pode ainda não estar em vigor) |
| `Student.priceHistory? [{from, priceCents, model?}]` | vigências do valor e do modelo (`hourly`/`fixed`; ausente = fixo); `lessonPrice(aluno, data, minutos)` calcula |
| `Student.priceModel?`, `Student.billingOff? [{from, to?}]` | modelo do último valor; intervalos fora do controle financeiro (5F.3) |
| `Lesson.makeupForIds?`, `Lesson.priceChanges?` | origens de uma reposição (`originIds`; antigo: só `makeupForId`); histórico de preço da aula (5F.4) |
| `Lesson.hourlyCents?` | valor por hora usado em `Lesson.priceCents` |
| `Lesson.priceCents` | valor congelado da aula; reposição = 0 |
| `Lesson.ruleId?` | horário recorrente de origem |
| `Lesson.hasReport?` | protege a aula contra a agenda e a reprecificação |
| `Lesson.makeupForId?` | aula original de uma reposição |

Para o banco (Etapa 6): `price_snapshot` corresponde a `Lesson.priceCents`; falta criar a tabela de vigências de valor (por aluno), e a unicidade por instante deve considerar as canceladas.

### Cancelamento (Etapa 4A, em memória)
| Campo no aplicativo | Coluna em `lessons` |
|---|---|
| `Lesson.cancellation.reason` | `cancel_reason` |
| `Lesson.cancellation.by` | `cancelled_by` |
| `Lesson.cancellation.cancelledAt` | `cancelled_at` |
| `Lesson.cancellation.previousStatus` | `status_before_cancel` |
| `Lesson.resolution?` | `resolution` (só na aula original cancelada; reposição cancelada não tem resolução própria) |

### Alteração individual (Etapa 4A, em memória)
| Campo no aplicativo | Coluna em `lessons` (planejada) |
|---|---|
| `Lesson.start` / `durationMinutes` | `starts_at` / `ends_at` (valores atuais) |
| `Lesson.origin?.start` | `original_starts_at` (e dele sai `occurrence_date`) |
| `Lesson.origin?.durationMinutes` | `original_duration_minutes` |

`origin` só existe em aula alterada, é gravado uma vez e não muda. A identidade continua sendo `id` (no banco, `schedule_rule_id` + `occurrence_date`): nunca é recalculada a partir dos valores atuais.

A resolução é da aula; `tasks.status` é da tarefa "Resolver cancelamento". Em reposição cancelada, a tarefa fica ligada à aula original.

### Remoção da agenda (Etapa 4A, em memória)
| Campo no aplicativo | Coluna em `lessons` (planejada) |
|---|---|
| `Lesson.agendaRemoval?.removedAt` | `agenda_removed_at` (nulo = na agenda) |
| `Lesson.agendaRemoval?.previousStatus` | `agenda_removed_previous_status` |
| `Lesson.agendaRemoval?.taskIds` | tarefas canceladas pela remoção (tabela auxiliar ou coluna), para o desfazer |

A remoção é **lógica**: a linha continua em `lessons` com `id`, `origin`, `schedule_rule_id`, preço e vínculos intactos, e `status` **não muda**. Aula removida não aparece na agenda, não ocupa horário, não conta em resumos e não é cancelamento nem falta. Só aula `scheduled` sem relatório é elegível; reposição ligada a aula cancelada não é removida (cancela-se a reposição). Desfazer apaga o registro (a mesma linha volta). Toda consulta operacional filtra `agenda_removed_at is null`; a geração de recorrência consulta também as removidas.

### Aula avulsa (4C)
`Lesson` com `kind: 'normal'`, sem `ruleId`, `origin` nem `makeupForId`; id `single:<aluno>:<data>:<HHmm>:<n>`; valor congelado no agendamento.

### Avaliação por aula (5A, em memória)
`LessonEvaluation` (`store.evaluations`, fonte única; não fica dentro de `Lesson`): `id` (`evaluation:<lessonId>`), `lessonId` (único), `studentId`, `participation`, `comprehension`, `reading`, `writing`, `pronunciation`, `engagement` (rating), `content`, `evolved`, `evolutionNotes?`, `notes?`, `suggestions?`, `createdAt`, `updatedAt`. Na Etapa 6 corresponde a `lesson_reports` (`content` ↔ `content_completed`, `evolved` ↔ `showed_progress`, `evolutionNotes` ↔ `progress_notes`, `notes` ↔ `observations`, `suggestions` ↔ `next_suggestions`). Nunca é apagada por correção da aula, cancelamento ou arquivamento. `Lesson.hasReport` não é usado pela avaliação: aula concluída já é protegida da agenda.

### Níveis de desenvolvimento (5B, em memória)
`LevelRecord` (`store.developmentLevels`): `id`, `studentId`, `skill` (`speaking`, `comprehension`, `reading`, `writing`), `level` (`basic`, `intermediate`, `advanced`), `date` (AAAA-MM-DD, não futura), `note?`, `createdAt`, `updatedAt`, `revisions[]` (`level`, `date`, `note?`, `replacedAt`). Nível atual = registro de data mais recente da habilidade. Nunca é apagado nem calculado; `Student.level` (texto do cadastro) continua independente. Frequência e métricas são derivadas na hora e não são armazenadas.

### Planejamento (5C, em memória)
`LessonPlan { id: plan:<lessonId>, lessonId, studentId, objective, content, activities, materials, notes, link?, createdAt, updatedAt, revisions[], retired? }`, em `store.lessonPlans`. No máximo um por `lessonId`; nunca apagado. Situação e coluna do quadro não são armazenadas (`domain/lessonPlan.ts`). `revisions` guarda `{ campos do plano, savedAt }`. `retired` (`at, reason, kind, start, originalStart, durationMinutes`) é um retrato da aula que saiu da agenda, pois ela pode ter sido apagada (`syncRetirement`). Na Etapa 6, versões em tabela própria. `Lesson.movedFrom?` guarda o primeiro início de uma aula avulsa reagendada (as recorrentes e reposições usam `origin`). Na Etapa 6: chave única em `lesson_id`.

### Ainda sem modelo (planejado)
Níveis e métricas (5B), tarefas personalizadas e lembretes (5D), temporizador (5E). Não criar campos antes da etapa. Desde a 4E a duração nova é de 15 a 120, de 15 em 15; registros antigos (inclusive acima de 120 min) são preservados e continuam válidos.

### Financeiro (5F, em memória)
`Charge` (aluno, aula, `occurrenceKey`, origem manual/automática, valor, referência, vencimento, `cancelledAt`, `revisions`), `Payment` (aluno, valor, data, forma, observação, `allocations`, `reversedAt`), `BillingPolicy` e `decided` (decisão por `aula:estado`). Regras em `domain/finance.ts`, estado em `stores/finance.ts`. Na Etapa 6: unicidade por `occurrenceKey`.
