# Roteiro

Uma etapa por vez, só quando pedida. Toda etapa de código termina com lint, typecheck, testes e build sem erros e aprovação antes da próxima. Escopo: [VISAO_E_ROADMAP.md](VISAO_E_ROADMAP.md) e [Documento-Mestre](Teacher_Planner_Documento_Mestre.md).

| Etapa | Entrega | Estado | Aceite | Não fazer |
|---|---|---|---|---|
| 0 | Documentação | implementada e validada | Documentos revisados | Código |
| 1 | Projeto Vue, tokens, navegação | implementada e validada | 375, 768 e 1440 px; teclado e foco | Banco |
| 2 | Início, tarefas, notificações, calendário (mock) | implementada e validada | Filtro por aluno; estados vazio, erro e carregando | Backend |
| 3 | Alunos, perfil, recorrência, preços (mock) | implementada, em `main` | 4×30 e 2×60 corretos; histórico preservado; conflito bloqueado | DOCX |
| 4A | Estados, faltas, cancelamento, alteração, remoção | implementada e auditada | Motivo obrigatório; tarefas sem duplicar | Push |
| 4B | Reposição e aula perdida | implementada e auditada | Uma reposição ativa; sem nova cobrança | — |
| 4C | Aulas avulsas, duplo clique | implementada; **revisão pendente** | Conflito bloqueado; valor congelado | — |
| 4D | Arquivamento e restauração | implementada; testes, lint, typecheck e build aprovados (usuária); **validação manual pendente** | Histórico preservado; nada retroativo | — |
| 4E | Detalhes da aula em linhas, 15–120 min, modo escuro | implementada e validada tecnicamente; revisão da responsável pendente | Novas durações sem quebrar o histórico; contraste AA nos dois temas | Mudar regras de negócio não pedidas |
| 5A | Avaliações por aula e sugestões | implementada e validada tecnicamente; revisão da responsável pendente | Sugestões na próxima aula; sem avaliação não conta como nota | Gráficos |
| 5B | Análise individual e gráficos | implementada e validada tecnicamente; revisão da responsável pendente | Só dados registrados | — |
| 5C | Menu Aulas, planejamento, quadro de 5 colunas (inclui a 5C.1: ocorrências não ministradas, histórico e versões) | concluída e validada tecnicamente (próxima: 5D); revisão da responsável pendente | Cinco colunas com transições automáticas; um plano por ocorrência | DOCX |
| 5D | Tarefas personalizadas e lembretes | planejada | Sem duplicar tarefa | — |
| 5E | Temporizador e avisos | planejada | Alertas únicos; não conclui a aula | — |
| 5F | Financeiro: resumo, cobranças, pagamentos, políticas, previsão | implementada e testada; revisão da responsável pendente | Três valores separados; uma cobrança por ocorrência; nada é apagado | Cobrança online, fiscal, despesas |
| 6 | Supabase, persistência, autenticação, perfil | planejada | Outro usuário não lê nada; constraints testadas | Multiusuário |
| 7 | Planos de aula e DOCX | planejada | Só os campos previstos mudam; abre no Word | Alterar o modelo original |
| 8 | PWA e instalação, Service Worker, Push API, notificações do Windows e em segundo plano, automações | planejada | Instalável; notificações e rotinas sem duplicar | Prometer push sem a infraestrutura |
| 9 | QA e lançamento: auditoria funcional, desktop/mobile, acessibilidade, segurança, desempenho, permissões, backup, recuperação, produção | planejada | Checklist, restauração de backup e implantação verificados | Declarar pronto sem testar |

Numeração anterior a 28/12/2026 (usada no histórico): Etapa 5 = relatórios, análise e financeiro (agora 5A, 5B, 5F); as Etapas 8 (automações e PWA) e 9 (QA e lançamento) seguem separadas.
