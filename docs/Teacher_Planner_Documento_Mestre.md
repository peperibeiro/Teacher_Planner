---
title: "Teacher Planner — Documento-Mestre do Produto"
subtitle: "Visão, requisitos, estado atual, decisões e roadmap refinado"
author: "Documento de referência do projeto"
date: "28 de dezembro de 2026"
lang: pt-BR
---

**Versão:** 1.0  
**Data de referência:** 28/12/2026  
**Objetivo central:** concluir um sistema confiável de gestão e planejamento pedagógico para uma única professora de inglês.

> Este documento reúne a visão original do projeto, os requisitos adicionados ao longo do desenvolvimento, o que já foi implementado, as decisões de produto e a sequência recomendada de implementação. Ele deve ser tratado como referência principal para evitar que requisitos importantes se percam entre etapas, prompts e mudanças de contexto.

---

# 1. Visão do produto

O Teacher Planner será um sistema de gestão para uma professora particular de inglês. O objetivo é centralizar, em uma única aplicação, o ciclo completo do trabalho docente:

1. Cadastrar e acompanhar alunos.
2. Organizar aulas recorrentes e avulsas.
3. Controlar horários, pausas, faltas, cancelamentos e reposições.
4. Preparar cada aula individualmente.
5. Registrar o que aconteceu em cada aula e avaliar o desempenho do aluno.
6. Acompanhar a evolução individual por histórico, estatísticas e gráficos.
7. Gerenciar tarefas, compromissos, lembretes e notificações.
8. Controlar o tempo real das aulas com um temporizador.
9. Organizar informações financeiras e documentos pedagógicos.

O primeiro objetivo não é construir uma plataforma comercial genérica. É entregar um produto completo, seguro e agradável para **uma única professora piloto**, atendendo à rotina real dela.

A arquitetura deve evitar acoplamentos desnecessários e permitir expansões futuras, mas sem criar agora um sistema complexo de plugins, templates dinâmicos ou múltiplas contas. A prioridade é concluir o produto individual com qualidade.

## 1.1 Objetivo central e objetivos posteriores

**Objetivo atual — produto individual:** Teacher Planner completo para uma professora de inglês, com dados persistentes, segurança, planejamento, avaliações, análise pedagógica, tarefas, timer, financeiro e documentos.

**Objetivo posterior 1 — generalização:** permitir que a professora piloto crie planners especializados para outras atividades, por exemplo aulas de teclado. Isso exigirá separar configurações específicas da disciplina de componentes reutilizáveis.

**Objetivo posterior 2 — produto multiusuário:** permitir que outras pessoas criem contas e tenham planners próprios, possivelmente com planos mensais, pagamentos e administração da plataforma.

Essas duas expansões são futuras. Não devem atrasar nem ampliar artificialmente o desenvolvimento do produto individual.

## 1.2 Texto curto de referência permanente

> Desenvolver um sistema completo de gestão para uma professora particular de inglês, centralizando alunos, agenda, aulas recorrentes e avulsas, tarefas, notificações, planejamento de cada aula, avaliações pedagógicas, relatórios, métricas de aprendizagem, controle financeiro e documentos. Cada aula deve ter planejamento e avaliação próprios. O sistema deve organizar os planejamentos em um quadro visual, acompanhar o desenvolvimento individual por gráficos e estatísticas, oferecer temporizador com alertas e permitir tarefas personalizadas. A interface deve ser intuitiva, responsiva e personalizável, incluindo modo escuro. Inicialmente, o produto será destinado a uma única professora, com autenticação e proteção dos dados. Depois de concluído, poderá ser generalizado para outras disciplinas, como teclado. Somente em uma fase posterior será considerada uma plataforma multiusuário comercial, com contas, planos e pagamentos. Integração opcional com IA e temas avançados também ficam para o futuro.

---

# 2. Princípios que orientam as decisões

## 2.1 Prioridade ao uso real de uma professora

Toda funcionalidade deve resolver uma necessidade da rotina da professora piloto. Não antecipar recursos de SaaS, cobrança por assinatura, gerenciamento de várias escolas ou criação livre de modelos antes de o fluxo central estar completo.

## 2.2 Evoluir sem reconstruir

Não refazer a estrutura do aplicativo sem necessidade. Preferir ajustes incrementais, componentes reutilizáveis e módulos de domínio claros. A arquitetura deve ser extensível, mas a implementação atual deve permanecer simples.

## 2.3 Separar três conceitos pedagógicos

Esses conceitos não devem ser misturados:

- **Planejamento:** o que será preparado e ensinado em uma aula futura.
- **Avaliação/relatório:** o que aconteceu e como o aluno se saiu em uma aula ministrada.
- **Análise:** o que os registros acumulados permitem concluir sobre a evolução do aluno ao longo do tempo.

Um planejamento não substitui uma avaliação. Uma avaliação individual não é a mesma coisa que uma métrica agregada.

## 2.4 Preservar histórico

Aulas, preços, avaliações, planejamentos, cancelamentos, faltas, reposições e tarefas precisam manter seus vínculos históricos. Alterar o cadastro atual de um aluno não deve modificar silenciosamente registros antigos.

## 2.5 Não inferir desempenho a partir da ausência de dados

Aula sem avaliação não é aula com desempenho insuficiente. Campo não preenchido não equivale a “Não”, “Insuficiente” ou “Incompleto”. Métricas devem considerar apenas registros válidos e informar a quantidade de avaliações utilizadas.

## 2.6 Segurança antes de usar dados reais

O fato de o código estar em um repositório público ou de o endereço do aplicativo ser acessível não pode expor informações de alunos. A versão com dados reais precisa de autenticação e autorização no servidor/banco. Uma senha escondida no frontend não é proteção suficiente.

---

# 3. Estado atual do projeto

## 3.1 Situação geral

Com base nas entregas, relatórios do Claude e confirmações feitas nesta conversa até 28/12/2026:

