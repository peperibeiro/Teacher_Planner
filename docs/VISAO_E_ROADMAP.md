# Visão e roadmap

Resumo do estado e do roteiro. Atualizado em 28/12/2026. Versão documental: o commit seguinte a `251659f` (confira com `git rev-parse HEAD`); último código alterado em `2779b57`.

Referência oficial dos requisitos: [Documento-Mestre](Teacher_Planner_Documento_Mestre.md). Este arquivo o resume; uma decisão posterior e datada em [DECISIONS.md](DECISIONS.md) prevalece.

## Visão
Um Teacher Planner completo para **uma única professora de inglês** (Livia), em pt-BR, fuso `America/Sao_Paulo`, BRL, orçamento de US$ 0/mês.

Prioridade permanente:
**Aluno → Agenda → Planejamento → Aula → Avaliação → Análise da evolução → Continuidade do ensino.**

Não generalizar o produto nem implementar multiusuário agora. A arquitetura deve permitir expansão sem refatorações antecipadas.

## Rótulos de estado
| Rótulo | Significado |
|---|---|
| IMPLEMENTADO | O código existe no repositório |
| VALIDADO | Verificação técnica e aprovação registradas |
| PENDENTE | Falta verificação, aprovação ou definição |
| PLANEJADO | Próximas etapas, sem código |
| FUTURO | Expansão posterior, fora do escopo atual |

## Estado atual (etapas 0–4E)
| Etapa | Entrega | Implementado | Validação |
|---|---|---|---|
| 0 | Documentação | sim | concluída |
| 1 | Projeto Vue, identidade, navegação | sim | revisada em 17/12 |
| 2 | Início, calendário, tarefas, notificações (mock) | sim | concluída |
| 3 | Alunos, perfil, recorrência, preços | sim | em `main` (`v0.3.0-alpha.1`); sem registro de QA com leitor de tela ou celular real |
| 4A | Conclusão, faltas, cancelamento, alteração individual, remoção com desfazer | sim | auditada e corrigida (853 testes, lint, typecheck e build registrados) |
| 4B | Reposição e aula perdida | sim | auditada junto da 4A |
| 4C | Aulas avulsas e duplo clique (4C.1, 4C.2) | sim | **PENDENTE:** revisão humana; sem conferência visual registrada na 4C.2 |
| 4D | Arquivar e restaurar alunos (4D.1) | sim | `npm ci`, lint, typecheck, Vitest e build **aprovados (confirmado pela usuária)**; **validação manual PENDENTE** (iniciada, sem confirmação de todos os cenários) |
| 4E | Ações em linhas, 15 a 120 min, modo escuro | sim | testes, lint, typecheck, build e conferência em 1440/375 px; revisão da responsável **pendente** |

A aprovação técnica do 4D foi informada pela usuária; a atualização documental não executou testes. Os demais resultados são os registrados em [HISTORICO.md](HISTORICO.md). Cenários do checklist manual: Documento-Mestre, seção 3.5.

**Só marcar a validação manual do 4D como concluída após confirmação da usuária.**

A 5A (avaliação por aula) foi implementada em 28/12/2026. A 5B (análise individual) e a 5C (menu Aulas e planejamento) também foram implementadas. Ainda não existem: persistência, login, tarefas personalizadas, temporizador, financeiro (a tela é provisória), configurações (tela provisória), DOCX e PWA.

## Roadmap oficial (PLANEJADO)
Uma etapa por vez, só quando pedida.

### 4E: refinamento visual e duração (IMPLEMENTADA; revisão da responsável pendente)
- Ações dos detalhes da aula em linhas compactas: fundo discreto, borda suave, cantos arredondados, ícone à esquerda, texto alinhado no centro, seta quando abrir outra tela, ação destrutiva diferenciada, com foco e responsividade. Referências: [tela atual](assets/ref-detalhes-aula.png) e [estilo pretendido](assets/ref-botoes-configuracoes.png).
- Duração de 15 a 120 min, de 15 em 15, em novos agendamentos, recorrências, avulsas, reposições e edições. **Registros antigos são preservados**, sem invalidação retroativa.
- Botão de modo claro/escuro cobrindo toda a interface.

### 5A: avaliação pedagógica por aula
- Uma avaliação por ocorrência ministrada: participação, compreensão, leitura, escrita, pronúncia e engajamento (Bom, Mediano, Insuficiente); conteúdo completo/incompleto; evolução sim/não com descrição; observações; sugestões.
- Sugestões aparecem na próxima aula do aluno. Cancelada ou falta não é avaliada; sem avaliação não é insuficiente; sem relatório duplicado.

### 5B: análise individual
- Aba Análise: histórico, frequência, faltas, gráficos por período, com quantidade de avaliações.
- Níveis atuais editáveis de fala, compreensão, leitura e escrita (Básico, Intermediário, Avançado), separados das notas por aula. Depende da 5A.

### 5C: menu Aulas
- **Preparar aula** nos detalhes, no perfil e no menu Aulas; um planejamento por ocorrência. Só conclui com link ou recurso anexado.
- Quadro: Planejamento pendente, Planejamento concluído, Aula concluída, Aula cancelada, Aula reagendada; transições automáticas e ordem por data. O plano antigo é preservado e a nova ocorrência tem o seu.
- [Referência visual](assets/ref-menu-aulas.png).

### 5D: tarefas e lembretes
- Tarefas manuais (título, descrição, data, prazo, categoria, estado; aluno ou aula opcional), sem confundir com as automáticas.
- Antecedência configurável do lembrete de preparação (3 dias é o exemplo); geração idempotente.

### 5E: temporizador
- Menu próprio; sugere a aula atual ou a próxima; início manual; pausar, retomar, reiniciar, encerrar.
- Aviso 10 min antes e no fim, alertas personalizados, cálculo por timestamps, sem duplicar alertas e sem concluir a aula sozinho.

### 5F: financeiro
- Previsão, recebimentos, faturáveis e não faturáveis, resumos. Definir as regras de cobrança antes de codificar.

### 6: persistência e acesso
- Supabase, migrações, autenticação de uma professora, RLS, perfil (nome, foto, credenciais), backup e migração dos mocks.

### 7: planos de aula e DOCX
- Modelos, geração, download e histórico, ligados à ocorrência; depende do planejamento da 5C.

### 8: PWA e notificações avançadas
- PWA e instalação como aplicativo.
- Service Worker e Push API.
- Notificações do Windows e em segundo plano.
- Automações e notificações avançadas.

### 9: QA e lançamento
- Auditoria funcional completa.
- Testes em desktop e mobile e de acessibilidade.
- Segurança, desempenho e permissões.
- Backup, recuperação e implantação em produção.

## Decisões pendentes (Documento-Mestre, seção 10)
Cobrança de faltas e cancelamentos; repetição de tarefas; escopo dos alertas do timer e alertas vencidos durante a pausa; conteúdo mínimo do planejamento; modelos DOCX; antecedência inicial do lembrete; provedor de IA; modelos de generalização e comercial.

## Futuro (não implementar agora)
- Planners configuráveis para outras disciplinas, como teclado.
- Plataforma multiusuário com contas, assinaturas e pagamentos.
- Agente de IA opcional e personalizável.
- Temas avançados inspirados no Notion.
