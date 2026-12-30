# Especificação do produto

Marcações: **[R]** requisito informado; **[P]** proposta desta especificação, a confirmar; **[?]** dúvida em aberto (lista no fim).
Em caso de conflito, vale o [Documento-Mestre](Teacher_Planner_Documento_Mestre.md) e a decisão mais recente em `DECISIONS.md`. O que está implementado e o que é planejado: `VISAO_E_ROADMAP.md`. Requisitos de telas e funções ainda não implementadas são **PLANEJADOS**.

## 1. Visão
Aplicação web responsiva para **uma professora** de inglês particular EAD gerir agenda, alunos, tarefas, planos de aula, relatórios, faltas e financeiro. [R]
Fuso padrão: `America/Sao_Paulo`. Moeda: BRL. Idioma: pt-BR.

Prioridade: **Aluno → Agenda → Planejamento → Aula → Avaliação → Análise da evolução → Continuidade do ensino.**

**Fora do escopo atual (FUTURO):** planners de outras disciplinas, plataforma multiusuário com assinaturas, agente de IA opcional, temas avançados; várias professoras ou acesso de alunos, OAuth do Google, envio automático a plataformas externas, cobrança ou pagamento online.

## 2. Telas
Navegação: Início, Calendário, Alunos, Tarefas, Financeiro, Configurações (o menu **Aulas** é planejado para a 5C; Financeiro e Configurações ainda são telas provisórias). Sidebar no desktop; no celular, barra inferior com Início, Calendário, Alunos, Tarefas e "Mais" (Financeiro, Configurações). [P]

| Tela | Conteúdo |
|---|---|
| Entrar | E-mail e senha (Etapa 6) [P] |
| Início | Saudação e data; resumo (aulas de hoje, tarefas urgentes, previsão do mês); **calendário mensal em destaque**; **planner semanal com a seção "Aulas de hoje" integrada**; painel de tarefas e notificações (Etapa 2) |
| Calendário | Mês, semana e dia; filtro por aluno |
| Detalhe da aula | Dados, natureza, estado, Meet e Drive **do aluno**, plano DOCX, relatório, sugestões da aula anterior, ações |
| Alunos | Lista, busca, ativos e inativos |
| Cadastro/edição | Campos da seção 3.1 |
| Perfil do aluno | Visão geral, Calendário, Análise, Relatórios, Faltas, Financeiro |
| Tarefas | Atrasadas, pendentes, concluídas |
| Financeiro | Mês geral e por aluno, comparação, projeção, recebimentos |
| Configurações | Nome da professora, fuso, limite de faltas, modelos DOCX. **Sem links de aula: Meet e Drive são individuais por aluno** |

### Planner
- 48 blocos de 30 min, de 00:00 a 23:30, sete dias. [R]
- Desktop: cabeçalho fixo, rolagem vertical, posição inicial às 07:00. [P]
- Celular: seletor de dia e agenda vertical; nunca sete colunas. [R]
- Semana começa na segunda. [P]
- Clicar num dia do calendário mensal muda a semana do planner e a data selecionada; ao abrir o Início, a data selecionada é hoje.
- Blocos respeitam a duração de cada aula (30 min = 1 intervalo, 60 min = 2; outras durações ocupam a quantidade proporcional). A altura é proporcional aos minutos; o horário final é sempre calculado a partir da duração cadastrada. **Não existe duração fixa** (os 45 min do DOCX são só um exemplo).
- **Aulas de hoje:** seção dentro do cartão do planner que lista as aulas da data selecionada (horário, aluno, duração, normal ou reposição, situação e acesso aos detalhes). Troca de título para o dia ("Aulas de sáb., 21 nov.") quando a data não é hoje.
- Cada bloco e cada aula usam a cor do aluno; aulas canceladas ficam tracejadas e riscadas.

## 3. Requisitos funcionais