- **Etapas 0 a 3:** implementadas.
- **Blocos 4A e 4B:** implementados e corrigidos após auditoria.
- **Bloco 4C:** implementado, incluindo aulas avulsas, navegação por duplo clique e correções de conflitos.
- **Bloco 4D:** implementado, incluindo arquivamento, restauração e correção da retomada da agenda.
- **Validação automatizada do 4D:** a usuária confirmou que `npm ci`, lint, typecheck, testes e build passaram.
- **Validação manual do 4D:** foi iniciada no navegador com `npm run dev`; o checklist manual foi fornecido, mas ainda não há confirmação de que todos os cenários foram concluídos.

**Último estado documental:** branch `etapa-04-05-4d`; versão documental no commit seguinte a `251659f` (confirmar com `git rev-parse HEAD`). O código da correção 4D.1 está no commit `2779b57`.

A referência `main` estava preservada no último pacote validado. Não presumir que os hashes/refs permanecem iguais sem conferir o repositório atual.

## 3.2 Base técnica já construída

- Aplicação em Vue 3 e TypeScript, com Vite.
- Estrutura de stores e domínio já estabelecida.
- Pinia, Vue Router e testes com Vitest.
- Interface responsiva para desktop e mobile.
- Identidade visual pastel aprovada.
- Dados ainda em memória/mock; persistência no Supabase continua pendente.
- Horário de negócio baseado em `America/Sao_Paulo`.
- Integrações individuais de Meet e Drive por aluno.
- Regras de recorrência, conflitos, exceções, pausa, cancelamento, reposição e histórico.

## 3.3 O que já foi desenvolvido

### Etapas 0–3 — Fundação e gestão de alunos

**Planejamento e especificação:** documentação do produto, arquitetura, modelo de dados, design system, decisões e roadmap.

**Estrutura e interface:** aplicação Vue, navegação, identidade visual, layout responsivo, Home, Calendário e telas principais.

**Calendário e tarefas:** calendário mensal/semanal/diário, filtros, programação do dia, painel de tarefas e notificações internas.

**Alunos:** listagem, busca, filtros, cadastro, edição, perfil individual, dados básicos, nível, objetivo, observações e links individuais de Meet/Drive.

**Programação:** aulas recorrentes, inclusive por tempo indeterminado, histórico de preços, pausas, disponibilidade e validação de conflitos.

### 4A — Ciclo de vida das aulas

- Concluir aulas e corrigir resultado.
- Registrar ausência do aluno ou da professora.
- Cancelar aula com motivo e responsável.
- Criar tarefa para resolver cancelamento.
- Alterar data, horário e duração de uma ocorrência específica, sem alterar toda a recorrência.
- Remover aula da agenda sem apagar histórico.
- Oferecer opção temporária de desfazer a remoção.
- Preservar IDs e tarefas relacionadas conforme as regras de cada operação.

### 4B — Reposições e aulas perdidas

- Uma reposição só pode ser criada após o cancelamento da aula original e a tarefa de resolução.
- A tarefa oferece remarcar ou marcar como perdida.
- Reposição vinculada à aula original por `makeupForId`.
- Reposição tem `kind: makeup` e `priceCents: 0`.
- Impedir reposições ativas duplicadas.
- Ao cancelar a reposição, preservar histórico e reabrir a tarefa original conforme as regras existentes.
- Marcar como perdida encerra o fluxo sem criar reposição.

### 4C — Aulas avulsas e navegação do calendário

- Cadastro de aula avulsa no Calendário e no perfil individual.
- Aula avulsa não altera programação semanal e não gera ocorrências futuras.
- Preço calculado pela data e congelado no registro.
- Aulas avulsas aparecem nos calendários e aceitam as ações existentes.
- Integração com cancelamento, reposição e remoção/desfazer.
- Duplo clique em dia com uma aula abre detalhes; com nenhuma ou várias, navega para a lista diária.
- Clique simples continua selecionando o dia.
- Correção para que somente aulas avulsas ativas/agendadas bloqueiem horários; avulsas canceladas ou removidas não reservam horário.
- Conflitos com ocorrências recorrentes deslocadas individualmente são detectados na prévia e confirmação.
- Decisão D1 preservada: ocorrências na mesma semana podem coexistir quando não houver sobreposição real.

### 4D — Arquivamento e restauração

- Arquivar aluno com confirmação.
- Consultar alunos arquivados e abrir seus perfis/históricos.
- Impedir novos agendamentos e geração de recorrências enquanto arquivado.
- Opção desmarcada por padrão para retirar aulas regulares futuras elegíveis.
- Reposições, avulsas, aulas alteradas individualmente e aulas com relatório são protegidas e bloqueiam o arquivamento até resolução.
- Preservar registros, IDs, tarefas, preços e histórico.
- Restaurar aluno no estado anterior: ativo ou pausado.
- Para aluno ativo, retomar recorrências a partir da data de retorno, sem criar aulas retroativas.
- Reverter somente remoções que tenham sido feitas pelo arquivamento e que correspondam a aulas com data igual ou posterior ao retorno.
- Remoções manuais anteriores continuam removidas.
- Aula cujo horário de início já passou não é recuperada, mesmo no dia de retorno.
- Se qualquer aula a recuperar conflitar, a restauração inteira é bloqueada, sem alteração parcial; a professora pode escolher data posterior.
- Aluno anteriormente pausado volta pausado, sem gerar aulas até reativação normal.

## 3.4 Decisões de negócio já fixadas

1. Preço de aula registrada é congelado; desfazer remoção não recalcula preço com valor atual.
2. Aulas avulsas canceladas ou removidas não reservam horários para reconciliação de recorrência.
3. Aulas recorrentes e reposições canceladas continuam protegidas contra recriação conforme a regra documentada.
4. Reposição não tem cobrança adicional (`priceCents: 0`).
5. Aulas deslocadas individualmente são preservadas; outra ocorrência na mesma semana pode existir quando não houver sobreposição.
6. Aula não pode ocorrer dentro de uma pausa do aluno.
7. Aula agendada não pode ser reagendada para início no passado; alteração isolada de duração de aula passada continua permitida.
8. Retorno de aluno arquivado não recupera aulas do período arquivado; aulas regulares elegíveis a partir da data de retorno voltam à agenda.
9. Conflito durante restauração impede a operação inteira.

