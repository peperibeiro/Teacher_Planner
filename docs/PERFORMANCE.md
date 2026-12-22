# Desempenho do calendário mensal (Etapa 2, revisão)

## Resumo
- **Causa comprovada:** `lessonsOnDay()` filtrava as **157 aulas** dos mocks para cada célula do mês, várias vezes por célula (pontos, rótulos, aria-label), e cada comparação de `isSameDay` criava dois `TZDate`. Um único clique criava cerca de **700 mil** objetos `Date`.
- **Evidência:** no perfil de CPU de um clique em um dia (build sem minificação, 1440 px), `lessonsOnDay` somou **92%** do tempo de uma amostra; a criação de `TZDate` (`TZDateMini`, `adjustToSystemTZ`, `setTime`, `tzOffset`) somou cerca de 84% do tempo próprio em outra. O profiler do Chromium acrescenta custo próprio, então use as porcentagens como proporção, não como tempo real.
- **Resultado:** seleção de dia, troca de mês e navegação entre páginas passaram de 691–783 ms para 22–29 ms (tabela abaixo).
- **Correção:** índice de aulas por dia (`Map<AAAA-MM-DD, Lesson[]>`), chave de dia por `Intl.DateTimeFormat` com fuso `America/Sao_Paulo` (sem criar `TZDate`) e modelos de células e blocos calculados uma vez por mudança de dados.

## Método
Build de produção servida por `vite preview`, Chromium headless via Playwright, mocks existentes (157 aulas, de 22/10/2026 a 19/02/2027, e 19 tarefas), fuso `America/Sao_Paulo`, sem limitação de CPU. Antes: mediana de 3 repetições; depois: mediana de 5. Ferramentas em `tools/perf/` (Python + Playwright; fora do `package.json` e do build).

**Tempos e contagens vêm de execuções separadas.** Contar objetos `Date` exige um `Proxy` no construtor, que torna cada criação de `Date` muito mais lenta. Uma versão anterior deste relatório media o tempo com esse contador ligado e por isso **superestimou os tempos de "antes"** (1,3–2,7 s). Os tempos abaixo vêm de execuções sem instrumentação (`NOCOUNT=1`); as contagens de `Date`, de execuções com o contador.

**O que "ms até o próximo quadro" mede.** O cronômetro (`performance.now()`) começa imediatamente antes de `element.click()`. O clique e a atualização do Vue (microtarefas) rodam antes de qualquer quadro; depois a medição espera dois `requestAnimationFrame` encadeados e para no segundo. O resultado é, portanto, *trabalho de JavaScript e renderização* + *tempo até o segundo callback de quadro*. Mesmo sem trabalho nenhum o resultado não é zero nem 33 ms fixos: o primeiro callback dispara no próximo quadro, entre 0 e um intervalo de quadro depois do clique (a fase do clique dentro do quadro é aleatória), e o segundo, um intervalo depois. Supondo 60 Hz (16,7 ms por quadro; não verifiquei a taxa do Chromium sem tela), o mínimo fica entre cerca de 16,7 e 33,3 ms, em média perto de 25 ms. Os valores "depois" das seleções e trocas de mês (cerca de 26–29 ms) estão nessa faixa: o trabalho coube dentro de um quadro. A versão anterior deste texto dizia que cerca de 33 ms era um "piso"; isso estava errado.

**Navegação Início ⇄ Calendário.** O cronômetro só para quando a URL esperada **e** um elemento exclusivo da nova rota existem (`.modes` no Calendário, `#tasks-title` na Home; `.month .cell` existe nas duas e não é usado), observados por `MutationObserver`, seguidos de dois quadros para incluir a pintura. O script aborta se o elemento já existia antes do clique. Seleção de dia e troca de mês também verificam o resultado (célula selecionada e título do mês).

### Milissegundos até o próximo quadro (antes → depois)
| Interação | 375x812 | 768x1024 | 1440x900 |
|---|---|---|---|
| Montagem inicial da Home | 959 → 152 | 949 → 140 | 979 → 164 |
| Selecionar um dia (Home) | 743 → 26 | 774 → 28 | 783 → 27 |
| Trocar de mês (Home) | 706 → 27 | 692 → 28 | 710 → 27 |
| Montagem inicial do Calendário | 875 → 126 | 879 → 114 | 988 → 126 |
| Selecionar um dia (Calendário) | 723 → 28 | 702 → 29 | 719 → 28 |
| Trocar de mês (Calendário) | 691 → 27 | 693 → 29 | 708 → 28 |
| Navegar Início ⇄ Calendário | 726 → 23 | 758 → 28 | 740 → 22 |