### 3.1 Aluno
Nome, nível (texto livre), idade (opcional), objetivo, observações, cor, **link individual do Google Meet**, **link individual da pasta do Google Drive**, valor por aula, dias da semana, horário e duração. Os dois links são opcionais, editáveis depois e só aceitam URL `https`. Duração de 15, 30, 45, 60, 75, 90, 105 ou 120 min (4E). Registros anteriores com outras durações são preservados e podem ser mantidos ao editar outros campos; o início aceita qualquer minuto. Data inicial e final/pausa e políticas de cobrança (seção 3.6). [P]
- Cada dia pode ter horário e duração próprios.
- A tela (cartão e perfil) mostra o resumo calculado da recorrência, por exemplo "4 encontros por semana, 120 min" (número de encontros e total de minutos da semana).
- **Valor por aula:** cada aula guarda o próprio valor. Ao editar o valor, há uma data de vigência (padrão: hoje; pode ser futura). O preço é **por hora** (padrão para novos preços; valor da aula = preço × minutos / 60, arredondado em centavos) ou **fixo por aula**; a vigência guarda modelo e valor, e preço sem modelo registrado é fixo (5F.3). Só mudam as aulas normais futuras, agendadas e sem relatório ou reposição, a partir da data. Aulas novas usam o valor vigente na data delas. Reposição nunca gera cobrança.
- Pacotes de créditos ou minutos não entram na v1; recorrência não é pacote. [P]
- Aluno com histórico é inativado, não apagado.

### 3.2 Recorrência
- Gera ocorrências para os próximos 90 dias; a previsão financeira de meses além disso é calculada a partir das regras, sem criar aulas. [P]
- Não fixa 16 aulas: a quantidade vem do calendário real. [R]
- Uma aula **cancelada** protege o aluno naquela data e horário de início: a recorrência não a recria, mesmo que mude a regra ou a duração. Não bloqueia outros alunos. Vale para aulas recorrentes e reposições; avulsa cancelada ou removida não reserva o horário.
- Se uma reposição do aluno já começa no instante de uma aula regular, a regular não é criada e a prévia avisa. Sobreposição parcial é conflito e impede salvar.
- A janela cria o que não conflita e informa cada ocorrência recusada. Conflitos entre programações depois dos 90 dias também são verificados ao salvar e reativar. Uma edição que não mexe na programação não fica impedida por conflito que já existia.
- Uma aula que passa da meia-noite aparece como continuação no dia seguinte, sem virar outra aula.
- Ao editar, escolher a data de vigência. Aulas passadas, concluídas, canceladas, com falta, relatório ou documento não são sobrescritas.
- Conflito de horário bloqueia o salvamento e mostra a aula conflitante. [P]

### 3.3 Estados da aula
Natureza: **normal** ou **reposição**.

| Conceito | Significado |
|---|---|
| Agendada | Ainda sem desfecho |
| Concluída | Aula aconteceu |
| Cancelada | Desmarcada, com motivo obrigatório e autor (aluno ou professora) |
| Falta do aluno | Aula mantida, aluno não compareceu |
| Falta da professora | Aula mantida, professora não compareceu |
| Aula perdida | Não é um estado: é a **resolução** de uma cancelada que não será reposta |

O horário passar não conclui a aula; a professora confirma. [P] Correção de estado é permitida com confirmação e recalcula tarefas e financeiro. [P]

Tarefa 4A.1: concluir e registrar falta (aluno ou professora) só após o término da aula, em `America/Sao_Paulo`. Corrigir um resultado entre esses três exige confirmação. Aulas canceladas não podem ser alteradas, e não há volta para "agendada". O registro não altera preço nem programação e não gera reposição. Falta não deixa avaliação pendente e concluir cria ou reabre a avaliação; "Verificar faltas" só fica pendente com falta do aluno. O efeito financeiro é da 5F.

Tarefa 4A.2 (cancelamento, decisões da responsável): pode ser cancelada uma aula agendada (inclusive passada), concluída ou com falta; nos três últimos casos é uma correção, com confirmação explícita. Motivo e responsável (aluno ou professora) são obrigatórios. Ficam registrados motivo, responsável, momento e situação anterior; relatórios e valor da aula são preservados. Aula já cancelada não é cancelada de novo. Cria uma tarefa "Resolver cancelamento" por aula original (cancelar uma reposição não cria outra, nem reabre a existente), que não pode ser concluída manualmente. Tarefas pendentes de plano e avaliação da aula passam a canceladas; concluídas ficam. Reposição e aula perdida: 4B. A aula cancelada nasce com resolução `pending`. Se a situação anterior era falta do aluno, o alerta de falta pendente dessa aula é cancelado; alertas concluídos são preservados. Antes de confirmar, a tela explica essas consequências.

