# Auditoria técnica e funcional: blocos 4A.1 a 4B (27/12/2026)

> **Documento histórico** (Auditoria 4A/4B). Estado atual em [VISAO_E_ROADMAP.md](VISAO_E_ROADMAP.md).

Somente auditoria: nenhum código, teste, regra ou dependência foi alterado.

## 1. Resumo executivo
Não foram encontrados defeitos críticos nem altos. Há **3 médios** e **2 baixos**, todos reproduzidos. O fluxo principal (cancelar, resolver, repor, cancelar a reposição, repor de novo, alterar, remover e desfazer) está íntegro. O "defeito de Tóquio" **não se reproduziu como defeito do produto**: aparece só com o relógio simulado do Playwright.

## 2. Branch e HEAD
`etapa-04-05-desenvolvimento`, `8f07bde98e41af57ba10aff4a321d61603bd6202` (igual ao esperado), árvore limpa. ZIP, bundle e contexto recebidos correspondem a esse HEAD. GitHub consultado só para leitura.

## 3. Resultado por bloco
| Bloco | Resultado |
|---|---|
| 4A.1 Conclusão e faltas | Aprovado com ressalva: A2 |
| 4A.2 Cancelamento | Aprovado nos cenários sondados (tarefa única, proteção da recorrência) |
| 4A.3 Alteração individual | Aprovado com ressalvas: A3, B2 e decisões D1 a D3 |
| 4A.4 Remoção e desfazer | Aprovado com ressalvas: A1, B1 |
| 4B Reposição e perdida | Aprovado com ressalvas: A3, B2 |

## 4. Achados
| ID | Severidade | Bloco | Resumo |
|---|---|---|---|
| A1 | MÉDIO | 4A.4 | "Desfazer" responde sucesso e a aula é apagada em seguida |
| A2 | MÉDIO | 4A.1/4A.2 | Alerta de falta continua pendente depois de corrigida a falta |
| A3 | MÉDIO | 4A.3/4B | Cadastro, edição e reativação não veem exceções além de 90 dias |
| B1 | BAIXO | 4A.4 | "Desfazer" devolve a aula com o valor antigo |
| B2 | BAIXO | 4A.3/4B | Reposição agendada pode ser movida para o passado |

## 5. Evidências
Cenários executados sobre a store real (relógio fixo 21/12/2026 10:00 SP), em arquivo temporário fora do Git, apagado depois.

### A1. Desfazer apaga a aula
- **Onde:** `domain/agendaRemoval.ts` `planAgendaRestore` (l. 60); `stores/data.ts` `restoreLessonToAgenda` (l. 197, chama `extendHorizon` l. 203); `domain/reconcile.ts` `isEditableFuture` (l. 33).
- **Passos:** remover uma aula futura recorrente; antes de desfazer, (a) pausar o aluno ou (b) retirar da programação o horário dela; desfazer.
- **Esperado:** a aula volta, ou o desfazer é recusado com o motivo.
- **Observado:** `restore.ok = true` e a aula não existe mais em `allLessons`.
- **Impacto:** perde-se a ocorrência e o registro; tarefas reabertas ficam ocultas. Alcance estreito: exige a mudança enquanto o aviso está aberto (cerca de 6 s, pausável). Não foi reproduzido pela interface.
- **Correção recomendada:** recusar em `planAgendaRestore` quando a programação ou a pausa atual já não geraria a aula.

### A2. Alerta de falta obsoleto
- **Onde:** `domain/lessonOutcome.ts` `applyOutcome` (l. 25) e `stores/data.ts` `setLessonOutcome` (l. 106) não mexem em tarefas; `domain/cancellation.ts` l. 66 só cancela o alerta se a situação imediatamente anterior for falta do aluno.
- **Passos:** na aula com falta que tem "Verificar faltas", corrigir para concluída; depois, cancelar.
- **Observado:** a tarefa segue `pending` nos dois momentos, urgente, afirmando que o aluno faltou. O segundo caso já constava como limitação no contexto.
- **Impacto:** Home, Tarefas, notificações e contadores.
- **Correção recomendada:** cancelar o alerta pendente quando a aula deixa de ser falta do aluno (e reabrir se voltar a ser).

### A3. Conflito tardio além de 90 dias
- **Onde:** `domain/studentPlan.ts` `withConflicts` (l. 63-67) e `domain/horizon.ts` `farConflicts` (l. 39) comparam só programações.
- **Passos:** marcar reposição 120 dias à frente, terça 18:00; cadastrar outro aluno toda terça 18:00.
- **Observado:** a prévia diz `ok`, sem conflitos; 40 dias depois a aula regular daquela data não é criada e aparece o aviso global de horizonte.
- **O inverso funciona:** mover ou repor sobre uma programação além de 90 dias é recusado (`conflict`).
- **Correção recomendada:** incluir nas prévias as aulas já materializadas fora da janela. Limitação já registrada na 4A.3.

### B1. Valor antigo ao desfazer
Remover, mudar o valor do aluno e desfazer: a aula volta com 8000 centavos e as vizinhas ficam com 9999. Causa: `planReprice` ignora removidas e nada reavalia no desfazer. Recomendação: reaplicar `priceOn` ao restaurar (confirmar a regra).

