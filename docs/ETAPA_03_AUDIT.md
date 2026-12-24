# Etapa 3 — auditoria técnica (Tarefa 11)

Data: 24/12/2026. Código auditado: `149ac6f139735b7ab4a67a6f236fc845fbc4723f` (branch `etapa-03-alunos`). Nenhuma funcionalidade foi alterada: este relatório é só diagnóstico. **Nenhuma correção deve começar sem aprovação da responsável.**

## 1. Resumo

- **Crítico:** nenhum achado. **Alto:** 3. **Médio:** 5. **Baixo:** 6. **Informativo:** ver seção 6.
- A base está organizada (regras puras em `domain/`, store com substituição imutável, prévia sem efeitos). Os problemas sérios estão em casos de borda das regras de negócio, não na estrutura.
- A Etapa 3 **não está pronta para ser encerrada** sem decidir A-01 a A-03.

## 2. Como foi verificado e o que não foi

| Item | Situação |
|---|---|
| Entregáveis recebidos (antes da auditoria) | `git bundle verify` passou (heads `149ac6f` etapa-03-alunos, `b2d9c18` main); ZIP idêntico a `git archive` do HEAD; `git apply --check` e aplicação sobre `33c5ce7` produziram a mesma árvore do HEAD (`252c5502ff75c7c18cb099959b88e759af178b5f`); `CONTEXTO_PARA_IA.md` anexado igual ao do repositório |
| GitHub (`git ls-remote`, só leitura) | `main` em `b2d9c18`; `etapa-03-alunos` **não existe** no remoto |
| `npm run lint`, `typecheck`, `test`, `build` | **Não executados.** O ambiente não tem as dependências do projeto e a instalação de pacotes está bloqueada |
| Chromium (fluxos, teclado, larguras) | **Não executado** (não há build) |
| Suíte em outros fusos | **Não executada** |
| Desempenho (`tools/perf/`) | **Não medido** |
| Regras de negócio | Reproduzidas executando o código real de `src/domain` e `src/mocks` com `tsx`, `TZ=America/Sao_Paulo`, relógio fixo em seg 21/12/2026 10:00 e **substitutos mínimos** de `date-fns` e `@date-fns/tz`. A store Pinia não foi executada. Não equivale a rodar a suíte |
| Interface, rotas, acessibilidade | Leitura do código |

Os resultados históricos registrados no handoff e no contexto (como 619/619 testes) **não foram reconferidos**.

Marcas usadas: **[Reproduzido]** executado como descrito acima; **[Código]** defeito visível na leitura, não executado; **[Suspeita]**; **[Melhoria]** opcional.

## 3. Achados altos

### A-01 — Alterar a programação recria como "agendada" uma aula cancelada [Reproduzido]
- **Onde:** `domain/reconcile.ts`, `planReconcile` (linha 48: `occupied` ignora canceladas); `domain/schedule.ts`, `applyScheduleChange` (horário alterado ganha id novo).
- **Evidência:** Maria com a aula de qui 24/12 09:00 cancelada; mudando só a duração da quinta de 60 para 90 min, o dia 24/12 passa a ter `09:00 60 min cancelada` **e** `09:00 90 min agendada`. O mesmo acontece mudando o horário e, em outro dia, voltando ao original (31/12: cancelada + agendada às 09:00). A prévia a conta como aula nova comum, sem avisar.
- **Como reproduzir:** em teste de domínio, marcar uma ocorrência futura como `cancelled` e salvar o aluno com outra duração. Pela interface atual **não é possível**, porque ainda não há ação de cancelar (Etapa 4); o único cancelamento dos mocks é passado.
- **Impacto:** o cancelamento é desfeito na prática; a aula volta a contar na agenda, no previsto e, no futuro, em tarefas e cobrança. Contraria "cancelada permanece no histórico" no espírito: o registro fica, mas o horário é reocupado sozinho. Passa a ser visível assim que a Etapa 4 existir.
- **Correção recomendada:** decidir a regra (sugestão: não gerar ocorrência do mesmo aluno em instante que tenha aula cancelada por ele, pelo menos quando só a duração muda) e cobrir com teste. Resolver **antes da Etapa 4**.

