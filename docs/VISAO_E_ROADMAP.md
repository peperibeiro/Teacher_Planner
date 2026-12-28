# Visão e roadmap

Referência central do produto. Atualizada em 28/12/2026 sobre `f0b5db7` (branch `etapa-04-05-4d`).

> **Fonte ausente:** o `Teacher_Planner_Documento_Mestre.md`, fonte oficial dos requisitos, **não estava disponível** nesta sincronização. O roteiro abaixo vem do enunciado da responsável e da documentação existente. O que depende do Documento-Mestre está marcado como **a detalhar** e não deve ser inventado. Quando ele for fornecido, prevalece sobre este arquivo.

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

## Estado atual (etapas 0–4D)
| Etapa | Entrega | Implementado | Validação |
|---|---|---|---|
| 0 | Documentação | sim | concluída |
| 1 | Projeto Vue, identidade, navegação | sim | revisada em 17/12 |
| 2 | Início, calendário, tarefas, notificações (mock) | sim | concluída |
| 3 | Alunos, perfil, recorrência, preços | sim | em `main` (`v0.3.0-alpha.1`); sem registro de QA com leitor de tela ou celular real |
| 4A | Conclusão, faltas, cancelamento, alteração individual, remoção com desfazer | sim | auditada e corrigida (853 testes, lint, typecheck e build registrados) |
| 4B | Reposição e aula perdida | sim | auditada junto da 4A |
| 4C | Aulas avulsas e duplo clique (4C.1, 4C.2) | sim | **PENDENTE:** revisão da responsável; na 4C.2 a suíte completa não foi repetida e não houve conferência visual |
| 4D | Arquivar e restaurar alunos (4D.1) | sim | **PENDENTE:** 4D.1 aprovado funcionalmente nas regras, mas sem Vitest, ESLint, `vue-tsc`, build oficial nem **validação manual confirmada pela usuária** |

Nesta sincronização nenhum teste foi executado. Os resultados acima são os registrados em [HISTORICO.md](HISTORICO.md).

**Só marcar a validação manual do 4D como concluída após confirmação da usuária.**

Ainda não existem: persistência, login, avaliações, análise, menu Aulas, tarefas personalizadas, temporizador, financeiro (a tela é provisória), configurações (tela provisória), DOCX, PWA e modo escuro.

## Roadmap oficial (PLANEJADO)
Uma etapa por vez, só quando pedida.

### 4E: refinamento visual
- Refinar os detalhes da aula, com botões compactos inspirados na referência enviada pela responsável.
- Duração de **15 em 15 minutos, de 15 a 120**. Até a 4E ser implementada, vale a regra atual (30 a 480, de 30 em 30).
- Modo escuro.
- **A detalhar:** a imagem de referência (não está no repositório); o destino de aulas e programações existentes com mais de 120 min; como o planner de blocos de 30 min mostra 15 min; se o tema segue o sistema, é escolhido na interface ou ambos.

### 5A: avaliações pedagógicas
- Avaliação individual por aula, observações, evolução e sugestões para a próxima aula.
- Regras já registradas em `PRODUCT_SPEC.md` 3.8.

### 5B: análise individual
- Níveis de fala, compreensão, leitura e escrita; frequência, métricas e gráficos.
- Gráficos só com avaliações registradas (`PRODUCT_SPEC.md` 3.9).
- **A detalhar:** escala dos níveis e como se relacionam com os critérios de 3.8.

### 5C: menu Aulas
- Novo menu Aulas, planejamento individual por ocorrência e quadro de cinco colunas.
- **A detalhar:** os nomes e as regras das cinco colunas estão apenas no Documento-Mestre.

### 5D: tarefas e lembretes
- Tarefas personalizadas e lembretes configuráveis de preparação.
- **A detalhar:** convivência com o prazo automático atual de preparação (início − 3 dias).

### 5E: temporizador
- Temporizador de aula, alertas de término e avisos personalizados.
- **A detalhar:** comportamento com a aba em segundo plano ou fechada.

### 5F: financeiro
- Controle financeiro. Regras registradas em `PRODUCT_SPEC.md` 3.6 (previsto, faturável, recebido).
- **A detalhar:** o que é cobrável em cancelamento, falta e aula perdida.

### 6: persistência e acesso
- Supabase, persistência, autenticação e perfil protegido da professora. RLS em todas as tabelas.

### 7: planos de aula
- Planos de aula e documentos DOCX, preservando o modelo original.

### 8: lançamento
- PWA, notificações avançadas, segurança, QA e lançamento.

## Futuro (não implementar agora)
- Planners configuráveis para outras disciplinas, como teclado.
- Plataforma multiusuário com contas, assinaturas e pagamentos.
- Agente de IA opcional e personalizável.
- Temas avançados inspirados no Notion.
