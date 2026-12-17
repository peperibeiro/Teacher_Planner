# Decisões

| Data | Decisão | Motivo |
|---|---|---|
| 2026-12-17 | Nome provisório do produto: "Caderno de Aulas" | O logo tipográfico exigia um nome; troca simples em `SideNav.vue` e `index.html` |
| 2026-12-17 | Mantido `lucide-vue-next`, que o npm marca como obsoleto em favor de `@lucide/vue` (**substituída** pela decisão de migração abaixo) | Estava na stack pedida; avaliar a troca antes da Etapa 2 |
| 2026-12-17 | Tokens de contraste do `DESIGN_SYSTEM.md` aplicados (texto secundário #5A6B66, botão #33756A) (**substituídos** pela paleta pastel abaixo) | Atingem 4,5:1 |
| 2026-12-17 | Em 768–1199 px a sidebar fica só com ícones; abaixo de 768 px entra a barra inferior com "Mais" | Previsto no design system |
| 2026-12-17 | Home mostra dados de exemplo, rotulados como tal; "Configurações" exibe campos que ainda não salvam | Demonstrar componentes sem implementar funcionalidades |
| 2026-12-17 | Paleta de 8 cores de aluno criada em `mocks/demo.ts`; contraste dos tons fortes entre si e do anel sobre o fundo suave não foi medido | A paleta definitiva será validada na Etapa 3 |
| 2026-12-17 | Nova identidade visual pastel (roxo/lilás, lavanda, azul, menta, rosa, fundo #F6F7FB) baseada na "Referencia app 3"; substitui o verde-petróleo; cores só em `tokens.css` | Direção visual aprovada na revisão da Etapa 1 |
| 2026-12-17 | Botões usam `--primary` #6B5BD2; o #8B7BE7 da referência fica em indicadores sem texto | #8B7BE7 com texto branco dá 3,45:1, abaixo do mínimo AA de 4,5:1 |
| 2026-12-17 | Sidebar clara no desktop; barra inferior carvão em pílula no celular; títulos seguem em DM Serif Display | Navegação discreta como na referência; sem dependência nova de fonte |
| 2026-12-17 | Cartões com sombra suave e quase sem borda (inverte a regra "cartões usam borda") | Pedido de sombras discretas e menos bordas |
| 2026-12-17 | Home passa a ter calendário mensal em destaque e planner semanal (48 intervalos de 30 min) com a seção "Aulas de hoje" dentro do cartão do planner; data selecionada inicial = hoje | Home como painel de controle da professora |
| 2026-12-17 | Mês e planner da Home entram na Etapa 1 revisada; a Etapa 2 fica com tarefas, notificações, tela Calendário e estados vazio/erro/carregando | Esse trecho da Etapa 2 foi antecipado a pedido |
| 2026-12-17 | No celular e até 1023 px o planner mostra faixa dos 7 dias + agenda vertical do dia; 7 colunas só a partir de 1024 px | Requisito "nunca sete colunas" no celular e sem rolagem horizontal |
| 2026-12-17 | Calendário mensal: pontos coloridos até 1023 px e etiquetas com horário e nome a partir de 1024 px | Nomes ficam cortados em larguras menores |
| 2026-12-17 | Meet e Drive são individuais por aluno (`students.meet_url`, `students.drive_url`); removido o Meet global das Configurações e de `teacher_settings` | O Meet global não corresponde ao funcionamento real das aulas |
| 2026-12-17 | Sem links fictícios: alunos de exemplo não têm Meet/Drive; o detalhe da aula mostra "não cadastrado" e usa `safeLink` (somente https) quando houver | Não implementar links falsos nem globais |
| 2026-12-17 | Não há duração fixa de aula (os 45 min do DOCX são exemplo); blocos têm altura proporcional aos minutos e o horário final é calculado pela duração. Se o cadastro aceita só múltiplos de 30 ou qualquer minuto segue em aberto | Regra de negócio informada na revisão |
| 2026-12-17 | Paleta de 8 cores de aluno migrada para tokens `--student-*` em tons pastel, como preparação; validação de distinção (inclusive daltonismo) fica para a Etapa 3 | Oito cores no mock não comprovam adequação à nova identidade |
| 2026-12-17 | Migração de `lucide-vue-next` para `@lucide/vue` ^1.94.0, sem atualizar outras dependências | O pacote antigo foi descontinuado; peer `vue >= 3.0.1` |
| 2026-12-17 | `README.md` adicionado | Apresentação e instruções de instalação |
| 2026-12-17 | Durações: mínimo de 30 min; 30 e 60 min são configurações previstas; granularidade definitiva (múltiplos de 30 ou qualquer minuto) aguarda aprovação. O resumo semanal do plano é dinâmico (da recorrência), sem sufixo fixo "(4x45min)"; a Etapa 3 depende dessa definição | Evitar decidir a regra pela professora e remover o 45 min fixo do modelo de dados |
