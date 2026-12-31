# Banco (Etapa 6A)

Migrations em `migrations/`, aplicadas em ordem: esquema, invariantes (gatilhos) e RLS. A aplicação Vue ainda **não** usa o banco.

## Aplicar (Windows CMD, na pasta do projeto)

```bat
npx supabase login
npx supabase link --project-ref ijfpljjggvvrtyxtmcih
npx supabase migration list --remote
npx supabase db push --remote --dry-run
npx supabase db push --remote
npx supabase gen types --lang=typescript --schema public --remote > src\services\database.types.ts
```

Comandos para o Supabase CLI 3.x (confira com `npx supabase --version`). Sem `--remote`, o alvo é o banco local.

Antes do `db push`, confira no `--dry-run` que só as três migrations serão aplicadas e que o banco não tem tabelas com os mesmos nomes. Se `gen types` falhar, apague o arquivo vazio que o redirecionamento cria.

## Teste

`tests/invariants.sql` grava dados: rode **somente** em banco local descartável, nunca no remoto.

## Regras para a 6B

- Toda escrita com mais de uma tabela precisa de uma única transação (função RPC): cobrança + origens + distribuição, pagamento + distribuição, apagar aula + retirar plano.
- `covers_lesson_ids` e distribuição só entram na transação que cria a cobrança.
- Ids são texto e únicos por `(owner_id, id)`. Contadores em memória (`charge:manual:N`, `payment:N`, `level:<aluno>:N`) precisam virar ids que não se repetem após recarregar.
- `Charge.coversLessonIds` → `charge_covered_lessons`; sem linhas em `charge_allocations` = registro antigo sem distribuição.
- O banco não recalcula regras de agenda (conflitos, pausas, geração de 90 dias) nem a ambiguidade de cobertura da 5F.7: continuam em `src/domain/`.