## 3.5 Pendência imediata

Concluir a validação manual do 4D no navegador, especialmente:

- Arquivar aluno ativo e pausado.
- Bloqueios por reposição, aula avulsa, ocorrência alterada e relatório.
- Retirada autorizada de aulas regulares.
- Consulta de arquivados.
- Bloqueio de novos agendamentos enquanto arquivado.
- Restauração com datas anteriores e posteriores ao retorno.
- Restauração bloqueada por conflito sem aplicar mudanças parciais.
- Retorno de aluno anteriormente pausado.
- Responsividade em desktop e mobile.

Não marcar a validação manual como concluída até a confirmação real desses cenários.

---

# 4. Requisitos completos do produto

Esta seção reúne os pedidos originais e os acréscimos posteriores. Os status indicam se a capacidade já existe ou se ainda está planejada.

## 4.1 Alunos e perfil individual

**Já implementado:** cadastro, edição, listagem, busca, filtros, perfil individual, informações básicas, programação, histórico e links individuais.

**Requisitos a preservar/completar:**

- Nome, idade, nível, objetivo e observações.
- Permitir editar os dados do cadastro.
- Calendário exclusivo do aluno.
- Histórico de aulas, avaliações, observações e relatórios.
- Métricas de faltas e frequência.
- Indicadores de desempenho por aula.
- Área de Análise com níveis de desenvolvimento em fala, compreensão, leitura e escrita: Básico, Intermediário e Avançado.
- Os níveis atuais devem ser editáveis e separados das avaliações individuais de cada aula.

## 4.2 Agenda e aulas

**Já implementado:** recorrências, tempo indeterminado, aulas avulsas, calendário, edição individual, cancelamento, falta, conclusão, reposição, aula perdida, remoção/desfazer e arquivamento.

**Regra nova de duração — ainda pendente:**

- Disponibilizar durações em intervalos de 15 minutos.
- Opções: 15, 30, 45, 60, 75, 90, 105 e 120 minutos.
- Máximo de 2 horas.
- Aplicar a novos agendamentos, recorrências, avulsas, reposições e edições.
- Preservar registros históricos com durações antigas; não invalidar retroativamente aulas existentes.

## 4.3 Detalhes da aula e ações

A tela atual possui detalhes e ações como corrigir data/horário, corrigir resultado e cancelar. O funcionamento dessas ações está implementado, mas a estética precisa de refinamento.

**Direção visual:** substituir links/textos roxos soltos, muito espaçados, por linhas de ação compactas inspiradas em menus de configurações:

- Fundo discreto e borda suave.
- Cantos arredondados.
- Ícone à esquerda.
- Texto alinhado no centro.
- Seta à direita quando a linha abrir outra tela/seção.
- Espaçamento uniforme e compacto.
- Ação destrutiva, como cancelar, visualmente diferenciada.
- Manter acessibilidade, foco e responsividade.

O menu deverá acomodar as ações de preparar aula e avaliar aluno, quando essas funcionalidades forem implementadas.

### Referência visual: detalhes atuais e estilo pretendido

![Tela atual de detalhes da aula, cuja organização de ações deve ser refinada.](assets/ref-detalhes-aula.png)

![Referência de menu de configurações com linhas compactas, ícones e setas.](assets/ref-botoes-configuracoes.png)

## 4.4 Avaliação pedagógica por aula — planejada para 5A

Cada aula efetivamente ministrada deve ter uma avaliação própria. Se o aluno tiver duas aulas no mesmo dia, cada ocorrência terá avaliação independente.

### Critérios de desempenho

Cada critério terá as opções **Bom, Mediano e Insuficiente**:

1. Participação.
2. Compreensão.
3. Leitura.
4. Escrita.
5. Pronúncia.
6. Engajamento.

### Outros campos obrigatórios

- Conteúdo dado na aula: Completo ou Incompleto.
- Apresentou evolução durante a aula: Sim ou Não.
- Descrição da evolução.
- Observações/notas livres sobre a aula.
- Sugestões para a próxima aula.

### Regras

- A avaliação pertence a uma ocorrência específica de aula.
- Permitir preencher, consultar e editar posteriormente.
- Evitar relatórios duplicados.
- Aula cancelada, falta do aluno ou falta da professora não deve gerar avaliação de aula ministrada.
- Aulas sem avaliação não contam como insuficientes.
- As sugestões devem aparecer ao abrir a próxima aula do mesmo aluno no calendário, com indicação clara de que vieram da aula anterior.
- Preservar histórico mesmo que a aula seja reagendada ou que o cadastro atual do aluno mude.

## 4.5 Análise individual e métricas — planejada para 5B

Dentro do perfil do aluno, a aba **Análise** deverá reunir:

- Calendário exclusivo do aluno.
- Histórico de aulas e avaliações.
- Anotações e relatórios.
- Métricas de faltas e frequência.
- Desempenho por habilidade ao longo do tempo.
- Gráficos por período.
- Conteúdos completos/incompletos.
- Indicadores de participação e engajamento.
- Histórico da evolução pedagógica.

### Níveis atuais de desenvolvimento

Manter indicadores editáveis para:

- Fala: Básico / Intermediário / Avançado.
- Compreensão: Básico / Intermediário / Avançado.
- Leitura: Básico / Intermediário / Avançado.
- Escrita: Básico / Intermediário / Avançado.

Esses níveis são uma fotografia atual do professor sobre o aluno. Não devem ser confundidos com a avaliação “Bom/Mediano/Insuficiente” preenchida em cada aula.

