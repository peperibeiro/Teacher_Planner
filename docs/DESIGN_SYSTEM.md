# Sistema de design

## Direção
Um caderno de planejamento claro, delicado e organizado, em **cores pastel**. A referência de paleta é a imagem "Referencia app 3" (`references/ui/`): fundo quase branco, cartões em lavanda, azul, menta e rosa, e roxo/lilás como cor de ação. Substitui a direção anterior em verde-petróleo (decisão de 2026-12-17).
- **Desktop:** sidebar clara (superfície branca, item ativo em lavanda), cartões com sombra suave e cantos amplos.
- **Celular:** cartões pastel, cantos de 24 px e barra inferior carvão em pílula, item ativo em roxo.
- O elemento de identidade é a **cor do aluno**, que atravessa calendário mensal, planner, lista de aulas e perfil. O restante fica discreto; a interface nunca vira uma cor única.

Não copiar logos, personagens, ilustrações ou textos das referências. Ilustrações, se houver: livro, lápis, caderno e balão de fala originais, só em estados vazios.

## Cores
Todas vivem em `src/styles/tokens.css`; componentes usam apenas tokens.

| Token | Valor | Uso |
|---|---|---|
| `--bg` | #F6F7FB | fundo |
| `--surface` | #FFFFFF | cartões, sidebar |
| `--surface-muted` | #F0F0F8 | células, faixas e listas dentro de cartões |
| `--primary` | #6B5BD2 | botões e seleção com texto branco (5,2:1) |
| `--primary-strong` | #5B4BC4 | hover; texto lilás sobre lavanda (5,1:1) |
| `--primary-soft` | #8B7BE7 | indicadores, anéis, hoje; **sem texto** (3,5:1 com branco) |
| `--lavender` / `--sky` / `--mint` / `--rose` | #E9E2F6 / #C9D8EF / #D8ECE8 / #F6DDE8 | cartões, etiquetas, seleção |
| `--text` | #272633 | texto (13,9:1 no fundo) |
| `--text-muted` | #57546C | texto secundário (≥ 5,0:1 em todos os pastéis) |
| `--nav-dark` | #2B2A36 | barra inferior do celular |
| `--border` | #E8E7F1 | divisórias decorativas |
| `--field-border` | #7C789A | contorno de campos (4,2:1 sobre branco) |

O roxo da referência (#8B7BE7) não atinge 4,5:1 com texto branco; por isso botões usam `--primary` e o tom original fica em elementos sem texto.

**Cores de aluno:** oito chaves (violet, blue, teal, rose, coral, amber, olive, slate), cada uma com `--student-<chave>-strong` (faixa, ponto, anel) e `--student-<chave>-soft` (fundo). Tons pastel, mas distinguíveis. **Preparação inicial:** a distinção entre as oito, inclusive para daltonismo, será validada na Etapa 3 com alunos reais. Cor nunca aparece sozinha: sempre junto do nome ou das iniciais.

**Estados:** ícone + texto, nunca só cor. Reposição: ícone de retorno e rótulo. Cancelada: borda tracejada e nome riscado.

## Tipografia
- Títulos: DM Serif Display, fallback Georgia.
- Interface: Inter, fallback system-ui; números tabulares em valores e horários.
- Escala: 12, 14, 16, 20, 24, 32 px. Corpo 16; 12 só em metadados. Campos com 16 px no celular.

## Espaço e forma
- Base 4 px: 4, 8, 12, 16, 24, 32, 48.
- Raios: 10 (campos e células), 18 (cartões), 24 (cartões mobile), pílula (botões, filtros e barra inferior).
- Cartões usam sombra suave (`--shadow`) e quase nenhuma borda; bordas só como divisórias finas e em campos.

## Componentes
Sidebar recolhível, barra inferior, cabeçalho, cartão-resumo, calendário mensal (`MonthCalendar`), planner semanal (`WeekPlanner`, com a seção "Aulas de hoje" integrada), agenda diária, bloco de aula, gaveta de detalhes da aula, item de tarefa, etiqueta de estado, seletor de cor, campo, diálogo (painel inferior no celular), abas, tabela (cartões no celular), gráfico, aviso temporário, estado vazio, esqueleto de carregamento.

## Responsividade
| Largura | Layout |
|---|---|
| < 768 px | 1 coluna, barra inferior; calendário com pontos coloridos; planner com faixa dos 7 dias e agenda vertical do dia selecionado |
| 768–1023 px | sidebar recolhida; calendário com pontos; planner como no celular |
| ≥ 1024 px | calendário com etiquetas de aula; planner com 7 colunas, cabeçalho fixo e rolagem vertical própria |
| ≥ 1200 px | sidebar fixa |

Respeitar áreas seguras do aparelho.

## Acessibilidade
- Meta WCAG 2.2 AA; alvos de toque de 44 px.
- Tudo operável por teclado; foco visível; link "pular para o conteúdo".
- Calendário: setas movem o dia, Enter abre; cada célula anuncia data e aulas.
- Planner: lista linear equivalente para leitor de tela.
- Diálogos prendem e devolvem o foco, fecham com Esc.
- `prefers-reduced-motion` respeitado.

## Vazio, erro e carregamento
| Situação | Exemplo |
|---|---|
| Sem alunos | "Cadastre seu primeiro aluno" + botão |
| Dia sem aulas | "Nenhuma aula neste dia" |
| Sem relatórios | "Os gráficos aparecem após a primeira avaliação" |
| Falha ao carregar | o que falhou + "Tentar novamente" |
| Falha ao salvar | manter o que foi digitado |
| Carregando | esqueletos no formato do conteúdo |

## Acréscimos da Etapa 2
- **Etiquetas de tarefa:** Pendente (azul), Urgente (rosa, com faixa lateral rosa no item), Concluída (menta) e Cancelada (neutra, título riscado). Sempre texto, nunca só cor.
- **Notificações:** itens novos têm fundo branco e faixa lilás; os visualizados ficam em tom suave.
- **Estados:** `ErrorState` (alerta, botão "Tentar novamente"), `EmptyState` e `LoadingState` são reunidos em `DataState`.
- **Drawers:** Esc fecha mesmo que o foco se perca; Tab fica preso no painel; o foco volta ao elemento que abriu.
- **Calendário:** alternador Mensal, Semanal e Diária; o planner no modo dia usa uma única coluna em qualquer largura.