### A-02 — "Agora" fica parado no carregamento: pausa e edição podem remover aulas que já aconteceram [Reproduzido no domínio + Código]
- **Onde:** `stores/data.ts`, `now` (linha 29, atualizado só em `load`, linha 92), usado por `planContext()` em prévia, salvamento, pausa e reativação.
- **Evidência:** com `now` = 08:00 (hora do carregamento), pausar Maria "a partir de hoje" coloca a aula de hoje 09:00 em `toRemove`, mesmo que o relógio real já marque 11:00.
- **Como reproduzir:** abrir o app antes de uma aula, deixar a aba aberta até depois dela e pausar o aluno (ou mudar o horário) sem recarregar. Após a meia-noite, "hoje", as datas mínimas dos campos e a urgência das tarefas também ficam no dia anterior.
- **Impacto:** perda de ocorrência já realizada (histórico). Hoje os dados são só de memória; com persistência (Etapa 6) seria **crítico**.
- **Correção recomendada:** obter `nowSP()` no momento de cada plano e atualizar `data.now` periodicamente e ao voltar para a aba. Não muda regra de negócio.

### A-03 — Mudar o valor por aula altera o valor de aulas já concluídas no previsto [Reproduzido]
- **Onde:** `domain/summary.ts`, `summarize` (linhas 19–29, usa o `priceCents` atual do aluno); `domain/types.ts`, `Lesson` não guarda preço.
- **Evidência:** Maria de R$ 80 para R$ 100: previsto do mês sobe de R$ 3.265 para R$ 3.445; R$ 100 dessa diferença vêm de 5 aulas **já concluídas**.
- **Como reproduzir:** editar o valor de um aluno e comparar o cartão "previsto no mês" da Home.
- **Impacto:** contraria a regra que o `CLAUDE.md` lista como inquebrável ("preço da aula fica congelado") e a especificação 3.6 [P]. Ainda não há pagamentos, mas o financeiro (Etapa 5) herdaria o erro.
- **Correção recomendada:** gravar o preço na aula ao criá-la e definir a partir de quando um novo valor vale para aulas futuras já geradas (**decisão da responsável**).

## 4. Achados médios

### M-01 — Ocorrência some sem aviso quando o instante já tem reposição do próprio aluno [Reproduzido]
- **Onde:** `domain/reconcile.ts`, `planReconcile` (linhas 48 e 50).
- **Evidência:** Pedro tem reposição hoje 13:00; mudando o horário recorrente para segunda 13:00, `ok: true`, zero conflitos, e a primeira aula normal criada é só em 28/12. Já um horário 12:30 de 60 min é **bloqueado** por conflito.
- **Como reproduzir:** pela interface, antes das 13:00, editar Pedro deixando um horário no dia da semana de hoje às 13:00.
- **Impacto:** a aula regular daquela semana não existe e a prévia não diz por quê; comportamento incoerente com a sobreposição parcial. Vale também para aulas concluídas ou com falta que continuem no mesmo instante.
- **Correção recomendada:** tratar como conflito ou listar na prévia como "não criada" (decisão da responsável).

### M-02 — Extensão do horizonte descarta o aluno inteiro, sem aviso, por um único conflito [Reproduzido; hoje latente]
- **Onde:** `stores/data.ts`, `extendHorizon` (linha 82).
- **Evidência:** dois cadastros começando além de 90 dias são aceitos sem verificação (nenhuma aula gerada). Quando entram na janela, o segundo tem 5 ocorrências, 1 em conflito, e **nenhuma** é criada. Aluno nessa situação também não consegue salvar nem uma mudança de nome (`ok: false`, 13 conflitos, sem mudar horários).
- **Como reproduzir:** só em teste. No app atual `extendHorizon` roda no `load`, que recria os mocks; passa a ser alcançável com persistência (Etapa 6).
- **Impacto:** agenda incompleta sem qualquer sinal; aulas sem conflito também se perdem.
- **Correção recomendada:** criar as ocorrências sem conflito e informar as demais; verificar conflitos entre programações (e não só entre aulas geradas) para datas além da janela.

