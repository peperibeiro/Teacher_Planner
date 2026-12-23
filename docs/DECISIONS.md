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
| 2026-12-21 | Fuso `America/Sao_Paulo` centralizado em `domain/time.ts` com `@date-fns/tz` 1.5 (TZDate); todas as funções de calendário convertem a entrada | O navegador pode estar em outro fuso; a alternativa nativa (`Intl`) não cobre soma de dias, semanas e comparação de dias |
| 2026-12-21 | Urgência é derivada do prazo (vencido ou em até 24 h), não é estado; estados continuam pendente, concluída, cancelada | Decisão da professora; janela de 24 h é proposta [P] |
| 2026-12-21 | Concluir qualquer tarefa é só simulação da Etapa 2; regras reais por tipo ficam para as Etapas 4 e 5 | Decisão da professora; registrada em PRODUCT_SPEC 6 |
| 2026-12-21 | Indicadores da Home derivados dos dados (`domain/summary.ts`); removidos `pendingTasks: 4` e `forecast: 3240` | Evitar números independentes dos dados |
| 2026-12-21 | Removido o arquivo `e etapa 1 home and planner` da raiz (saída de `git diff --stat` colada por engano) | Artefato acidental sem conteúdo do projeto |
| 2026-12-21 | Dados, tarefas e notificações num store Pinia (`stores/data.ts`) e seleção/filtro em `stores/agenda.ts`; drawers de aula e tarefa no `AppShell` | Home e Calendário compartilham dados e drawers sem duplicar estado |
| 2026-12-21 | Criado `ErrorState` e `DataState` | O estado de erro era necessário para a futura integração com banco; sem atrasos ou erros artificiais |
| 2026-12-21 | `BaseDrawer` passou a ouvir o teclado no documento | Esc não fechava o painel quando o botão focado saía da lista (achado no teste em navegador) |
| 2026-12-21 | Restrição permanente de custo: orçamento mensal de US$ 0, Supabase Free, sem planos, APIs ou dependências pagas sem aprovação expressa; alertas de 70%, 85% e 95% previstos | Regra do projeto; ver CLAUDE.md e TECHNICAL_ARCHITECTURE |
| 2026-12-21 | Vercel Hobby é restrito a uso pessoal e não comercial segundo a documentação oficial; alternativas gratuitas a avaliar (Cloudflare Pages, Netlify Free). Hospedagem inalterada | Uso profissional previsto; migração só com autorização |
| 2026-12-22 | Índice de aulas por dia (`Map<AAAA-MM-DD, Lesson[]>`) e `dayKey` via `Intl.DateTimeFormat` com `America/Sao_Paulo`; modelos de células e blocos pré-calculados | `lessonsOnDay` criava ~700 mil `Date` por clique; ver `docs/PERFORMANCE.md` |
| 2026-12-22 | Sem `KeepAlive` e sem cache de componentes | O profiling não mostrou montagem como gargalo |
| 2026-12-22 | Listas da store em `shallowRef` | Evita proxies por aula e tarefa; as listas já são substituídas por inteiro |
| 2026-12-22 | Corrigida a metodologia de medição: tempos sem instrumentação, contagem de `Date` em execução separada; navegação confirmada por URL e elemento exclusivo da rota; explicação do `requestAnimationFrame` refeita | O contador (`Proxy` em `Date`) inflava os tempos de "antes"; a confirmação anterior usava um seletor presente nas duas páginas |
| 2026-12-22 | Removido o teste com limite absoluto de 250 ms; medições absolutas ficam só em `tools/perf/`; adicionados testes funcionais, uma guarda contra `lessonsOnDay` em `.vue` e o teste do contrato do `shallowRef` | Testes dependentes de tempo são frágeis em máquinas e CI diferentes |
| 2026-12-22 | `shallowRef` exige substituição imutável das listas; documentado em CLAUDE.md e TECHNICAL_ARCHITECTURE | Mutação interna não atualiza a interface |

| 2026-12-22 | Edição de horários: salvar sem mudá-los preserva mudanças pendentes; uma mudança real substitui a programação a partir da vigência escolhida e preserva a anterior até a véspera; aulas protegidas não mudam | Regra da responsável pelo projeto; evita período sem aulas |
| 2026-12-22 | Escurecidos somente os tons fortes `blue`, `teal`, `rose`, `coral`, `amber` e `olive`; `violet`, `slate`, fundos `*-soft` e `--primary` inalterados | Autorização da responsável; critérios: ≥ 3:1 com branco, texto ≥ 4,5:1 nos fundos de aluno e ΔE76 ≥ 15 em visão normal. Há pares próximos em daltonismo, por isso nome ou iniciais continuam obrigatórios para identificar o aluno sem depender de cor |
| 2026-12-22 | Registradas as limitações de distinção em daltonismo, sem alterar outras cores. Pares com ΔE76 abaixo de 15: rose/slate, coral/olive e amber/olive (protanopia); teal/rose, coral/amber, coral/olive e violet/blue (deuteranopia); violet/slate, blue/teal e olive/slate (tritanomalia). Nenhum desses pares tem aprovação registrada | O ajuste reduziu rose/slate de 8,90 para 5,60 e coral/amber ficou abaixo de 15. A cor não pode ser a única identificação do aluno. Tritanopia não foi simulada |
| 2026-12-22 | Calendário mensal abaixo de 1024 px mostra indicadores com iniciais (até 2 por dia, depois "+N") no lugar dos pontos (**substitui** os pontos de 2026-12-17); o `aria-label` do dia lista os nomes, com as canceladas à parte | A cor não pode ser a única identificação |
| 2026-12-22 | Subpáginas de alunos carregadas sob demanda; o item de menu ativo vem de `meta.nav`. Id inexistente mostra "Aluno não encontrado" na própria página, depois do carregamento, sem guard nem redirecionamento | Os dados carregam de forma assíncrona e o projeto não tem página de erro por rota |
| 2026-12-22 | O cartão da listagem mostra os horários em vigor hoje (ou no início, se ainda não começou) e avisa mudança, início, fim, pausa ou retorno com data; o formulário de edição continua usando `openSlots` | Evita apresentar como atual um horário que só vale no futuro |
| 2026-12-22 | Se a data inicial ou final muda no mesmo salvamento de uma mudança de horários, as aulas são reconciliadas desde hoje; a data escolhida continua valendo para os horários | Correção: aulas anteriores à vigência permaneciam fora do novo período |
| 2026-12-22 | Cadastro e edição só salvam a partir de uma prévia; qualquer alteração no formulário descarta a prévia | Salvar apenas o que foi mostrado |
| 2026-12-22 | Depois de salvar, o formulário volta para a listagem de alunos | O perfil ainda é uma tela temporária; rever quando o perfil existir |
| 2026-12-22 | A data da mudança só é perguntada na edição, quando os horários mudaram ou há mudança pendente; "a partir de hoje" não envia data | Mesmos horários sem data preservam a mudança pendente |
| 2026-12-22 | Sair de um formulário de aluno com alterações pede confirmação; fechar ou Esc equivalem a continuar editando; atualizar ou fechar a página usa o aviso nativo | Evitar perda acidental do preenchido |
