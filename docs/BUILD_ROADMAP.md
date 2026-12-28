# Roteiro

Uma etapa por vez. Toda etapa de código termina com typecheck, testes e build sem erros, e aprovação antes da próxima.

| Etapa | Entrega | Depende de | Aceite | Não fazer |
|---|---|---|---|---|
| 0 | Documentação | — | Documentos revisados | Código |
| 1 | Projeto Vue, tokens, layouts, navegação (**implementada e revisada em 2026-12-17**: identidade pastel, @lucide/vue, calendário mensal e planner semanal com "Aulas de hoje" na Home, links por aluno) | 0 | Funciona em 375, 768 e 1440 px; teclado e foco | Banco |
| 2 | (**concluída**) Início: painel de tarefas e notificações; tela Calendário (mês, semana, dia, filtro por aluno); estados vazio/erro/carregando (mock). Mês e planner da Home já entregues na revisão da Etapa 1 | 1 | Tarefas e notificações na Home; filtro por aluno; estados vazio/erro/carregando; visual aprovado | Backend |
| 3 | (**concluída**) Alunos, perfil, recorrência (mock) | 2 | 4×30 e 2×60 corretos; editar não altera histórico; conflito bloqueado | DOCX |
| 4 | (**em andamento**: Blocos 4A e 4B concluídos; 4C (aulas avulsas e duplo clique no calendário) implementado e testado, aguardando revisão; 4D (arquivamento e restauração de alunos) implementado, aguardando validação completa e revisão; 5A é o próximo bloco) Estados, reposição, faltas, tarefas (mock) | 3 | Testes: sem duplicar tarefa; uma reposição ativa; motivo obrigatório | Push |
| 5 | Relatório, análise, financeiro (mock) | 4 | Sugestões na próxima aula; sem nota para não avaliado; reposição não cobra; três valores separados | Dados reais |
| 6 | Auth, banco, RLS, persistência | 5 | Outro usuário não lê nada; constraints testadas | Mudar visual sem motivo |
| 7 | DOCX e Storage | 6; dúvida dos modelos | Diff só nos seis campos; abre no Word; download autenticado | Alterar conteúdo fixo |
| 8 | Cron, PWA, notificações | 6 | Rodar duas vezes não duplica | Depender de timers do navegador |
| 9 | Testes E2E, acessibilidade, segurança, deploy | 1–8 | Fluxos da especificação passam; checklist e backup verificados | Declarar pronto sem testar |

Notificações da Etapa 8: canal (no app ou push) a definir nela; e-mail não foi pedido.