Bloco 4B (resolução do cancelamento): a tarefa "Resolver cancelamento" oferece **Remarcar aula** ou **Marcar como perdida** (com confirmação). A reposição é uma aula nova (`makeup`, valor 0, mesmo aluno, ligada à original), com data, horário e duração escolhidos; precisa começar depois de agora e não pode sobrepor nenhuma aula não cancelada, de qualquer aluno, nem a programação semanal ainda não gerada (também além dos 90 dias). A original passa a `makeup_scheduled` ou `lost` e a tarefa é concluída; continua `cancelled`. No máximo uma reposição não cancelada por original (concluída ou com falta também conta). Cancelar a reposição a preserva no histórico, devolve a original a `pending` e reabre a mesma tarefa (mesmo id, prazo no momento do novo cancelamento, notificação não lida). "Perdida" não é desfeita nesta versão. Sem efeito na programação semanal; sem tarefas de plano para a reposição (aulas novas ainda não geram tarefas).

Tarefa 4A.3 (alteração individual): data, horário inicial (qualquer minuto) e duração (15, 30, 45, 60, 75, 90, 105 ou 120 min; a duração histórica da própria aula pode ser mantida) de **uma** aula podem ser alterados nos detalhes dela, sem mudar a programação semanal. Aula agendada é alterada (mesmo passada); concluída ou com falta é corrigida, com confirmação, mantendo a situação e sem terminar depois de agora; cancelada não muda. Antes de confirmar, a tela mostra aluno, valores originais e novos. Conflito impede o salvamento e identifica a outra aula. ID, aluno, natureza, valor, relatório e vínculo de reposição são preservados; a origem fica registrada.

Bloco 4C (aula avulsa): cadastrada na tela Calendário ou no perfil do aluno (aluno, data, horário, duração de 15, 30, 45, 60, 75, 90, 105 ou 120 min). Exige aluno ativo, fora de pausa e início depois de agora; não pode sobrepor aula não cancelada de qualquer aluno nem a programação semanal ainda não gerada (também além dos 90 dias); aulas consecutivas são permitidas. É uma aula `normal`, sem regra, origem ou vínculo, com o valor vigente na data congelado (mudança posterior do valor do aluno não a altera). Não muda a programação nem cria tarefas no cadastro; aceita as mesmas ações das demais aulas. O formulário mostra o valor vigente na data escolhida. Uma mudança na programação semanal que sobreponha uma avulsa ativa do aluno (inclusive no mesmo início) é recusada na prévia e na confirmação, com data e horário da avulsa; nada é alterado. Avulsa cancelada ou removida não bloqueia: a programação pode criar a aula regular no mesmo horário, e o registro da avulsa fica. O mesmo bloqueio vale para aula alterada individualmente e ativa, de qualquer aluno: criar ou alterar uma programação que a sobreponha é recusado com data e horário. Sem sobreposição é permitido, inclusive na mesma semana.

Bloco 4C (duplo clique no calendário mensal): com uma aula visível no dia, abre os detalhes; com nenhuma ou várias, leva à lista do dia. O clique simples só seleciona. No celular um toque basta para selecionar o dia; a lista e os detalhes não dependem de duplo toque.