### Regras de métricas

- Não transformar campo vazio em insuficiente.
- Exibir quantidade de avaliações e período da amostra.
- Permitir observar tendências sem afirmar evolução com base em poucos dados.
- Diferenciar presença, falta, cancelamento e aula sem avaliação.
- Manter fonte de cada indicador rastreável aos relatórios originais.

## 4.6 Planejamento de aulas e menu Aulas — planejado para 5C

Deve existir uma opção **Preparar aula** acessível:

- Nos detalhes de uma aula.
- No perfil do aluno.
- No novo menu Aulas.

O planejamento pode ser iniciado a qualquer momento. Deve haver um planejamento por ocorrência específica, não apenas por dia. Duas aulas do mesmo aluno no mesmo dia precisam de dois planejamentos independentes.

### Dados do planejamento

- Aula e aluno relacionados.
- Data e horário da ocorrência.
- Conteúdo/objetivos e informações de preparação.
- Link ou recurso do planejamento.
- Estado: pendente ou concluído.
- Histórico de alterações e vínculo com reagendamento/cancelamento.

**Regra de conclusão:** só marcar planejamento como concluído se houver link ou recurso anexado. A presença de texto livre, sozinha, não satisfaz essa regra, salvo decisão futura explícita.

### Quadro estilo Trello

Cinco colunas:

1. Planejamento pendente.
2. Planejamento concluído.
3. Aula concluída.
4. Aula cancelada.
5. Aula reagendada.

Os cartões devem ser ordenados pela data/horário da aula mais próxima, respeitando o sentido temporal da coluna.

### Transições automáticas

- Aula futura sem planejamento concluído: Planejamento pendente.
- Link/recurso anexado e planejamento concluído: Planejamento concluído.
- Aula ministrada e concluída: Aula concluída.
- Aula cancelada: Aula cancelada.
- Aula reagendada: o cartão original permanece no histórico como Aula reagendada; a nova ocorrência possui seu próprio planejamento.

Não apagar o planejamento antigo quando uma aula for cancelada ou reagendada. Manter vínculos para consulta histórica. A nova ocorrência precisa poder ter preparação independente.

### Lembretes de planejamento

Em Configurações gerais, permitir escolher quantos dias antes da aula o sistema criará/enviará a tarefa de preparar aula. Exemplo sugerido: 3 dias antes. O prazo deve ser configurável. A automação deve ser idempotente para não criar tarefas duplicadas.

### Referência visual do menu Aulas

A referência apresenta cartões de atividade, indicadores de progresso, métricas circulares e um resumo visual. Adaptar a ideia ao produto, sem copiar literalmente:

- Cartões de planejamento/aulas na área principal.
- Barras de progresso para preparação.
- Indicadores de aprendizagem/execução na área lateral.
- Resumo de atividades e tempo na plataforma.
- Cores claras azuladas e marinho, compatíveis com o design system existente.
- Quadro de planejamento integrado à visão geral.

![Referência visual para o futuro menu Aulas e seus indicadores.](assets/ref-menu-aulas.png)

## 4.7 Tarefas personalizadas — planejada para 5D

Além das tarefas geradas pelas aulas, permitir criar tarefas manuais de qualquer natureza, por exemplo evento da escola, reunião, preparar material ou compromisso.

Campos sugeridos:

- Título.
- Descrição.
- Data e horário.
- Prazo.
- Categoria.
- Estado pendente/concluído.
- Associação opcional a aluno ou aula.
- Notificação/lembrete.

As tarefas manuais devem coexistir com tarefas automáticas sem duplicação e sem confundir origem. Não cancelar ou concluir tarefa manual apenas porque uma aula relacionada mudou, a menos que essa regra seja escolhida explicitamente.

## 4.8 Temporizador — planejado para 5E

Criar um menu dedicado **Temporizador**.

### Seleção da aula

- Se houver aula em andamento pelo horário agendado, sugerir essa aula.
- Caso contrário, sugerir a próxima aula.
- Preencher automaticamente a duração prevista.
- Permitir escolher outra aula.
- O cronômetro só começa quando o professor clicar em Iniciar, porque atrasos de aula são frequentes.

### Controles

- Iniciar.
- Pausar.
- Retomar.
- Reiniciar.
- Encerrar.

O tempo deve ser calculado a partir de timestamps, não depender exclusivamente da contagem de intervalos de `setInterval`, para evitar deriva quando a aba fica em segundo plano.

### Alertas padrão

Para uma aula de 60 minutos, por exemplo:

- Ao completar 50 minutos: avisar que faltam 10 minutos.
- Ao completar 60 minutos: avisar que o tempo previsto terminou.

Os alertas são relativos ao início real do temporizador, não ao horário agendado. O encerramento do timer não deve marcar automaticamente a aula como concluída; a professora confirma o resultado no fluxo normal.

### Alertas personalizados

Permitir cadastrar alertas adicionais com:

- Quantos minutos após o início devem disparar.
- Mensagem personalizada.
- Associação à configuração de timer/aula.

Prevenir notificações duplicadas, inclusive depois de pausar, retomar ou recarregar a tela. Definir claramente o comportamento dos alertas cujo horário passou enquanto o timer estava pausado.

### Notificações

Primeiro implementar alertas dentro do aplicativo e notificações nativas do navegador quando permitidas. Para funcionamento confiável com o navegador fechado, será necessário PWA/service worker e infraestrutura de Push; isso pertence à etapa de notificações avançadas. Não prometer notificação com app fechado sem implementar essa infraestrutura.

## 4.9 Financeiro — planejado para 5F

O controle financeiro faz parte da visão do produto, mas seu escopo final precisa ser definido antes da implementação.

Escopo inicial proposto:

- Preço por aluno e histórico de vigência.
- Previsão de faturamento por período.
- Registro de recebimentos.
- Aulas faturáveis e não faturáveis.
- Regras de cobrança de cancelamentos e faltas.
- Reposições sem cobrança adicional, conforme regra existente.
- Resumo mensal e comparação entre períodos.
- Histórico financeiro associado ao aluno e às aulas.

Não inventar regra de cobrança. Antes de codificar, definir como serão cobradas faltas do aluno, faltas da professora, cancelamentos com antecedência, cancelamentos tardios e aulas perdidas.

## 4.10 Perfil da professora, configurações e autenticação — planejado para 6

O produto inicialmente será utilizado por uma única professora. Mesmo assim, como o endereço do aplicativo pode ser público, os dados não podem ficar acessíveis a qualquer pessoa que descubra o link.

### Perfil do professor

- Nome.
- Foto de perfil.
- Configurações gerais.
- Alteração segura de senha/credenciais.
- Preferências de notificações e aparência.

A senha não pode ser validada apenas no frontend nem embutida no código. Usar autenticação real e políticas de acesso no backend.

### Persistência e segurança

- Banco de dados persistente (Supabase previsto).
- Autenticação.
- Políticas RLS.
- Isolamento dos dados do professor.
- Backup e restauração.
- Não expor chaves secretas no frontend.

A criação pública de contas para vários professores fica adiada. A estrutura deve ser suficiente para a conta piloto, sem tentar entregar multi-tenancy completo.

## 4.11 Documentos e DOCX — planejado para 7

Planejamento de aula deve existir antes da geração DOCX. Inicialmente, pode conter campos e link/recurso anexado. Depois:

- Modelos de planos de aula.
- Conteúdo por nível e tema.
- Objetivos e atividades.
- Preenchimento com aluno, aula e data.
- Geração/edição de DOCX.
- Download e histórico.
- Associação do documento à ocorrência correta.

Definir modelos pedagógicos para evitar inserir objetivos de um tema em aulas de outro assunto. Não confundir documento de planejamento com relatório de avaliação.

## 4.12 Modo escuro e temas

**Modo escuro básico:** implementar um botão claro/escuro durante a fase de refinamento visual. Deve cobrir toda a interface e preservar contraste/acessibilidade.

**Temas avançados:** personalização no estilo Notion, escolha de paletas, cores e temas próprios fica para o futuro, depois do produto central.

## 4.13 Notificações Windows, PWA e operação em segundo plano — planejado para 8

O sistema já possui tarefas/notificações internas. Ainda falta a experiência de notificações do sistema operacional.

- Notificações do navegador/Windows, com permissão explícita.
- Alertas das tarefas e do timer.
- Preferências e silenciamento.
- PWA instalável.
- Service worker.
- Push notifications para cenários em que a aplicação não esteja aberta, se necessário.

É necessário distinguir notificação com navegador aberto/em segundo plano de push real com navegador fechado. O segundo caso exige infraestrutura adicional.

## 4.14 Agente de IA opcional — futuro

Um chatbot integrado ao aplicativo poderá resumir dados e ajudar a professora. Não deve fazer parte da identidade obrigatória do produto.

Requisitos futuros:

- Integração opcional e configurável.
- Provedor e chave de API escolhidos pelo usuário.
- Chatbot com contexto permitido pelo aplicativo.
- Resumos de alunos, aulas, tarefas e relatórios.
- Informação transparente de uso e limite de tokens.
- Aviso quando o limite/crédito acabar.
- Chave protegida; nunca exposta no frontend ou incluída em logs/artefatos.

Adiar até o produto central estar pronto. Avaliar armazenamento seguro e chamadas por backend antes de implementar.

## 4.15 Generalização para outras disciplinas — futuro

Depois que o Teacher Planner de inglês estiver completo e usado na rotina real, avaliar como permitir que a professora piloto crie planners para outras atividades, por exemplo aulas de teclado.

Possível generalização:

- Campos específicos por disciplina.
- Competências/habilidades configuráveis.
- Tipos de aula e avaliações configuráveis.
- Modelos de planejamento.
- Métricas específicas por atividade.

Não construir agora um motor genérico de formulários ou plugins. Apenas evitar dependências desnecessárias que impeçam essa evolução.

## 4.16 Plataforma multiusuário e comercial — futuro distante

Somente depois da generalização:

- Cadastro de contas.
- Vários professores e planners independentes.
- Isolamento de dados por usuário/tenant.
- Planos de assinatura.
- Pagamento mensal.
- Gestão de cobrança e limites por plano.
- Administração da plataforma.
- Segurança, privacidade, suporte e operação de SaaS.

Não implementar durante a conclusão do produto individual.

---

# 5. Roadmap refinado e dependências

A nomenclatura anterior foi reorganizada para expressar melhor o trabalho restante. Os códigos abaixo são identificadores de planejamento; podem mudar se a implementação exigir divisão de blocos, mas os requisitos não devem ser perdidos.

## Marco 0 — Fechar validação manual do 4D

**Status:** desenvolvimento e testes automatizados concluídos; validação manual pendente de confirmação.

Testar arquivamento, bloqueios, retirada autorizada, consulta, restauração, conflitos e aluno pausado em desktop e mobile.

**Critério de saída:** fluxos manuais críticos aprovados, sem perda de histórico, duplicação ou restauração parcial.

## 4E — Refinamento visual e duração de aulas

**Objetivo:** pequenos ajustes que melhoram o uso diário sem reconstruir a aplicação.

Entregas:

1. Transformar ações de Detalhes da aula em linhas compactas com ícones e setas, preservando ações e responsividade.
2. Alterar novos valores de duração para 15 minutos a 120 minutos, de 15 em 15.
3. Preservar durações antigas no histórico.
4. Implementar botão de modo claro/escuro.

**Dependências:** componentes de detalhes, formulários de recorrência/avulsa/reposição/edição e design tokens.

**Critério de saída:** ações coerentes em desktop/mobile, durações iguais em todos os fluxos e tema escuro completo.

## 5A — Avaliação pedagógica por aula