### M-03 — Painéis de aula e de tarefa continuam abertos ao navegar com "voltar" [Código]
- **Onde:** `layout/AppShell.vue` (painéis fora do `RouterView`); `stores/ui.ts`, `openLessonId`/`openTaskId` só são limpos pelo botão fechar.
- **Como reproduzir:** abrir um perfil, abrir os detalhes de uma aula e usar Voltar do navegador (ou gesto no celular).
- **Impacto:** o painel fica sobre outra tela; no celular o gesto de voltar não fecha o painel, como a usuária esperaria. Vale também para o painel de notificações.
- **Correção recomendada:** fechar os painéis na mudança de rota.

### M-04 — Documentação contraditória ou desatualizada [Código]
- `README.md` (linha 5) diz que formulários, pausa/reativação e perfil ainda faltam.
- `PRODUCT_SPEC.md` 3.1 e 5.1, `DATA_MODEL.md` (integridade 1), `BUILD_ROADMAP.md` e `DECISIONS.md` (2026-12-17) tratam a granularidade das durações como **em aberto**; o código e o handoff aplicam múltiplos de 30. A decisão não tem entrada própria em `DECISIONS.md`.
- `DATA_MODEL.md` não descreve `status`, `pauses`, `ruleId`, `hasReport`, `makeupForId` nem `priceCents`.
- `ETAPA_03_HANDOFF.md`: seções 5 e 8 ainda descrevem como pendente ou "intocado" o que já foi feito.
- `DECISIONS.md`: a entrada "depois de salvar volta para a listagem" (2026-12-22) não está marcada como parcialmente substituída.
- **Correção recomendada:** atualizar em uma tarefa só de documentação, depois das decisões da seção 7.

### M-05 — Ligações de interface sem teste automatizado [Código]
- **Onde:** não há ambiente DOM; `BaseDrawer` (foco, Esc), guards de saída ligados ao componente, `AppShell`, navegação do calendário e painel de pausa só foram conferidos por roteiros temporários de Chromium, fora do repositório.
- **Faltam também testes** para: cancelada + mudança de duração (A-01), relógio avançando (A-02), mudança de preço (A-03), reposição no instante do horário (M-01), extensão parcial (M-02).
- **Impacto:** regressões nessas ligações passam despercebidas.
- **Correção recomendada:** acrescentar os testes de domínio junto de cada correção; avaliar testes de navegador no repositório (exigiria dependência de desenvolvimento, com aprovação).

## 5. Achados baixos

| Id | Achado | Onde | Como reproduzir / impacto | Correção |
|---|---|---|---|---|
| B-01 [Código] | Erro de "Data da mudança" não é ligado ao campo e o foco não vai até ele | `StudentForm.vue` linhas 130–131 (`BaseField` sem `error`) | Editar horários, "A partir de uma data", deixar vazio, "Ver prévia": sem `aria-invalid` nem foco | Passar `:error` ao `BaseField` |
| B-02 [Código] | Detalhe da aula não oferece "Cadastrar link" (especificação 3.10) | `LessonDetailDrawer.vue` linhas 46–48 | Abrir aula de aluno sem link | Adicionar o link para a edição |
| B-03 [Reproduzido + Código] | Prévia de aluno com pausa **futura** diz que conflitos só serão vistos na reativação, mas já confere e mostra os conflitos das aulas anteriores à pausa | `StudentPreview.vue` linha 88 | Pausar para data futura e mudar o horário para um ocupado | Texto próprio para pausa futura |
| B-04 [Código] | Aula que cruza a meia-noite é cortada às 24h e não aparece no dia seguinte (o conflito é detectado corretamente) | `domain/calendar.ts`, `placement` linha 81 | Cadastrar 23:30 com 90 min | Indicar continuação, ou aceitar como limitação |
| B-05 [Código] | Resumo "N encontros por semana, M min" citado na especificação não existe | cartão e perfil | Conferir `PRODUCT_SPEC` 3.1 | Implementar ou retirar da especificação |
| B-06 [Melhoria] | `planSaveStudent` com id inexistente cria outro aluno em silêncio; a store não valida o formato da data de pausa/retorno; o foco preso do `BaseDrawer` não considera `select`/`textarea` (nenhum painel atual os usa) | `domain/studentPlan.ts`, `stores/data.ts`, `BaseDrawer.vue` | Só por chamada direta | Endurecer antes da Etapa 6 |