Bloco 4D (arquivamento): o perfil oferece **Arquivar**, com confirmação. Ficam registradas a data e a situação anterior (ativo ou pausado). O arquivado sai da lista padrão e do seletor de aula avulsa, é consultado em Situação: Arquivados (com busca) e mantém perfil, histórico, valores, links, aulas, tarefas e notificações. Não recebe aula avulsa, reposição, recorrência, pausa, reativação nem edição. Aulas regulares futuras não alteradas e sem relatório só são retiradas pela opção (desmarcada por padrão), usando a remoção de agenda; sem ela, bloqueiam. Reposição, avulsa, aula alterada e com relatório sempre bloqueiam. **Restaurar** pede confirmação, devolve a situação anterior, mantém pausas e não gera aulas retroativas. Ativo escolhe a data de retorno (padrão hoje): as aulas retiradas pelo arquivamento voltam dessa data em diante, e a recorrência completa o que faltar; as anteriores e as removidas manualmente continuam fora. Aula cujo horário de início já passou não volta, mesmo no dia do retorno. Conflito em qualquer aula a recuperar bloqueia a restauração inteira, sem alteração parcial, e mostra data e horário; é possível escolher uma data posterior ao conflito. Pausado volta pausado, sem recuperar nem gerar aulas.

Bloco 4A.4 (remover da agenda): só aula agendada sem relatório. É remoção lógica: não é cancelamento nem falta, não bloqueia horário e a recorrência não a recria. Há "Desfazer" temporário, recusado se surgir conflito. Reposição de aula cancelada não é removida: cancela-se.

Pausas: nenhuma aula ocorre durante a pausa, inclusive reposição. A pausa é recusada enquanto houver aula agendada no período; só por opção explícita as regulares intocadas são retiradas. A reativação não gera aulas retroativas. Aula agendada não é movida para o passado.

### 3.4 Cancelamento e reposição
1. Cancelar, informando motivo. A original fica no histórico.
2. Surge a tarefa "Remarcar ou marcar como perdida".
3. Remarcar cria uma reposição apontando para a original; ou marcar como perdida.
4. Se a reposição for cancelada, a original volta a "pendente". Nova reposição aponta para a mesma original. [P]
5. No máximo uma reposição ativa por original.

Falta não gera reposição automaticamente; não há regra informada. Se a professora poderá criar reposição a partir de uma falta está em aberto; a v1 não oferece a ação até decidir. [?]

### 3.5 Tarefas
| Tipo | Prazo | Pode concluir quando |
|---|---|---|
| Preparar plano | horário da aula; aparece N dias corridos antes (padrão 3, configurável, inclusive 0) | o link for anexado ao planejamento (5C; retirar o link reabre) ou a professora marcar |
| Avaliar aula | fim + 30 min | a avaliação da aula for salva (5A; não há conclusão manual) |
| Resolver cancelamento | no momento do cancelamento [P] | houver reposição ou "perdida" |
| Alerta de faltas | ao atingir o limite | marcar "comunicado" |

- Conclusão é sempre um ato manual. [R]
- Sem duplicação, mesmo ao regenerar a agenda.
- Aula criada dentro da antecedência: a preparação já aparece, com prazo no horário da aula. Uma por ocorrência (5D).
- Tarefas manuais (5D): título e data obrigatórios; descrição, prazo, categoria, aluno e aula opcionais. Atrasada é calculada (fim do dia do prazo, ou da data); próxima = até 7 dias. Sem recorrência.
- Cancelar a aula cancela as tarefas de plano e avaliação. Falta também cancela a avaliação. [P]
- Aula futura removida por edição de horário ou pausa: a tarefa pendente dela fica oculta (não é apagada) e volta se a aula voltar. Comportamento provisório da Etapa 3. [P]

