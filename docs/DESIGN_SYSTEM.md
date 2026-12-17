# Sistema de design

## Direção
Um caderno de planejamento calmo: **desktop** guiado pelo painel verde (sidebar escura, fundo claro, cartões brancos, título serifado); **calendário e tarefas** com a leveza azul do Wordly (linhas finas, eventos e tarefas lado a lado); **celular** guiado pelo app lavanda (cartões pastel, cantos amplos, barra inferior).
O elemento de identidade é a **cor do aluno**, que atravessa calendário, planner, tarefas e perfil. O restante fica discreto.

Não copiar logos, personagens (inclusive Snoopy/Peanuts), ilustrações ou textos das referências. Ilustrações, se houver: livro, lápis, caderno e balão de fala originais, só em estados vazios e na saudação.

## Cores
| Token | Valor | Uso |
|---|---|---|
| `--bg` | #F5F8F6 | fundo |
| `--surface` | #FFFFFF | cartões |
| `--sidebar` | #28665E | navegação desktop (texto branco, 6,7:1) |
| `--primary` | #33756A | botões (texto branco, 5,4:1) |
| `--accent` | #438F82 | bordas ativas e gráficos; não usar com texto pequeno branco |
| `--mint` | #D9EFE8 | seleção e etiquetas |
| `--text` | #243F3B | texto (10,6:1) |
| `--text-muted` | #5A6B66 | texto secundário (5,3:1) |
| `--border` | #E1E9E5 | divisórias decorativas |
| `--lavender` / `--sky` / `--rose` | #E9E3FA / #DFEDF6 / #F8E1E9 | cartões secundários |

O #71827D sugerido antes foi escurecido porque não alcança 4,5:1 no fundo claro. Contornos de campos usam `--accent` (3:1 ou mais sobre branco).

**Cores de aluno:** paleta controlada de 8 chaves (teal, azul, violeta, rosa, coral, âmbar, oliva, ardósia), cada uma com tom forte (faixa, ponto) e tom suave (fundo). Sempre junto do nome ou iniciais.

**Estados:** ícone + texto, nunca só cor. Reposição: ícone de retorno e rótulo. Cancelada: borda tracejada e nome riscado.

## Tipografia
- Títulos: DM Serif Display, fallback Georgia.
- Interface: Inter, fallback system-ui; números tabulares em valores e horários.
- Escala: 12, 14, 16, 20, 24, 32 px. Corpo 16; 12 só em metadados. Campos com 16 px no celular.

## Espaço e forma
- Base 4 px: 4, 8, 12, 16, 24, 32, 48.
- Raios: 8 (campos), 16 (cartões), 24 (cartões mobile), pílula (filtros e barra inferior).
- Sombra só em elementos flutuantes; cartões usam borda.

## Componentes
Sidebar recolhível, barra inferior, cabeçalho, cartão-resumo, calendário mensal, grade semanal, agenda diária, bloco de aula, item de tarefa, etiqueta de estado, seletor de cor, campo, diálogo (painel inferior no celular), abas, tabela (cartões no celular), gráfico, aviso temporário, estado vazio, esqueleto de carregamento.

## Responsividade
| Largura | Layout |
|---|---|
| < 768 px | 1 coluna, barra inferior, agenda diária, calendário com pontos e lista do dia |
| 768–1199 px | sidebar recolhida, cartões em 2 colunas |
| ≥ 1200 px | sidebar fixa, calendário e painel de tarefas lado a lado |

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