**Objetivo:** registrar o resultado pedagógico de cada ocorrência ministrada.

Entregas:

1. Modelo de avaliação ligado a uma aula específica.
2. Seis critérios com opções Bom/Mediano/Insuficiente.
3. Conteúdo completo/incompleto.
4. Evolução sim/não e descrição.
5. Observações.
6. Sugestões para próxima aula.
7. Criar/editar/consultar histórico.
8. Exibir sugestões na próxima aula do mesmo aluno.
9. Evitar duplicações e excluir ausências/cancelamentos do fluxo de avaliação ministrada.

**Dependências:** estados de aula existentes e modelo de dados atual.

**Critério de saída:** preencher uma avaliação, editar depois, consultar histórico e visualizar sugestão na aula seguinte, inclusive quando há mais de uma aula no mesmo dia.

## 5B — Análise e métricas individuais

**Objetivo:** transformar avaliações em visão longitudinal do aluno.

Entregas:

1. Aba Análise no perfil.
2. Calendário exclusivo do aluno e histórico de relatórios.
3. Níveis atuais editáveis de fala, compreensão, leitura e escrita.
4. Métricas de falta/frequência.
5. Gráficos das seis competências avaliadas.
6. Evolução por período e conteúdo completo/incompleto.
7. Amostras, períodos e quantidade de avaliações visíveis.
8. Tratamento correto de avaliações ausentes.

**Dependência:** 5A, pois as métricas dependem de dados de avaliação confiáveis.

**Critério de saída:** gráficos e indicadores conferem com os registros reais e não classificam ausência de dados como insuficiência.

## 5C — Menu Aulas e planejamento individual

**Objetivo:** criar um ambiente dedicado à preparação e acompanhamento operacional das aulas.

Entregas:

1. Menu Aulas inspirado na referência visual.
2. Ação Preparar aula acessível pelos detalhes, perfil e menu Aulas.
3. Um planejamento por ocorrência de aula.
4. Campos de conteúdo, data, horário, recursos e link.
5. Conclusão condicionada a link/recurso anexado.
6. Quadro de cinco colunas com transições automáticas.
7. Ordenação pela próxima aula.
8. Preservação de planejamento de aula cancelada/reagendada.
9. Planejamento independente da nova ocorrência.
10. Indicadores gerais de preparação e execução.

**Dependência:** calendário, estados de aula e navegação existentes. Pode usar avaliações de 5A para indicadores gerais, mas o planejamento precisa continuar separado.

**Critério de saída:** cada ocorrência possui seu planejamento próprio; mudanças de estado são refletidas no quadro sem perda de histórico.

## 5D — Tarefas personalizadas e lembretes automáticos

**Objetivo:** reunir compromissos pessoais/escolares e automações de preparação.

Entregas:

1. Cadastro de tarefa personalizada.
2. Título, descrição, data, prazo, categoria e estado.
3. Associação opcional a aluno/aula.
4. Conclusão e consulta.
5. Configuração geral de antecedência para tarefas de planejamento (exemplo: 3 dias).
6. Geração idempotente de tarefas automáticas.
7. Integração com notificações internas atuais.

**Dependências:** sistema de tarefas atual e planejamento 5C.

**Critério de saída:** compromissos manuais e automáticos coexistem sem duplicação e sem encerramentos indevidos.

## 5E — Temporizador de aula

**Objetivo:** controlar tempo real da aula e alertar a professora.

Entregas:

1. Menu Temporizador.
2. Sugestão automática da aula atual ou próxima.
3. Duração preenchida pela aula.
4. Início manual real.
5. Pausar, retomar, reiniciar e encerrar.
6. Alerta padrão 10 minutos antes do fim.
7. Alerta no fim da duração.
8. Alertas customizados por minutos decorridos e mensagem.
9. Persistência correta do estado enquanto a tela/aba muda; impedir alertas duplicados.
10. Integração com notificações internas.

**Dependências:** agenda e sistema de notificações. Notificação em navegador fechado fica para a fase PWA/Push.

**Critério de saída:** teste com atrasos, pausa/retomada, aba em segundo plano e alertas únicos; timer não conclui a aula automaticamente.

## 5F — Controle financeiro

**Objetivo:** dar visibilidade ao dinheiro gerado pelas aulas e aos recebimentos.

Entregas propostas:

1. Visão mensal e previsão de faturamento.
2. Valores por aluno e histórico de preços.
3. Registro de recebimentos.
4. Aulas faturáveis/não faturáveis.
5. Regras de cobrança de faltas/cancelamentos/aulas perdidas.
6. Reposições sem cobrança adicional.
7. Resumo por aluno e por período.

**Dependência:** regras financeiras definidas e integrações com estados de aula.

**Antes de implementar:** decidir explicitamente as regras de cobrança; não inferir política comercial.

**Critério de saída:** totais conferem com aulas e pagamentos registrados, sem alterar preços históricos.

## 6 — Persistência, segurança e perfil da professora

**Objetivo:** tornar o sistema seguro e confiável para uso com dados reais.

Entregas:

1. Supabase e modelo persistente.
2. Migrações e validações.
3. Autenticação de uma única professora.
4. RLS e proteção de dados.
5. Perfil com nome/foto e configurações.
6. Alteração segura de credenciais.
7. Backup e recuperação.
8. Migração dos mocks para persistência real.
9. Tratamento de erros, concorrência e consistência.

**Dependência:** modelos de alunos, aulas, avaliação, planejamento, tarefas, timer e finanças estabilizados o suficiente para persistir.

**Critério de saída:** dados permanecem após recarregar/sair/entrar, acesso não autorizado é bloqueado, RLS foi testada e backup/restauração foram verificados.

## 7 — Documentos e DOCX

**Objetivo:** produzir planos de aula documentais e manter seu histórico.

Entregas: modelos, edição, geração DOCX, preenchimento contextual, download, associação à ocorrência, histórico e compatibilidade com o quadro de planejamento.

