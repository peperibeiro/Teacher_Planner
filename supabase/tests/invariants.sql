-- Teste das invariantes e da RLS. SOMENTE em banco local descartável: grava e confirma dados.
-- Pré-requisito: as três migrations aplicadas. Falha com exceção no primeiro caso que não se comporte.
\set ON_ERROR_STOP 1
insert into auth.users (id) values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false) \g /dev/null

create function pg_temp.refuses(p_label text, p_expected text, p_sql text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
    set constraints all immediate;
    raise exception 'ACEITOU';
  exception when others then
    if sqlerrm !~* p_expected then raise exception 'FALHOU "%": %', p_label, sqlerrm; end if;
  end;
  set constraints all deferred;
  raise notice 'ok: %', p_label;
end $$;

begin;
insert into students (id, name, level, color_key, price_cents, schedule_start_date)
  values ('s1', 'Ana', 'A1', 'rose', 8000, '2026-12-01'), ('s2', 'Bia', 'A1', 'mint', 8000, '2026-12-01');
insert into student_price_periods (student_id, from_key, price_cents) values ('s1', '0000-01-01', 8000);
insert into lessons (id, student_id, start_at, duration_minutes, kind, status, price_cents) values
  ('a', 's1', '2026-12-10 13:00Z', 60, 'normal', 'cancelled', 8000), ('b', 's1', '2026-12-11 13:00Z', 60, 'normal', 'cancelled', 8000),
  ('x', 's2', '2026-12-11 15:00Z', 60, 'normal', 'cancelled', 8000), ('c', 's1', '2026-12-18 13:00Z', 90, 'makeup', 'completed', 0),
  ('f', 's1', '2026-12-30 13:00Z', 60, 'normal', 'scheduled', 8000);
insert into lesson_makeup_origins (makeup_lesson_id, origin_lesson_id, position) values ('c', 'a', 0), ('c', 'b', 1);
commit;

-- Cobrança válida de 90 min: 60 + 30.
begin;
insert into charges (id, student_id, description, amount_cents, date, due, lesson_id, occurrence_key, source, basis, created_at)
  values ('k1', 's1', 'Reposição', 12000, '2026-12-18', '2026-12-25', 'c', 'a', 'auto', '{"durationMinutes":90}', now());
insert into charge_covered_lessons (charge_id, lesson_id, position) values ('k1', 'a', 0), ('k1', 'b', 1);
insert into charge_allocations (charge_id, origin_lesson_id, position, covered_minutes) values ('k1', 'a', 0, 60), ('k1', 'b', 1, 30);
commit;

select pg_temp.refuses('distribuição acrescentada depois', 'junto com a cobrança',
  $q$insert into charge_allocations (charge_id, origin_lesson_id, position, covered_minutes) values ('k1', 'b', 2, 0)$q$);
select pg_temp.refuses('distribuição não muda', 'permission denied|histórico',
  $q$delete from charge_allocations where charge_id = 'k1'$q$);
select pg_temp.refuses('distribuição não é editada', 'histórico', $q$update charge_allocations set covered_minutes = 0 where charge_id = 'k1'$q$);

-- Cada caso: nova cobrança (sem occurrence_key, para isolar a regra testada) com uma distribuição inválida.
create function pg_temp.launch(p_lines text, p_lessons text default $v$('n','a',0),('n','b',1)$v$) returns text language sql as $f$
  select format($q$insert into charges (id, student_id, description, amount_cents, date, due, lesson_id, source, basis, created_at)
      values ('n', 's1', 'x', 100, '2026-12-18', '2026-12-25', 'c', 'manual', '{"durationMinutes":90}', now());
    insert into charge_covered_lessons (charge_id, lesson_id, position) values %s;
    insert into charge_allocations (charge_id, origin_lesson_id, position, covered_minutes) values %s$q$, p_lessons, p_lines)
$f$;
select pg_temp.refuses('aula inexistente', 'Origem coberta', pg_temp.launch($$('n','zz',0,10)$$, $$('n','zz',0)$$));
select pg_temp.refuses('distribuição com origem de outro aluno', 'Origem coberta', pg_temp.launch($$('n','x',0,10)$$, $$('n','x',0)$$));
select pg_temp.refuses('origem não citada', 'foreign key', pg_temp.launch($$('n','f',0,10)$$));
select pg_temp.refuses('alocação duplicada', 'duplicate key', pg_temp.launch($$('n','b',0,10),('n','b',1,10)$$));
select pg_temp.refuses('minutos negativos', 'check constraint', pg_temp.launch($$('n','b',0,-1)$$));
select pg_temp.refuses('minutos fracionados', 'check constraint', pg_temp.launch($$('n','b',0,10.5)$$));
select pg_temp.refuses('acima do cobrado', 'acima dos', pg_temp.launch($$('n','a',0,0),('n','b',1,91)$$));
select pg_temp.refuses('acima da origem somando cobranças', 'acima da duração', pg_temp.launch($$('n','b',0,31)$$));
select pg_temp.refuses('acima da origem sozinha', 'acima da duração', pg_temp.launch($$('n','a',0,1)$$));
select pg_temp.refuses('cobrança direta sobre origem já distribuída', 'acima da duração',
  $q$insert into charges (id, student_id, description, amount_cents, date, due, lesson_id, occurrence_key, source, basis, created_at)
     values ('d', 's1', 'b', 8000, '2026-12-18', '2026-12-25', 'b', 'b', 'manual', '{"durationMinutes":60}', now())$q$);
select pg_temp.refuses('cobrança de aula inexistente', 'inexistente',
  $q$insert into charges (id, student_id, description, amount_cents, date, due, lesson_id, source, created_at)
     values ('d', 's1', 'x', 1, '2026-12-18', '2026-12-25', 'nao-existe', 'manual', now())$q$);
select pg_temp.refuses('ocorrência ativa repetida', 'charges_one_active_occurrence',
  $q$insert into charges (id, student_id, description, amount_cents, date, due, occurrence_key, source, created_at)
     values ('d', 's1', 'x', 1, '2026-12-18', '2026-12-25', 'a', 'manual', now())$q$);
select pg_temp.refuses('origem não encolhe', 'incompatível', $q$update lessons set duration_minutes = 30 where id = 'a'$q$);
select pg_temp.refuses('origem alocada não é apagada', 'foreign key', $q$delete from lessons where id = 'a'$q$);
select pg_temp.refuses('cobrança não é apagada', 'permission denied|histórico', $q$delete from charges where id = 'k1'$q$);
select pg_temp.refuses('reposição com preço', 'check constraint', $q$update lessons set price_cents = 1 where id = 'c'$q$);
select pg_temp.refuses('origem em aula normal', 'Origem de reposição',
  $q$insert into lesson_makeup_origins (makeup_lesson_id, origin_lesson_id, position) values ('f', 'a', 0)$q$);
select pg_temp.refuses('avaliar aula não concluída', 'concluída',
  $q$insert into lesson_evaluations values (auth.uid(), 'e', 'f', 's1', 'good','good','good','good','good','good', 'complete', true, null, null, null, now(), now())$q$);
select pg_temp.refuses('pagamento sem distribuição', 'difere',
  $q$insert into payments (id, student_id, amount_cents, date, method, created_at) values ('p', 's1', 100, '2026-12-19', 'pix', now())$q$);
select pg_temp.refuses('pagamento acima do saldo', 'incompatíveis',
  $q$insert into payments (id, student_id, amount_cents, date, method, created_at) values ('p', 's1', 12001, '2026-12-19', 'pix', now());
     insert into payment_allocations (payment_id, charge_id, cents) values ('p', 'k1', 12001)$q$);
select pg_temp.refuses('pagamento de outro aluno', 'outro aluno',
  $q$insert into payments (id, student_id, amount_cents, date, method, created_at) values ('p', 's2', 100, '2026-12-19', 'pix', now());
     insert into payment_allocations (payment_id, charge_id, cents) values ('p', 'k1', 100)$q$);

begin;
insert into payments (id, student_id, amount_cents, date, method, created_at) values ('p1', 's1', 100, '2026-12-19', 'pix', now());
insert into payment_allocations (payment_id, charge_id, cents) values ('p1', 'k1', 100);
commit;
select pg_temp.refuses('cancelar cobrança paga', 'incompatíveis', $q$update charges set cancelled_at = now() where id = 'k1'$q$);
select pg_temp.refuses('pagamento não é editado', 'estornado', $q$update payments set amount_cents = 1 where id = 'p1'$q$);
update payments set reversed_at = now() where id = 'p1';
update charges set cancelled_at = now() where id = 'k1';
select pg_temp.refuses('cancelada não volta', 'não volta', $q$update charges set cancelled_at = null where id = 'k1'$q$);

-- Cancelada a k1, os minutos voltam a ficar disponíveis; o registro permanece.
begin;
insert into charges (id, student_id, description, amount_cents, date, due, lesson_id, occurrence_key, source, basis, created_at)
  values ('k2', 's1', 'Reposição', 12000, '2026-12-18', '2026-12-25', 'c', 'a', 'manual', '{"durationMinutes":90}', now());
insert into charge_covered_lessons (charge_id, lesson_id, position) values ('k2', 'b', 0);
insert into charge_allocations (charge_id, origin_lesson_id, position, covered_minutes) values ('k2', 'b', 0, 60);
commit;

-- Origens citadas, sem nenhuma distribuição.
create function pg_temp.cite(p_lesson text) returns text language sql as $f$
  select format($q$insert into charges (id, student_id, description, amount_cents, date, due, lesson_id, source, basis, created_at)
      values ('n', 's1', 'x', 100, '2026-12-18', '2026-12-25', 'c', 'manual', '{"durationMinutes":90}', now());
    insert into charge_covered_lessons (charge_id, lesson_id, position) values ('n', %L, 0)$q$, p_lesson)
$f$;
select pg_temp.refuses('origem coberta de outro aluno, sem distribuição', 'Origem coberta', pg_temp.cite('x'));
select pg_temp.refuses('origem coberta que é reposição', 'Origem coberta', pg_temp.cite('c'));
select pg_temp.refuses('origem coberta inexistente', 'Origem coberta', pg_temp.cite('nao-existe'));
select pg_temp.refuses('aula citada não muda de tipo', 'cita a aula', $q$update lessons set kind = 'makeup', price_cents = 0 where id = 'b'$q$);

-- Avaliação: criar e editar exigem aula concluída.
insert into lessons (id, student_id, start_at, duration_minutes, kind, status, price_cents)
  values ('g', 's1', '2026-12-15 13:00Z', 60, 'normal', 'completed', 8000);
insert into lesson_evaluations values (auth.uid(), 'ev', 'g', 's1', 'good','good','good','good','good','good', 'complete', true, null, null, null, now(), now());
update lesson_evaluations set notes = 'edição permitida' where id = 'ev';
update lessons set status = 'student_absence' where id = 'g';
select pg_temp.refuses('editar avaliação de aula não concluída', 'concluída', $q$update lesson_evaluations set notes = 'n' where id = 'ev'$q$);
select pg_temp.refuses('mover avaliação para aula não concluída', 'concluída', $q$update lesson_evaluations set lesson_id = 'f' where id = 'ev'$q$);

-- Tarefas: só a manual é apagada.
insert into tasks (id, type, student_id, lesson_id, title, created_at, due_at) values
  ('m', 'manual', 's1', null, 'manual', now(), now()),
  ('prepare_plan:f', 'prepare_plan', 's1', 'f', 'p', now(), now()),
  ('review_lesson:g', 'review_lesson', 's1', 'g', 'r', now(), now()),
  ('resolve_cancellation:a', 'resolve_cancellation', 's1', 'a', 'c', now(), now()),
  ('absence_alert:g', 'absence_alert', 's1', 'g', 'f', now(), now());
insert into notifications (id, task_id, created_at) values ('n:m', 'm', now());
do $$ declare n integer; begin
  delete from tasks where type <> 'manual';
  get diagnostics n = row_count;
  if n <> 0 or (select count(*) from tasks where type <> 'manual') <> 4 then raise exception 'RLS: apagou tarefa automática'; end if;
  raise notice 'ok: tarefas automáticas protegidas contra DELETE';
  delete from tasks where id = 'm';
  get diagnostics n = row_count;
  if n <> 1 or exists (select 1 from notifications where id = 'n:m') then raise exception 'tarefa manual não foi apagada'; end if;
  raise notice 'ok: tarefa manual apagada';
end $$;
select pg_temp.refuses('automática não vira manual', 'tipo da tarefa', $q$update tasks set type = 'manual' where id = 'prepare_plan:f'$q$);

-- Planos: a aula só pode sumir se o plano for retirado na mesma transação.
insert into lesson_plans (id, lesson_id, student_id, created_at, updated_at) values ('plan:f', 'f', 's1', now(), now());
select pg_temp.refuses('apagar aula com plano ativo', 'sem aula', $q$delete from lessons where id = 'f'$q$);
begin;
delete from lessons where id = 'f';
update lesson_plans set retired_at = now(), retired_reason = 'schedule', retired_kind = 'normal',
  retired_start_at = '2026-12-30 13:00Z', retired_original_start_at = '2026-12-30 13:00Z', retired_duration_minutes = 60 where id = 'plan:f';
commit;

-- RLS: outra professora não vê nem escreve; anon não acessa.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false) \g /dev/null
do $$ begin
  if (select count(*) from students) + (select count(*) from charges) + (select count(*) from lessons) <> 0 then raise exception 'RLS: vazou leitura'; end if;
  update students set name = 'z';
  if found then raise exception 'RLS: alterou dados alheios'; end if;
  delete from tasks;
  if found then raise exception 'RLS: apagou tarefa alheia'; end if;
  raise notice 'ok: isolamento de leitura e escrita';
end $$;
select pg_temp.refuses('gravar em nome de outra', 'row-level security',
  $q$insert into students (owner_id, id, name, level, color_key, price_cents, schedule_start_date)
     values ('00000000-0000-0000-0000-000000000001', 'h', 'H', 'A1', 'rose', 1, '2026-12-01')$q$);
select pg_temp.refuses('referenciar aluno alheio', 'foreign key',
  $q$insert into tasks (id, type, student_id, title, created_at, due_at) values ('t', 'manual', 's1', 't', now(), now())$q$);
reset role; set role anon;
select pg_temp.refuses('anon sem acesso', 'permission denied', 'select * from students');
