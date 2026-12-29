# Instruções permanentes

Antes de qualquer etapa, ler `CONTEXTO_PARA_IA.md`, `docs/CONTEXTO_COMPLETO.md`, `docs/VISAO_E_ROADMAP.md` e os documentos de `docs/` ligados à tarefa. A referência oficial dos requisitos é [docs/Teacher_Planner_Documento_Mestre.md](docs/Teacher_Planner_Documento_Mestre.md). Projeto: gestão de aulas de inglês EAD para uma professora (Vue 3 + TypeScript; Supabase planejado). Interface em pt-BR; fuso America/Sao_Paulo.

## Escopo
- Executar só a etapa pedida; nunca iniciar a seguinte sozinho.
- Não reescrever o projeto nem arquivos inteiros sem necessidade; fazer mudanças pequenas.
- Não inventar requisitos (cobrança, reposição, reporte externo). Lacuna: propor configuração e perguntar.
- Itens [P] da especificação são propostas; [?] são dúvidas. Não tratar como decididos.

## Visual
- Preservar o visual aprovado (identidade pastel roxo/lilás, revisão de 2026-12-17); mudanças visuais só quando pedidas.
- Seguir os tokens de `DESIGN_SYSTEM.md` (definidos em `src/styles/tokens.css`; sem cores fixas nos componentes). Links de Meet e Drive são individuais por aluno; nunca globais. Não usar personagens, logos ou artes das referências.

## Código
- Composition API com `<script setup>`, TypeScript estrito.
- Regras de negócio em `src/domain/`, com testes.
- Manter Vue. Nova dependência exige justificativa.
- Listas da store com fonte única e visão derivada: `allLessons`, `allTasks` e `allNotifications` são graváveis (substituir a lista inteira); `lessons`, `tasks` e `notifications` são visões somente leitura. As telas leem as visões; recorrência e regras de ação recebem as listas completas.
- Aluno arquivado (4D) tem `Student.archive` (o `status` não muda): não recebe agendamento nem recorrência. Geração de aulas usa `blockedPeriods` (pausas + períodos arquivados), nunca só `pauses`.
- Aula removida da agenda (4A.4) fica em `allLessons` com `agendaRemoval` e **não** aparece em `lessons`: não é cancelamento nem falta, não bloqueia horário e a recorrência não a recria.
- Chave secreta nunca no frontend; RLS em toda tabela; migrations versionadas, sem editar as já aplicadas.

## Regras que não podem quebrar
Duração: 15, 30, 45, 60, 75, 90, 105 ou 120 min; registros históricos com outras durações são preservados; cancelada permanece no histórico; reposição não cobra de novo; tarefas não duplicam; preço da aula fica congelado (`Lesson.priceCents`; cálculos nunca usam o valor atual do aluno); aula recorrente ou reposição cancelada protege aluno + data + início contra recriação; aula avulsa cancelada ou removida não reserva horário; previsão não é dinheiro recebido; gráficos só com avaliações registradas; modelo DOCX original intocado.

## Ao terminar
1. Rodar typecheck, testes e build; relatar o resultado real, inclusive falhas.
2. Listar arquivos alterados e pendências.
3. Registrar decisões em `docs/DECISIONS.md` (data, decisão, motivo) e atualizar a especificação afetada.

## Restrições permanentes de custo e infraestrutura
**Orçamento mensal pretendido: US$ 0.** Vale para todas as etapas.
- Nenhuma IA ou pessoa contrata serviço, plano, API ou dependência paga, faz upgrade de plano ou migração paga sem **aprovação expressa** da responsável pelo projeto.
- Respeitar as cotas e os termos de uso dos planos gratuitos; não ultrapassar cotas nem criar processamento ou armazenamento redundantes.
- Preservar dados e históricos: nada de remoção em massa, e toda mudança de estrutura com migration reversível.
- Supabase Free é o backend planejado (Etapa 6). Não criar nem conectar o projeto antes da etapa.
- A hospedagem atual (Vercel) e qualquer alternativa só mudam com autorização.
- Alertas de consumo em 70%, 85% e 95% das cotas estão previstos para o futuro (não implementados).

## Fuso, tarefas e entrega
- Datas e horas sempre em `America/Sao_Paulo` pelas funções de `src/domain/time.ts` (`toSP`, `nowSP`, `spDate`); nunca `new Date()` solto nem `getHours()` do navegador em regra de negócio.
- Estado de tarefa: `pending`, `done`, `cancelled`. **Urgência é calculada pelo prazo** (`domain/tasks.ts`), nunca armazenada como estado.
- Regras por tipo em `docs/PRODUCT_SPEC.md` (3.5). "Resolver cancelamento" já segue a regra real; a conclusão manual das demais ainda é simplificada (planejamento e relatório não existem).
- Alterações vão em branch própria e pull request; não commitar direto na `main`.

## Desempenho
- Consulta de aulas por dia **sempre** pelo índice (`indexLessonsByDay` / `lessonsForDay`, chave `dayKey` AAAA-MM-DD de São Paulo). Nunca filtrar a lista inteira por célula ou por dia dentro de templates.
- Não criar `TZDate` (nem chamar `toSP`) em laços de renderização; para comparar dias use `dayKey`. Dados derivados que não dependem da seleção ficam em `computed` próprios.
- Só usar `KeepAlive` ou cache se o profiling mostrar ganho (ver `docs/PERFORMANCE.md` e `tools/perf/`).
- As listas de `stores/data.ts` (`students`, `lessons`, `tasks`, `notifications`) são `shallowRef`: **atualizar sempre substituindo a lista inteira** (`tasks.value = tasks.value.map(...)`). Mudar um elemento por dentro ou usar `push` não atualiza a interface nem o índice por dia.
- `lessonsOnDay` é O(n) e não pode aparecer em `.vue` (há um teste que falha se aparecer).