### Onde estava o custo (1440 px)
| Interação | Date criados, 1440 px (antes → depois) | Layout + estilo, ms, 1440 px (antes → depois) |
|---|---|---|
| Montagem inicial da Home | 785.156 → 8.144 | 29 → 29 |
| Selecionar um dia (Home) | 745.519 → 465 | 2 → 2 |
| Trocar de mês (Home) | 711.113 → 683 | 3 → 3 |
| Montagem inicial do Calendário | 721.809 → 7.323 | 22 → 15 |
| Selecionar um dia (Calendário) | 714.844 → 58 | 1 → 1 |
| Trocar de mês (Calendário) | 711.113 → 683 | 2 → 2 |
| Navegar Início ⇄ Calendário | 715.300 → 814 | 4 → 4 |

Layout e estilo ficaram abaixo de 10 ms nas seleções, trocas de mês e navegações, antes e depois; na montagem inicial somaram 29 ms antes e 29 ms depois (Home). Não medi a pintura separadamente.

### CPU 4× mais lenta (só depois da correção, 3 repetições, 375 e 1440 px)
Selecionar dia 27–64 ms, trocar de mês 31–51 ms, navegar entre páginas 84–102 ms, montagem inicial 482–584 ms. Não medi o "antes" nessa condição.

## Gargalos descartados
- **Layout e pintura:** ver acima.
- **Montagem e desmontagem na troca de página:** a navegação custava o mesmo que uma renderização do mês (o mesmo `lessonsOnDay` dominava) e depois da correção ficou em 22–28 ms. Por isso **não** usei `KeepAlive` nem cache de componentes.
- **Reatividade do Vue:** o perfil mostra `flushJobs` dominado por `lessonsOnDay`; não encontrei atualização em cascata que justificasse outra mudança. A seleção ainda re-renderiza as células, mas agora o custo é comparar strings.
- **Planner semanal:** respondia por cerca de 4% do tempo antes (chamadas de `lessonsOnDay`); recebeu os mesmos modelos pré-calculados.

## Varredura de `lessonsOnDay` em `src/`
Nenhum arquivo `.vue` o chama. Restam apenas a definição (`domain/calendar.ts`, agora marcada como O(n), só para uso fora de renderização) e testes de equivalência. Um teste (`lessonIndex.test.ts`) falha se algum `.vue` voltar a importá-lo. Outros percursos pela lista inteira de aulas executam uma vez por mudança de dados ou ao abrir um drawer, nunca por célula: `filterByStudent` e `indexLessonsByDay` (store da agenda), `summarize` (store de dados) e a busca da aula aberta no `AppShell`.

## Alterações
`domain/time.ts` (`dayKey`), `domain/calendar.ts` (`indexLessonsByDay`, `lessonsForDay`, `isSameDay` e `lessonsOnDay` por chave), `stores/agenda.ts` (índice compartilhado), `stores/data.ts` (`shallowRef`), `MonthCalendar.vue` e `WeekPlanner.vue` (modelos pré-calculados; a semana só é recalculada quando a segunda-feira muda), `HomeView.vue`, `CalendarView.vue` e testes. Não mudaram: paleta, layout, tipografia, funcionalidades, regras de negócio, 48 intervalos, precisão do fuso.

## `shallowRef` e imutabilidade
As listas da store de dados (`students`, `lessons`, `tasks`, `notifications`) são `shallowRef`: só **substituir a lista inteira** dispara reatividade. Alterar um elemento por dentro (`lessons[0].status = 'completed'`, `tasks.push(...)`) **não** atualiza a interface nem o índice por dia. Sempre criar uma nova lista (`lessons.value = lessons.value.map(...)`), como `completeTask` já faz. O teste `lessonIndex.test.ts` documenta esse contrato.

## Limites da medição
Chromium headless em um contêiner, não no seu aparelho. Os números absolutos variam; a ordem de grandeza e a causa não. Medições absolutas ficam em `tools/perf/`; os testes automatizados não dependem de tempo.

## Regras para o futuro
Ver `CLAUDE.md`.