### B2. Reposição no passado
A criação recusa data passada (decisão de 27/12), mas `planLessonChange` (`domain/lessonChange.ts` l. 52-76) aceita mover a reposição agendada para antes de agora. A interface também aceita mover uma aula agendada comum para o passado. Recomendação: decidir D3.

## Respostas obrigatórias
1. **Mover e depois alterar a recorrência:** sim, a semana fica com três aulas. Ocorre ao mudar o horário (10:00) e também o dia da semana. É o mecanismo registrado como decisão sua (D1).
2. **Mover para dentro de uma pausa:** é permitido; pausa criada depois mantém a aula movida. Registrado como decisão de implementação (D2).
3. **Além de 90 dias:** alterar, repor e desfazer detectam; cadastrar, editar e reativar não detectam exceções (A3).

## 6. Testes executados
| Verificação | Resultado |
|---|---|
| `npm test`, America/Sao_Paulo | 824/824 (45 arquivos) |
| `npm test`, Asia/Tokyo | 824/824 |
| `npm test`, America/Los_Angeles | 824/824 |
| `npm run lint`, `typecheck`, `build` | sem erros (Node 22.24, após `npm ci`) |
| Sondagens da store | cenários da seção 5 |
| Chromium 1440 (São Paulo) e 375 (Tóquio) | mover, remover e desfazer, cancelar, recusar reposição passada, repor; sem erros de console nem rolagem horizontal |

Não verificado no navegador: aula perdida, cancelar reposição e reativação (cobertos pela suíte ou por sondagem da store). Sem dispositivo real nem leitor de tela.

## 7. Lacunas de cobertura
- Desfazer depois de pausa, mudança de programação ou de valor.
- Tarefas após correção de resultado.
- Cadastro, edição e reativação contra exceções além de 90 dias.
- Regras de 4A.3 aplicadas a reposições (data passada).
- Mover e depois mudar o dia da semana.
- Sem testes de DOM; fuso do navegador não é exercitado pela suíte (só o do Node).

## 8. Problemas preexistentes e fuso
**Home vazia em Tóquio:** reproduzida somente com `page.clock.set_fixed_time` do Playwright (Tóquio às 00h e 10h e Los Angeles às 00h de SP mostravam o dia 27 como selecionado). Alterando apenas `Date.now`, não ocorre em nenhum desses horários; as funções de data acertam as 24 horas em seis fusos. Causa provável: o `Date` substituído pelo relógio simulado interage mal com `TZDate`. Não classificado como defeito do produto. Recomendação: usar substituição de `Date.now` nas automações e conferir uma vez num aparelho real com outro fuso.

## 9. Decisões que precisam de aprovação
- **D1:** ao mudar horário ou dia da regra, a ocorrência já movida deve impedir a nova da mesma semana?
- **D2:** permitir mover aula ou marcar reposição dentro de pausa (hoje permitido)?
- **D3:** permitir mover aula agendada, inclusive reposição, para o passado?
- **D4:** falta deve cancelar a avaliação pendente (item [P] da especificação)? Risco por leitura de código, não reproduzido.

## 10. Correções antes do 4C
A2 e A1. B2 depende de D3.

## 11. Podem ficar para depois
A3 (há aviso quando a janela chega), B1; previsão da Home somando canceladas (financeiro, Etapa 5); aulas novas sem tarefas; "perdida" sem desfazer; sem tela de aulas removidas; dados em memória.

## 12. Parecer
A Etapa 4 (4A e 4B) está **estável para prosseguir**, desde que A1 e A2 sejam corrigidos antes ou no início do 4C e que D1 a D3 sejam decididos.

## 13. Correções (27/12/2026)
| Achado | Situação | Correção | Teste (`src/integration/correcoes4ab.test.ts`) |
|---|---|---|---|
| A1 | Corrigido | O desfazer revalida pausa, programação e conflitos; recusa com o motivo | 4 cenários |
| A2 | Corrigido | `syncOutcomeTasks`; o cancelamento sempre encerra o alerta | 3 cenários |
| A3 | Corrigido | `knownFarConflicts` confronta as aulas conhecidas além de 90 dias com a programação | 5 cenários |
| B1 | Decisão de produto | O valor original é preservado (sem mudança de código) | 1 |
| B2 / D3 | Corrigido | Aula agendada não ganha início no passado | 3 cenários |
| D2 | Decisão implementada | `domain/pauses.ts`; a pausa é recusada com aulas no período | 8 cenários |

D4: falta não deixa avaliação pendente. D1 (exceção e mudança de recorrência) não foi tratada.

**Aprovado pela responsável (27/12/2026):** no painel de pausa há uma opção, desmarcada por padrão, para retirar as aulas regulares intocadas do período. Elas não são recuperadas dentro do período pausado; na reativação, a geração recomeça na data de retorno. Reposições e aulas alteradas, avulsas ou com relatório continuam bloqueando.

Verificação: 853/853 em São Paulo, Tóquio e Los Angeles; lint, typecheck e build sem erros; Chromium 1440 e 375 px (pausa e mover para o passado). Desfazer, tarefas e conflitos além de 90 dias não foram exercitados no navegador (cobertos pela suíte).