### 3.6 Financeiro (5F)
- **Previsão** (aulas futuras agendadas, até 90 dias), **cobrança** (valor lançado) e **recebimento** (pagamento registrado) são separados. Previsão não é dinheiro recebido nem repete cobrança já lançada.
- Uma cobrança por ocorrência; a chave é a aula de origem (vale para a reposição). Valor em centavos, congelado da aula; mudança de preço não altera cobranças.
- Situações: pendente, parcialmente paga, paga, cancelada. "Vencida" é calculada. Cancelar exige estornar antes; nada é excluído.
- Pagamento (PIX, dinheiro, transferência, cartão, outra) alocado em uma ou várias cobranças, sem passar do saldo e sem gerar crédito. Estorno preserva o registro.
- Políticas (cobrar, não cobrar, revisar): concluída cobra; ausência da professora não cobra; falta, cancelamentos, reposição e aula perdida vão para revisão até serem configurados. Cancelamento pela professora segue a ausência da professora. Antecedência padrão 24 h; vencimento automático 7 dias após a aula. A preferência de falta do aluno prevalece.
- Mudar a política vale para ocorrências ainda não decididas.
- **Aula perdida** tem política própria (5F.1): substitui a revisão pendente do cancelamento, mas respeita cancelamento já decidido e cobrança existente. Cancelada pela professora nunca cobra sozinha.
- **Aula alterada depois do lançamento** (status, data/horário, duração, valor, remoção, responsável, data ou motivo do cancelamento, tipo, desfecho, vínculo de reposição): a cobrança fica como está e aparece em "Cobranças a conferir". Manter ou cancelar é decisão explícita, registrada com data. Depois de decidir, a comparação é com o estado analisado (o do lançamento nunca muda): qualquer nova mudança avisa de novo, inclusive voltar ao estado anterior (5F.2). Cobrança com pagamento não é cancelada sem estorno. Concluir uma aula cobrada antecipadamente não gera aviso.
- Home, perfil e Financeiro usam o mesmo cálculo (`financeOverview`). Na Home, "previsto no mês" conta só aulas futuras conforme a política.
- **Controle de cobranças (5F.3):** "Cobranças habilitadas" (geral) e "Participa do controle financeiro" (aluno), ambos ligados por padrão. Desligado: sem cobrança automática, previsão ou revisão nova; histórico acessível e lançamento manual permitido. Reativar não cobra o que ocorreu no período desligado.
- **Reposição mais longa (5F.3):** se a aula original já foi cobrada e a reposição dura mais, a diferença vai para revisão e nunca é cobrada sozinha.
- **Várias origens (5F.4):** uma reposição atende uma ou várias aulas canceladas do mesmo aluno; cada uma entra em uma só reposição e não sobra saldo. Só contam as origens com cobrança não cancelada.
- **Complemento (5F.4):** o excedente é lançado só com confirmação, apenas pelos minutos ainda sem cobertura, com valor editável (sugerido pelo preço por hora da data; manual no preço fixo). Complemento não cobre aula original (ver 5F.6).
- **Cobrança cancelada (5F.5):** nunca vale como crédito. Reposição sem crédito válido segue a política, pela duração real (preço por hora da data ou valor fixo). Aula comum com cobrança cancelada só é cobrada de novo por decisão. Complemento cancelado pode ser substituído; só um fica ativo.
- **Cobertura (5F.6):** cobrança, revisão, previsão e formulário usam o mesmo cálculo. Cobrança pendente, parcial ou paga é crédito; cancelada não. A cobrança integral de reposição vale para todas as origens, inclusive quando a reposição vira origem de outra. Complemento paga só os minutos registrados da própria reposição: se uma origem perde o crédito, o que ficar sem cobertura volta à revisão. Origem cuja hora já está paga por complemento continua visível, mas não pode ser cobrada sem cancelar o complemento. Origem usada em outra reposição ativa só gera revisão. Reposição menor que as aulas originais exige confirmação e não cria crédito.
- **Previsão de reposição (5F.5):** excedente e casos manuais aparecem como estimativa sujeita a revisão, fora do valor previsto.
- **Preço (5F.4):** aula recorrente futura segue a vigência da data; avulsa e reagendada mantêm o combinado; o preço de uma aula pode ser alterado no reagendamento, com registro.
- Fora do escopo: despesas, fiscal, bancos, assinaturas.

### 3.7 Faltas
- Conta faltas do aluno; cancelamentos aparecem à parte.
- Limite configurável; sem limite, sem alerta.
- Janela da contagem configurável: total, por mês ou desde a última comunicação. [?]
- "Marcar como comunicado" registra data, quantidade e observação. Nada é enviado.

