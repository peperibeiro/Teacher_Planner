# Instruções permanentes

Antes de qualquer etapa, ler `docs/`. Projeto: gestão de aulas de inglês EAD para uma professora (Vue 3 + TypeScript + Supabase). Interface em pt-BR; fuso America/Sao_Paulo.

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
- Chave secreta nunca no frontend; RLS em toda tabela; migrations versionadas, sem editar as já aplicadas.

## Regras que não podem quebrar
Cancelada permanece no histórico; reposição não cobra de novo; tarefas não duplicam; preço da aula fica congelado; previsão não é dinheiro recebido; gráficos só com avaliações registradas; modelo DOCX original intocado.

## Ao terminar
1. Rodar typecheck, testes e build; relatar o resultado real, inclusive falhas.
2. Listar arquivos alterados e pendências.
3. Registrar decisões em `docs/DECISIONS.md` (data, decisão, motivo) e atualizar a especificação afetada.
