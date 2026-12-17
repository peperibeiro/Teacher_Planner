# Especificação do produto

Marcações: **[R]** requisito informado; **[P]** proposta desta especificação, a confirmar; **[?]** dúvida em aberto (lista no fim).
Em caso de conflito, vale o pedido da Etapa 0; a visão geral anterior do projeto o complementa.

## 1. Visão
Aplicação web responsiva para **uma professora** de inglês particular EAD gerir agenda, alunos, tarefas, planos de aula, relatórios, faltas e financeiro. [R]
Fuso padrão: `America/Sao_Paulo`. Moeda: BRL. Idioma: pt-BR.

**Fora da primeira versão:** várias professoras ou acesso de alunos, OAuth do Google, envio automático a plataformas externas, cobrança ou pagamento online.

## 2. Telas
Navegação: Início, Calendário, Alunos, Tarefas, Financeiro, Configurações. Sidebar no desktop; no celular, barra inferior com Início, Calendário, Alunos, Tarefas e "Mais" (Financeiro, Configurações). [P]

| Tela | Conteúdo |
|---|---|
| Entrar | E-mail e senha (Etapa 6) [P] |
| Início | Saudação e data; resumo (aulas de hoje, tarefas urgentes, previsão do mês); calendário mensal grande; planner semanal; painel de tarefas e notificações |
| Calendário | Mês, semana e dia; filtro por aluno |
| Detalhe da aula | Dados, natureza, estado, Meet, Drive, plano DOCX, relatório, sugestões da aula anterior, ações |
| Alunos | Lista, busca, ativos e inativos |
| Cadastro/edição | Campos da seção 3.1 |
| Perfil do aluno | Visão geral, Calendário, Análise, Relatórios, Faltas, Financeiro |
| Tarefas | Atrasadas, pendentes, concluídas |
| Financeiro | Mês geral e por aluno, comparação, projeção, recebimentos |
| Configurações | Nome da professora, Meet, fuso, limite de faltas, modelos DOCX |

### Planner
- 48 blocos de 30 min, de 00:00 a 23:30, sete dias. [R]
- Desktop: cabeçalho fixo, rolagem vertical, posição inicial às 07:00. [P]
- Celular: seletor de dia e agenda vertical; nunca sete colunas. [R]
- Semana começa na segunda. [P]
- Clicar num dia do calendário mensal muda a semana do planner.

## 3. Requisitos funcionais

### 3.1 Aluno
Nome, nível (texto livre), idade (opcional), objetivo, observações, cor, link do Drive, valor por aula, dias da semana, horário e duração. Duração mínima de 30 min, em múltiplos de 30. [R] Data inicial e final/pausa e políticas de cobrança (seção 3.6). [P]
- Cada dia pode ter horário e duração próprios.
- A tela mostra o resumo, por exemplo "4 encontros por semana, 120 min".
- Pacotes de créditos ou minutos não entram na v1; recorrência não é pacote. [P]
- Aluno com histórico é inativado, não apagado.

### 3.2 Recorrência
- Gera ocorrências para os próximos 90 dias; a previsão financeira de meses além disso é calculada a partir das regras, sem criar aulas. [P]
- Não fixa 16 aulas: a quantidade vem do calendário real. [R]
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
| Preparar plano | início − 3 dias | a professora marcar |
| Avaliar aula | fim + 30 min | o relatório estiver salvo [P] |
| Resolver cancelamento | no momento do cancelamento [P] | houver reposição ou "perdida" |
| Alerta de faltas | ao atingir o limite | marcar "comunicado" |

- Conclusão é sempre um ato manual. [R]
- Sem duplicação, mesmo ao regenerar a agenda.
- Aula criada a menos de 3 dias: a tarefa nasce atrasada.
- Cancelar a aula cancela as tarefas de plano e avaliação. Falta também cancela a avaliação. [P]

### 3.6 Financeiro
Três números sempre separados e rotulados:
- **Previsto:** ocorrências normais do mês × valor por aula, excluindo as já definidas como não cobráveis. [P]
- **Faturável/realizado:** aulas concluídas, mais faltas, cancelamentos e perdidas definidos como cobráveis.
- **Recebido:** somente pagamentos registrados manualmente (data, valor, aluno, mês de referência). [P]

Regras:
- Valor copiado para a aula na criação; mudar o preço só afeta aulas futuras, a partir da vigência escolhida. [P]
- Reposição **nunca** gera cobrança; a cobrança pertence à original, no mês dela. [P]
- Política por aluno para falta do aluno, cancelamento pelo aluno, falta ou cancelamento da professora e aula perdida: `cobrar`, `não cobrar` ou `decidir caso a caso`. Padrão: **caso a caso**, que fica "a definir" e fora do faturável.
- Telas: geral, por aluno, comparação mês a mês e projeção.

### 3.7 Faltas
- Conta faltas do aluno; cancelamentos aparecem à parte.
- Limite configurável; sem limite, sem alerta.
- Janela da contagem configurável: total, por mês ou desde a última comunicação. [?]
- "Marcar como comunicado" registra data, quantidade e observação. Nada é enviado.

### 3.8 Relatório
- Participação, compreensão, leitura, escrita, pronúncia, engajamento: Bom, Mediano, Insuficiente ou **não avaliado** [P].
- Conteúdo completo ou incompleto; evolução sim ou não, com texto; observações; sugestões.
- A próxima aula daquele aluno mostra as sugestões do relatório anterior mais recente, mesmo após remarcações.

### 3.9 Análise
Usa só relatórios salvos. Bom/Mediano/Insuficiente = 3/2/1, com os rótulos visíveis. "Não avaliado" não vira zero. Cada gráfico informa a quantidade de aulas avaliadas e tem tabela equivalente. Inclui evolução por critério, conteúdo concluído, aulas com evolução e linha do tempo.

### 3.10 Links
Drive por aluno e Meet padrão nas configurações, em nova aba. Só URLs `https`. Sem link, o botão dá lugar a "Cadastrar link".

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
1. **Duração de 45 min:** o modelo DOCX mostra "10:00 - 10h45 (4x45min)", mas a regra exige múltiplos de 30. Existem aulas de 45 min? (antes da Etapa 3)
2. **Modelos de plano:** as seções fixas do AALI tratam de Simple Past. Haverá um modelo por conteúdo/nível, enviado por você? Só preencher o cabeçalho deixaria objetivos de Simple Past em qualquer aula. (antes da Etapa 7)

**Têm padrão proposto e não bloqueiam**
3. Políticas de cobrança por aluno (padrão: caso a caso).
4. Janela do limite de faltas.
5. Uma falta (do aluno ou da professora) pode ter reposição?
6. Manter o rótulo "PROFESSOR:" e o aviso "Criar uma cópia" no DOCX? (padrão: manter)