### 3.8 Relatório
Implementado na 5A como **avaliação por aula** (`LessonEvaluation`).
- Só aula concluída. Falta, cancelamento e aula não ministrada não são avaliados. Uma avaliação por ocorrência.
- Obrigatórios: participação, compreensão, leitura, escrita, pronúncia e engajamento (Bom, Mediano, Insuficiente); conteúdo completo ou incompleto; evolução sim ou não. "Não avaliado" é a aula sem avaliação, não uma opção do formulário.
- Opcionais: descrição da evolução, observações, sugestões para a próxima aula.
- A próxima aula válida do aluno mostra as sugestões da aula imediatamente anterior (concluída, ou agendada ainda não terminada; canceladas, faltas, removidas e agendadas vencidas são puladas). Se a anterior não tiver avaliação com sugestões, nada aparece. Calculado na hora, sem copiar.
- Aula avaliada e depois corrigida para falta ou cancelada: a avaliação é preservada para consulta, sem edição e sem sugestões.
- O perfil lista as avaliações da mais recente para a mais antiga, com consulta e edição.

### 3.9 Análise (5B)
- Aba **Análise** no perfil (ao lado de Visão geral): frequência, níveis, desempenho, observações, sugestões, calendário do aluno e histórico de avaliações.
- Filtro de período (30 dias, 90 dias, 12 meses, todo o histórico ou datas escolhidas), pela data da aula. Vale para frequência, desempenho, textos e histórico.
- Frequência = ministradas ÷ (ministradas + faltas do aluno). Cancelamentos e ausências da professora ficam fora; reposição concluída é uma ministrada e a original cancelada não conta de novo. Sem denominador, não há percentual.
- Desempenho vem só de `LessonEvaluation` de aulas que seguem ministradas: distribuição por critério, linha do tempo com acesso à avaliação original, tabela por mês, conteúdo completo e aulas com evolução. Sem pontuação numérica ou composta. Aula sem avaliação não é nota. Menos de 5 avaliações: aviso de amostra pequena; nenhuma tendência é calculada.
- Níveis de Fala, Compreensão, Leitura e Escrita (Básico, Intermediário, Avançado): registro manual com data e observação; editar guarda os valores anteriores. Aluno arquivado: só consulta.

### 3.9.1 Menu Aulas e planejamento (5C)
- `LessonPlan`: um por ocorrência (objetivo/tópico, conteúdo, atividades, materiais, observações, link). Acesso pelo menu Aulas, perfil e detalhes da aula.
- Rascunho sem link é permitido. **Concluído = tem link https.** Aula cancelada sem planejamento não recebe um novo.
- Sugestões da avaliação anterior (3.8) aparecem com a data de origem; não são copiadas.
- Quadro, na ordem de prioridade: cancelada com reposição → Reagendada; cancelada → Cancelada; concluída → Concluída; falta do aluno ou ausência da professora → fora do quadro (não é cancelamento); agendada com data ou horário alterado → Reagendada; agendada com link → Planejamento concluído; demais → Planejamento pendente. Mudar só a duração não é reagendar.
- Ordem: futuras da mais próxima em diante; depois passadas, da mais recente para trás.
- **Ocorrências não ministradas** (5C.1): seção própria no menu Aulas, com filtro e contagem por tipo.
- **Histórico de planejamentos** (5C.1): plano de aula que saiu da agenda (pausa, programação/cadastro, arquivamento ou remoção manual), só consulta, com data original e motivo. Se a aula volta, o plano volta ao quadro.
- **Versões** (5C.1): cada salvamento com alteração guarda a versão anterior completa, com data e hora. Sem restauração.
- Indicadores: totais das colunas; progresso = aulas dos próximos 7 dias com plano concluído.

### 3.10 Links
Meet e Drive **são individuais por aluno** (não existe link global). No perfil do aluno e no detalhe da aula aparecem como ações rápidas — "Acessar aula (Google Meet)" e "Abrir materiais (Google Drive)" — usando o endereço daquele aluno, em nova aba. Só URLs `https`. Sem link, o botão dá lugar a "Cadastrar link". [Decisão de 2026-12-17]