**Dependência:** estrutura de planejamento 5C definida.

**Critério de saída:** gerar, baixar, reabrir e consultar documentos sem perder associação à aula.

## 8 — PWA e notificações avançadas

**Objetivo:** levar alertas para além da tela aberta.

Entregas:

1. PWA instalável como aplicativo.
2. Service Worker e Push API.
3. Notificações do Windows (sistema operacional), com permissão, e em segundo plano.
4. Automações e notificações avançadas; push para eventos necessários mesmo com app fechado, com infraestrutura adequada.
5. Preferências de notificações.
6. Testes de timer/tarefas em segundo plano.

**Dependência:** autenticação/persistência e arquitetura de notificações definidas. Não prometer push com app fechado antes de implementar o servidor/serviço responsável.

## 9 — QA e lançamento

**Objetivo:** garantir que a professora piloto possa usar o sistema diariamente.

Entregas:

- Auditoria funcional completa e testes de ponta a ponta.
- Desktop, tablet e celular.
- Acessibilidade por teclado/leitor de tela.
- Segurança, privacidade e permissões.
- Desempenho.
- Backup e recuperação.
- Monitoramento e logs sem dados sensíveis.
- Implantação em produção e validação.
- Período de uso real e correção dos problemas encontrados.

**Critério de saída:** ciclo completo do aluno funciona em produção, com dados persistentes e seguros.

## Futuro A — Generalização para outros planners

Somente após o produto de inglês estar estabilizado. Extrair configurações reutilizáveis sem apagar diferenças entre disciplinas. Primeiro caso piloto possível: aulas de teclado.

## Futuro B — Plataforma multiusuário/SaaS

Somente após a generalização. Incluir múltiplas contas, isolamento por tenant, planos, pagamentos, cobrança recorrente, gestão de assinatura e operação comercial.

## Futuro C — IA opcional e temas avançados

Podem ser desenvolvidos depois do núcleo. A IA deve ser opt-in, com chaves protegidas no backend, transparência de consumo e aviso de limite de tokens. Temas personalizados no estilo Notion ficam para depois do modo escuro básico.

---

# 6. Auditoria do roadmap e riscos de dependência

A ordem foi revisada para minimizar retrabalho.

| Decisão de sequência | Motivo |
|---|---|
| Concluir manualmente 4D antes do próximo bloco | Fechar o ciclo de arquivamento/restauração antes de adicionar funcionalidades. |
| Fazer 4E antes das novas telas | Ajustar componentes e regras de duração antes de multiplicar seu uso. |
| 5A antes de 5B | Gráficos só serão confiáveis quando avaliações reais existirem. |
| Separar 5A de 5C | Avaliação retrospectiva e planejamento futuro têm ciclo e dados diferentes. |
| 5B pode vir antes ou junto da etapa seguinte de Aulas | Análise depende de avaliações, enquanto o quadro depende de agenda; separar para reduzir escopo. |
| 5C antes de 5D | Lembretes automáticos precisam saber o que é planejamento pendente. |
| Timer 5E antes de Push completo | É possível entregar timer e alertas internos antes da infraestrutura PWA. |
| 5F após regras explícitas | Cobrança de faltas/cancelamentos é política de negócio, não deve ser inventada pelo sistema. |
| Supabase depois de estabilizar os modelos | Reduz migrações e retrabalho, mas deve ser concluído antes de dados reais/produção. |
| DOCX depois de planejamento | Documentos devem aproveitar o modelo de planejamento definitivo. |
| Generalização e SaaS por último | Evita complexidade que não ajuda a professora piloto agora. |

## 6.1 Riscos que precisam ser controlados

1. **Avaliação e análise:** não transformar ausência de avaliação em nota baixa.
2. **Aula reagendada:** preservar o plano antigo e criar vínculo separado para o novo encontro.
3. **Planejamento concluído:** exigir recurso/link anexado, conforme decisão atual.
4. **Tarefas automáticas:** garantir idempotência para não duplicar lembretes.
5. **Timer:** usar timestamps reais, lidar com pausas/aba em segundo plano e não concluir aula automaticamente.
6. **Notificações Windows:** separar notificação local de push com aplicação fechada.
7. **Duração:** aplicar a nova regra apenas a novos/alterados; preservar histórico.
8. **Preço:** manter preço congelado em aulas já registradas.
9. **Arquivamento:** preservar registros e restaurar somente o que a regra autoriza.
10. **Segurança:** autenticação real e RLS antes de armazenar dados reais.
11. **IA:** nunca expor API keys no cliente.
12. **Escopo:** evitar reescrita geral e generalização prematura.

---

# 7. Critério de sucesso do produto central

O Teacher Planner individual estará pronto quando a professora conseguir realizar, de ponta a ponta, o seguinte ciclo sem planilhas paralelas ou perda de dados:

1. Cadastrar um aluno e registrar seus dados, objetivos e níveis iniciais.
2. Organizar aulas recorrentes ou avulsas.
3. Preparar cada ocorrência individualmente.
4. Receber lembretes de preparação e compromissos.
5. Iniciar a aula com timer e receber alertas.
6. Registrar conclusão, falta ou cancelamento.
7. Preencher avaliação pedagógica da aula ministrada.
8. Levar sugestões para a aula seguinte.
9. Consultar análise, frequência, gráficos e evolução do aluno.
10. Controlar recebimentos e previsões financeiras.
11. Consultar e gerar documentos.
12. Arquivar/restaurar aluno sem perder histórico.
13. Reabrir a aplicação em outro momento e encontrar os dados persistidos e protegidos.

A interface deve funcionar bem em desktop e celular, ser acessível, ter modo escuro e oferecer notificações dentro dos limites técnicos implementados.

**Esse é o marco de conclusão do objetivo central.** A partir dele, o produto pode ser utilizado na rotina real e começar a ser avaliado para generalização.

---

