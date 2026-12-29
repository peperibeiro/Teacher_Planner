# Teacher Planner — contexto curto (5C.1)

Planner de uma professora de inglês (Livia). Vue 3, TypeScript, Pinia, Vitest. Dados em memória.
Branch `etapa-05-5c1`, a partir de `db10b16` (5C). `main` não foi alterada; nada publicado.
Regras de negócio e estado completo: [docs/CONTEXTO_COMPLETO.md](docs/CONTEXTO_COMPLETO.md).

## Alterações da 5C.1
- Faltas do aluno e ausências da professora saíram do quadro para "Ocorrências não ministradas" (filtro e contagem).
- "Histórico de planejamentos": planos de aulas retiradas por pausa, programação/cadastro, arquivamento ou remoção manual, com data original e motivo. Só consulta.
- Versões anteriores de cada plano, com data e hora; salvar sem mudar não cria versão. Sem restauração.
- Código: `src/domain/lessonPlan.ts` (`syncRetirement`, `notTaughtLessons`), `src/stores/data.ts`, `src/features/lessons/`.

## Resultados
- Vitest: 1032 testes aprovados (57 arquivos). ESLint, typecheck e build sem erros.
- Chromium: 1440 px (claro) e 375 px (escuro), sem erros nem rolagem horizontal da página.
- Pendente: revisão da responsável, leitor de tela e celular real.

Próxima etapa: 5D (só a pedido).