### 3.11 Plano DOCX
Cada aula tem sua cópia, anexada e disponível para download. Preenche aluno, nível, professora, data, horário e conteúdos. Objetivos, metodologia, recursos e assignments não são alterados. Detalhes em `TECHNICAL_ARCHITECTURE.md`.

## 4. Fluxos principais
1. **Novo aluno:** cadastrar, definir recorrência, conferir prévia das datas, salvar.
2. **Preparar:** abrir tarefa, escolher modelo, conferir conteúdos, gerar, baixar, concluir.
3. **Depois da aula:** confirmar o desfecho, preencher relatório, concluir avaliação.
4. **Cancelamento:** motivo, tarefa, reposição ou perdida.
5. **Faltas:** alerta, comunicação feita fora do app, marcar como comunicado.
6. **Fechar o mês:** resolver "a definir", conferir faturável, registrar recebimentos.

## 5. Dúvidas em aberto
**Bloqueiam alguma etapa**
1. ~~Granularidade das durações~~ resolvida: múltiplos de 30 min.
2. **Modelos de plano:** as seções fixas do AALI tratam de Simple Past. Haverá um modelo por conteúdo/nível, enviado por você? Só preencher o cabeçalho deixaria objetivos de Simple Past em qualquer aula. (antes da Etapa 7)

**Têm padrão proposto e não bloqueiam**
3. Políticas de cobrança por aluno (padrão: caso a caso).
4. Janela do limite de faltas.
5. Uma falta (do aluno ou da professora) pode ter reposição?
6. Manter o rótulo "PROFESSOR:" e o aviso "Criar uma cópia" no DOCX? (padrão: manter)

## 6. Etapa 2: tarefas, notificações e Calendário (mock)
- **Urgência não é estado.** Estados: pendente, concluída, cancelada. Uma tarefa pendente é *urgente* quando o prazo venceu ou vence em até 24 h [P]. A interface usa quatro etiquetas: Pendente, Urgente, Concluída e Cancelada.
- **Simulação:** na Etapa 2 qualquer tarefa pode ser concluída para testar a interface. As regras reais continuam as da seção 3.5: *Preparar plano* conclui quando o planejamento foi feito; *Avaliar aula* só depois de salvar o relatório; *Resolver cancelamento* só depois de registrar reposição ou marcar a aula como perdida; *Verificar faltas* depende do registro e da comunicação exigida.
- **Painel de tarefas (Início):** até cinco pendentes, urgentes primeiro, com concluir, detalhes e link para a página Tarefas (pendentes, concluídas, canceladas).
- **Notificações:** painel do sino com Novas e Visualizadas, categoria, aluno, data e hora, resumo, "Ver tarefa" e marcar como visualizada (uma ou todas). Cada notificação nasce de uma tarefa. Sem push, e-mail ou WhatsApp.
- **Indicadores da Home:** aulas de hoje, tarefas pendentes e previsto do mês são calculados dos dados; o previsto é simulado (aulas normais do mês × valor por aula; reposição não conta).
- **Calendário:** visões mensal, semanal e diária, filtro por aluno (compartilhado com a Home) e o mesmo drawer de detalhes da aula.
- Fora da Etapa 2: cadastro, recorrência, criação, cancelamento, falta e reposição funcionais, relatórios, financeiro funcional, banco, autenticação, DOCX e automações.

## 7. Requisitos planejados (sem código)
Requisitos completos no [Documento-Mestre](Teacher_Planner_Documento_Mestre.md), seção 4; resumo em `VISAO_E_ROADMAP.md`: 5A (avaliações, seção 3.8), 5B (análise, 3.9), 5C (menu Aulas e quadro), 5D (tarefas personalizadas), 5E (temporizador), 5F (financeiro, 3.6), 6 (persistência e login), 7 (DOCX, 3.11), 8 (PWA e notificações avançadas) e 9 (QA e lançamento).

## 8. Aparência (4E)
- As ações dos detalhes da aula são linhas compactas: ícone, texto e seta; cancelar e remover são diferenciadas como destrutivas.
- Há um botão de modo claro/escuro na barra superior. A escolha é mantida neste navegador; sem escolha, o tema é o claro.