## 6. Pendências conhecidas (informativo, salvo indicação)

| # | Pendência | Evidência e consequência real | Classificação |
|---|---|---|---|
| 1 | Previsto da Home × perfil | [Reproduzido] Home: R$ 3.265 (41 aulas normais do mês, das quais 23 concluídas, 1 cancelada, 1 falta, 16 agendadas). Soma do "restante do mês" nos perfis: R$ 1.195. A Home segue a especificação seção 6; a cancelada entra na conta. Os rótulos diferentes evitam parte da confusão | Informativo; decidir se cancelada sai (o defeito de preço é A-03) |
| 2 | Tarefas de aulas removidas ocultas | [Reproduzido] mudar o horário da Maria oculta 2 tarefas pendentes; como a aula nova tem id novo, elas não voltam e ficam guardadas sem tela. Após pausa e retorno os ids são os mesmos e elas voltam | Informativo (provisório; decidir na Etapa 4) |
| 3 | Data e janela calculadas no carregamento | Consequência maior que a descrita: ver **A-02** | Alto |
| 4 | Painéis e botão Voltar | Ver **M-03** | Médio |
| 5 | Protegidas ficam no horário antigo | [Reproduzido] cancelada 24/12 09:00 fica e surge 15:00; com relatório em 31/12, o dia fica com **duas** aulas agendadas (09:00 e 15:00), ambas contadas no previsto | Informativo (regra aprovada); vale avisar na prévia |
| 6 | Aulas novas sem tarefas | [Código] tarefas só nascem em `load` (mocks). Aluno cadastrado não gera "Preparar plano" | Informativo (Etapa 4) |
| 7 | Conflitos de pausados só na reativação | [Código + testes existentes] a reativação bloqueia; enquanto pausado, o horário pode ser ocupado por outro. Ver B-03 | Informativo |
| 8 | Dados em memória | Recarregar repõe os mocks; o aviso nativo só protege formulário com alterações não salvas | Informativo (Etapa 6) |

Outras limitações confirmadas na leitura: aulas e conflitos só até 90 dias; meses além disso aparecem vazios; início de horário aceita qualquer minuto; cadastro sem horários e valor zero são aceitos; exibição de datas em telas depende de `lesson.start` ser um `TZDate` (verdadeiro hoje; a Etapa 6 precisa converter o que vier do banco).

**Verificado sem problema (reproduzido):** pausa seguida de retorno restaura exatamente os mesmos ids; três mudanças de horário seguidas não geraram ids nem instantes duplicados. **Verificado na leitura:** listas substituídas por inteiro na store, índice por dia derivado; nenhum `new Date()` solto nem `getHours()` fora de `toSP` em regras.

## 7. Correções recomendadas, em ordem (não aplicadas)

1. **A-02** — relógio atual nos planos (pequena, sem decisão de negócio).
2. **A-01** — cancelada não reocupada (**decisão**: vale também quando o horário muda?).
3. **A-03** — preço gravado na aula (**decisão**: a partir de quando o novo valor vale para aulas já geradas?).
4. **M-01** — reposição no instante do horário (**decisão**: conflito ou aviso?).
5. **M-03** — fechar painéis ao mudar de rota.
6. **B-01, B-02, B-03** — ajustes pequenos de interface.
7. **M-02** — extensão parcial e conflitos além de 90 dias (antes da Etapa 6).
8. **M-04** — documentação.
9. **M-05** — testes junto de cada item.

## 8. Pendências para o QA humano

- Rodar `npm ci`, `lint`, `typecheck`, `test` (também com `TZ=Asia/Tokyo` e `TZ=America/Los_Angeles`) e `build` neste HEAD, em ambiente com acesso aos pacotes.
- Visual em 375, 768, 1024 e 1440 px; teclado e foco; leitor de tela; celular real (inclusive gesto de voltar, campos de data/hora e aviso ao fechar no iPhone).
- Conferir M-01, M-03, B-01 e B-02 pela interface.
- Usabilidade: a prévia de cadastro e de pausa é entendida? Os dois valores "previstos" confundem?