# 8. O que está feito e o que falta — resumo executivo

## Feito ou implementado

- Fundação técnica Vue/TypeScript e documentação.
- Home, navegação e identidade visual.
- Calendário geral e individual, visão mensal/semanal/diária.
- Cadastro, edição e perfil dos alunos.
- Dados básicos, objetivos, nível e observações.
- Links individuais de Meet/Drive.
- Programação recorrente, inclusive sem data final.
- Pausas e reativação.
- Preços por vigência e preço congelado por aula.
- Aulas avulsas.
- Edição individual de ocorrência.
- Conclusão, falta, correção de resultado e cancelamento.
- Tarefa de resolução de cancelamento.
- Reposição e marcação de aula perdida.
- Remoção com desfazer.
- Duplo clique no calendário.
- Validações de conflitos, inclusive exceções futuras e regras de pausa.
- Arquivamento, consulta e restauração de alunos.
- Retomada da programação após restauração.
- Testes oficiais, lint, typecheck e build do 4D reportados como aprovados pela usuária.

## Falta implementar

| Prioridade | Funcionalidade | Fase |
|---|---|---|
| Imediata | Terminar QA manual do arquivamento/restauração | Fechamento 4D |
| Alta | Botões compactos em Detalhes da aula | 4E |
| Alta | Durações de 15 em 15 min até 2 horas | 4E |
| Alta | Modo escuro | 4E |
| Alta | Avaliação pedagógica por aula | 5A |
| Alta | Sugestões para próxima aula | 5A |
| Alta | Análise, gráficos, faltas e níveis do aluno | 5B |
| Alta | Menu Aulas e quadro de planejamento | 5C |
| Média | Tarefas personalizadas | 5D |
| Média | Lembretes configuráveis de planejamento | 5D |
| Média | Temporizador e alertas customizados | 5E |
| Média | Controle financeiro completo | 5F |
| Fundamental antes de produção | Supabase, autenticação, RLS e perfil da professora | 6 |
| Média | Planos e documentos DOCX | 7 |
| Fundamental para uso robusto | PWA e notificações em segundo plano | 8 |
| Final | QA completo, implantação e uso real | 9 |

## Ideias preservadas para depois

- Planners configuráveis para teclado e outras disciplinas.
- Plataforma multiusuário.
- Assinaturas e pagamentos mensais.
- Agente de IA opcional, com API configurável e aviso de limite de tokens.
- Temas totalmente personalizados no estilo Notion.

---

# 9. Regras para futuras implementações e prompts

Estas orientações devem acompanhar os próximos prompts enviados ao Claude:

1. Consultar o HEAD e a branch reais antes de qualquer alteração.
2. Usar o bundle/branch atual como fonte de código; evitar enviar ZIP, bundle, patch e contexto duplicados sem necessidade.
3. Ler apenas documentos e módulos relevantes ao bloco.
4. Preservar alterações do usuário.
5. Nunca fazer push, merge, rebase ou alterar `main` sem autorização explícita.
6. Preferir uma tarefa consolidada quando couber na capacidade do ciclo, mas dividir quando isso evitar implementação incompleta ou regressões.
7. Não refatorar módulos fora do escopo.
8. Não adicionar dependências sem necessidade e autorização.
9. Reutilizar regras de domínio existentes e validar na camada de domínio/store, não apenas na interface.
10. Escrever testes para regras novas e regressões relevantes.
11. Executar somente os testes necessários durante a implementação e uma validação final adequada.
12. Nunca afirmar que testes oficiais passaram quando foram usados substitutos ou quando dependências estavam indisponíveis.
13. Manter `CONTEXTO_PARA_IA.md`, decisões e roadmap coerentes com o código real.
14. Ao finalizar blocos que exigem entrega, gerar ZIP, Git bundle, patch a partir da base correta e contexto atualizado, todos correspondentes ao mesmo HEAD, com tamanhos e SHA-256.
15. Distinguir claramente implementado, testado, aprovado manualmente e ainda pendente.
16. Preservar o objetivo central: um ótimo planner individual para a professora piloto.

---

# 10. Decisões pendentes para definir antes dos respectivos blocos

Esses pontos não devem ser inventados pelo Claude. Devem ser definidos quando a etapa correspondente começar.

- Política financeira para falta do aluno, falta da professora e cancelamentos com diferentes antecedências.
- Se tarefas personalizadas poderão se repetir ou terão apenas uma ocorrência.
- Se alertas customizados do timer serão por aula, por perfil ou por configuração global.
- Como tratar alertas de timer cujo horário passou durante pausa do cronômetro.
- Conteúdo mínimo do planejamento antes de anexar link/recurso.
- Modelos de DOCX por nível, objetivo e assunto.
- Antecedência inicial do lembrete de planejamento; três dias é exemplo sugerido, não valor irrevogável.
- Provedor e modelo de IA, limites e armazenamento seguro da chave, quando essa integração for priorizada.
- Modelo de generalização para outros planners após validar a versão de inglês.
- Modelo comercial, planos, cobrança e isolamento multiusuário no futuro distante.

---

# 11. Encerramento

A prioridade não é maximizar o número de funcionalidades nem criar uma plataforma genérica antes da hora. A prioridade é entregar um sistema confiável que acompanhe todo o trabalho da professora: aluno, agenda, preparação, aula, avaliação, evolução, tarefas, tempo, finanças e documentos.

O desenvolvimento deve continuar incremental, com prompts objetivos, validação real e documentação atualizada. A arquitetura pode deixar espaço para o futuro, mas o escopo presente deve permanecer centrado na professora piloto.

**Próxima ação imediata:** concluir o checklist manual do 4D. Depois, iniciar 4E (refinamento dos detalhes da aula, duração em intervalos de 15 minutos até 2 horas e modo escuro), seguido de 5A.

---

*Fim do documento-mestre — manter este arquivo atualizado quando decisões de produto ou estado de implementação mudarem.*
