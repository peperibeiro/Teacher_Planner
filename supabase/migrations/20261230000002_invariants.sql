-- Invariantes que dependem de mais de uma linha. As verificações de soma são adiadas para o fim da transação:
-- cabeçalho e linhas precisam ser gravados juntos.

-- Histórico: nada se apaga; o que é registro não se altera.
create function forbid_change() returns trigger language plpgsql set search_path = public as $$
begin
  raise exception '% não permite %: o histórico é preservado', tg_table_name, tg_op using errcode = 'restrict_violation';
end $$;

do $$
declare t text;
begin
  foreach t in array array['lesson_evaluations', 'level_records', 'lesson_plans', 'charges', 'payments'] loop
    execute format('create trigger no_delete before delete on %I for each row execute function forbid_change()', t);
  end loop;
  foreach t in array array['level_record_revisions', 'lesson_plan_revisions', 'lesson_price_changes', 'charge_covered_lessons',
    'charge_allocations', 'charge_complement_origins', 'charge_complement_sources', 'charge_revisions', 'charge_reviews',
    'payment_allocations'] loop
    execute format('create trigger append_only before update or delete on %I for each row execute function forbid_change()', t);
  end loop;
end $$;

-- Serializa as verificações de soma da mesma professora (duas transações não podem passar juntas).
create function lock_owner(p_owner uuid) returns void language sql set search_path = public as $$
  select pg_advisory_xact_lock(hashtextextended(p_owner::text, 0));
$$;

-- Origens de reposição: só reposição tem origem, sempre do mesmo aluno.
create function check_makeup_origin() returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (
    select 1 from lessons m join lessons o on o.owner_id = m.owner_id and o.student_id = m.student_id
    where m.owner_id = new.owner_id and m.id = new.makeup_lesson_id and m.kind = 'makeup' and o.id = new.origin_lesson_id
  ) then
    raise exception 'Origem de reposição inválida: % -> %', new.makeup_lesson_id, new.origin_lesson_id using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger valid_origin before insert or update on lesson_makeup_origins for each row execute function check_makeup_origin();

-- Avaliação só se grava (criação ou edição) com a aula concluída; corrigir a aula depois não apaga a avaliação.
create function check_evaluation() returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from lessons where owner_id = new.owner_id and id = new.lesson_id and status = 'completed') then
    raise exception 'Só aula concluída pode ser avaliada: %', new.lesson_id using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger completed_lesson before insert or update on lesson_evaluations for each row execute function check_evaluation();

-- Plano não retirado precisa de aula existente, do mesmo aluno.
create function check_plan_lesson() returns trigger language plpgsql set search_path = public as $$
declare v_owner uuid; v_lesson text;
begin
  v_owner := case when tg_op = 'DELETE' then old.owner_id else new.owner_id end;
  if tg_table_name = 'lessons' then v_lesson := old.id; else v_lesson := new.lesson_id; end if;
  if exists (
    select 1 from lesson_plans p where p.owner_id = v_owner and p.lesson_id = v_lesson and p.retired_at is null
      and not exists (select 1 from lessons l where l.owner_id = p.owner_id and l.id = p.lesson_id and l.student_id = p.student_id)
  ) then
    raise exception 'Planejamento ativo sem aula: %. Marque-o como retirado (retired_*).', v_lesson using errcode = 'foreign_key_violation';
  end if;
  return null;
end $$;
create constraint trigger plan_has_lesson after insert or update on lesson_plans
  deferrable initially deferred for each row execute function check_plan_lesson();
create constraint trigger lesson_keeps_plan after delete on lessons
  deferrable initially deferred for each row execute function check_plan_lesson();

-- Cobranças: aula existente e do mesmo aluno no lançamento; fatos do lançamento imutáveis.
create function check_charge() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.inserted_at := now();
    if new.lesson_id is not null and not exists (
      select 1 from lessons where owner_id = new.owner_id and id = new.lesson_id and student_id = new.student_id
    ) then
      raise exception 'Cobrança de aula inexistente ou de outro aluno: %', new.lesson_id using errcode = 'foreign_key_violation';
    end if;
    return new;
  end if;
  if (new.student_id, new.lesson_id, new.occurrence_key, new.source, new.hourly_rate_cents, new.hourly_minutes, new.is_complement,
      new.complement_excess_minutes, new.complement_billed_minutes, new.complement_replaces_charge_id, new.basis, new.created_at, new.inserted_at)
     is distinct from
     (old.student_id, old.lesson_id, old.occurrence_key, old.source, old.hourly_rate_cents, old.hourly_minutes, old.is_complement,
      old.complement_excess_minutes, old.complement_billed_minutes, old.complement_replaces_charge_id, old.basis, old.created_at, old.inserted_at)
  then
    raise exception 'Os dados do lançamento da cobrança não mudam: %', old.id using errcode = 'restrict_violation';
  end if;
  if old.cancelled_at is not null and new.cancelled_at is distinct from old.cancelled_at then
    raise exception 'Cobrança cancelada não volta: %', old.id using errcode = 'restrict_violation';
  end if;
  return new;
end $$;
create trigger valid_charge before insert or update on charges for each row execute function check_charge();

-- A distribuição é gravada no lançamento e nunca acrescentada depois.
create function check_charge_line() returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from charges where owner_id = new.owner_id and id = new.charge_id and inserted_at = now()) then
    raise exception 'A distribuição só pode ser gravada junto com a cobrança: %', new.charge_id using errcode = 'restrict_violation';
  end if;
  return new;
end $$;
create trigger at_launch before insert on charge_covered_lessons for each row execute function check_charge_line();
create trigger at_launch before insert on charge_allocations for each row execute function check_charge_line();

-- Origem citada por uma cobrança: aula original normal do mesmo aluno, com ou sem distribuição de minutos.
create function check_covered_lesson() returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (
    select 1 from charges c join lessons l on l.owner_id = c.owner_id and l.student_id = c.student_id
    where c.owner_id = new.owner_id and c.id = new.charge_id and l.id = new.lesson_id and l.kind = 'normal'
  ) then
    raise exception 'Origem coberta inválida (aula inexistente, de outro aluno ou que não é original): %', new.lesson_id
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger valid_covered_lesson before insert on charge_covered_lessons for each row execute function check_covered_lesson();

-- Só tarefa manual pode ser apagada (RLS); o tipo não muda, para uma automática não virar manual e ser apagada.
create function check_task_type() returns trigger language plpgsql set search_path = public as $$
begin
  if new.type is distinct from old.type then
    raise exception 'O tipo da tarefa não muda: %', old.id using errcode = 'restrict_violation';
  end if;
  return new;
end $$;
create trigger fixed_type before update of type on tasks for each row execute function check_task_type();

-- Reposições (5F.7). Para a cobrança tocada e para cada origem dela:
--  1. só cobrança integral de reposição distribui minutos, a aulas originais do mesmo aluno;
--  2. a soma não passa dos minutos cobrados (hourly_minutes, senão basis.durationMinutes);
--  3. somando as cobranças ativas (inclusive a direta da aula), a origem não passa da própria duração.
create function assert_coverage(p_owner uuid, p_charge text) returns void language plpgsql set search_path = public as $$
declare c charges%rowtype; v_charged numeric; v_sum numeric; v_origin text;
begin
  perform lock_owner(p_owner);
  select * into c from charges where owner_id = p_owner and id = p_charge;
  if not found then return; end if;

  if exists (select 1 from charge_allocations where owner_id = p_owner and charge_id = p_charge) then
    if c.is_complement or not exists (select 1 from lessons where owner_id = p_owner and id = c.lesson_id and kind = 'makeup') then
      raise exception 'Só a cobrança de uma reposição distribui minutos: %', p_charge using errcode = 'check_violation';
    end if;
    if exists (
      select 1 from charge_allocations a join lessons l on l.owner_id = a.owner_id and l.id = a.origin_lesson_id
      where a.owner_id = p_owner and a.charge_id = p_charge and (l.student_id <> c.student_id or l.kind <> 'normal')
    ) then
      raise exception 'Origem de outro aluno ou que não é aula original: %', p_charge using errcode = 'check_violation';
    end if;
    v_charged := coalesce(c.hourly_minutes, (c.basis ->> 'durationMinutes')::numeric);
    select sum(covered_minutes) into v_sum from charge_allocations where owner_id = p_owner and charge_id = p_charge;
    if v_charged is null or v_sum > v_charged then
      raise exception 'Distribuição de % min acima dos % min cobrados: %', v_sum, coalesce(v_charged, 0), p_charge using errcode = 'check_violation';
    end if;
  end if;

  if c.cancelled_at is null and c.is_complement then
    if exists (
      select 1 from lessons l where l.owner_id = p_owner and l.id = c.lesson_id and l.duration_minutes <
        (select sum(x.complement_excess_minutes) from charges x
          where x.owner_id = p_owner and x.lesson_id = c.lesson_id and x.is_complement and x.cancelled_at is null)
    ) then
      raise exception 'Complementos acima da duração da reposição: %', c.lesson_id using errcode = 'check_violation';
    end if;
  end if;

  for v_origin in
    select origin_lesson_id from charge_allocations where owner_id = p_owner and charge_id = p_charge
    union select c.occurrence_key where c.occurrence_key is not null and not c.is_complement
  loop
    if exists (
      select 1 from lessons l where l.owner_id = p_owner and l.id = v_origin
        and exists (select 1 from charge_allocations a join charges x on x.owner_id = a.owner_id and x.id = a.charge_id
                    where a.owner_id = p_owner and a.origin_lesson_id = l.id and x.cancelled_at is null)
        and l.duration_minutes <
          coalesce((select sum(a.covered_minutes) from charge_allocations a join charges x on x.owner_id = a.owner_id and x.id = a.charge_id
                    where a.owner_id = p_owner and a.origin_lesson_id = l.id and x.cancelled_at is null), 0)
          + coalesce((select sum(least(l.duration_minutes, coalesce(x.hourly_minutes, (x.basis ->> 'durationMinutes')::numeric, l.duration_minutes)))
                    from charges x where x.owner_id = p_owner and x.lesson_id = l.id and x.occurrence_key = l.id
                      and x.cancelled_at is null and not x.is_complement and l.kind = 'normal'), 0)
    ) then
      raise exception 'Minutos distribuídos acima da duração da aula original: %', v_origin using errcode = 'check_violation';
    end if;
  end loop;
end $$;

create function check_coverage() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'charges' then perform assert_coverage(new.owner_id, new.id);
  else perform assert_coverage(new.owner_id, new.charge_id);
  end if;
  return null;
end $$;
create constraint trigger coverage_charge after insert or update on charges
  deferrable initially deferred for each row execute function check_coverage();
create constraint trigger coverage_lines after insert on charge_allocations
  deferrable initially deferred for each row execute function check_coverage();

-- Uma aula já distribuída não muda de aluno, tipo nem encolhe abaixo do que foi pago.
create function check_allocated_lesson() returns trigger language plpgsql set search_path = public as $$
begin
  perform lock_owner(new.owner_id);
  -- Aula citada por uma cobrança continua original e do mesmo aluno.
  if (new.kind <> old.kind or new.student_id <> old.student_id)
     and exists (select 1 from charge_covered_lessons where owner_id = new.owner_id and lesson_id = new.id) then
    raise exception 'Alteração incompatível com a cobrança que cita a aula %', new.id using errcode = 'check_violation';
  end if;
  if exists (select 1 from charge_allocations where owner_id = new.owner_id and origin_lesson_id = new.id) and (
    new.kind <> old.kind or new.student_id <> old.student_id or new.duration_minutes <
      (select coalesce(sum(a.covered_minutes), 0) from charge_allocations a join charges x on x.owner_id = a.owner_id and x.id = a.charge_id
        where a.owner_id = new.owner_id and a.origin_lesson_id = new.id and x.cancelled_at is null)
  ) then
    raise exception 'Alteração incompatível com a distribuição financeira da aula %', new.id using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger keeps_coverage before update of kind, student_id, duration_minutes on lessons
  for each row execute function check_allocated_lesson();

-- Pagamentos: distribuição igual ao valor, mesmo aluno, nunca acima do saldo; cancelada não tem pagamento ativo.
create function assert_charge_paid(p_owner uuid, p_charge text) returns void language plpgsql set search_path = public as $$
begin
  if exists (
    select 1 from charges c
    join lateral (select coalesce(sum(a.cents), 0) as paid from payment_allocations a
      join payments p on p.owner_id = a.owner_id and p.id = a.payment_id
      where a.owner_id = c.owner_id and a.charge_id = c.id and p.reversed_at is null) s on true
    where c.owner_id = p_owner and c.id = p_charge and (s.paid > c.amount_cents or (c.cancelled_at is not null and s.paid > 0))
  ) then
    raise exception 'Pagamentos incompatíveis com a cobrança %', p_charge using errcode = 'check_violation';
  end if;
end $$;

create function check_payment() returns trigger language plpgsql set search_path = public as $$
declare v_payment text; p payments%rowtype; v_charge text;
begin
  perform lock_owner(new.owner_id);
  if tg_table_name = 'charges' then
    perform assert_charge_paid(new.owner_id, new.id);
    return null;
  end if;
  if tg_table_name = 'payments' then v_payment := new.id; else v_payment := new.payment_id; end if;
  select * into p from payments where owner_id = new.owner_id and id = v_payment;
  if p.amount_cents <> (select coalesce(sum(cents), 0) from payment_allocations where owner_id = p.owner_id and payment_id = p.id) then
    raise exception 'A soma distribuída difere do valor do pagamento %', p.id using errcode = 'check_violation';
  end if;
  if exists (
    select 1 from payment_allocations a join charges c on c.owner_id = a.owner_id and c.id = a.charge_id
    where a.owner_id = p.owner_id and a.payment_id = p.id and c.student_id <> p.student_id
  ) then
    raise exception 'Pagamento distribuído em cobrança de outro aluno: %', p.id using errcode = 'check_violation';
  end if;
  for v_charge in select charge_id from payment_allocations where owner_id = p.owner_id and payment_id = p.id loop
    perform assert_charge_paid(p.owner_id, v_charge);
  end loop;
  return null;
end $$;
create constraint trigger payment_balanced after insert or update on payments
  deferrable initially deferred for each row execute function check_payment();
create constraint trigger payment_lines after insert on payment_allocations
  deferrable initially deferred for each row execute function check_payment();
create constraint trigger payment_charge after update on charges
  deferrable initially deferred for each row execute function check_payment();

create function check_payment_update() returns trigger language plpgsql set search_path = public as $$
begin
  if (new.student_id, new.amount_cents, new.date, new.method, new.note, new.created_at)
     is distinct from (old.student_id, old.amount_cents, old.date, old.method, old.note, old.created_at)
     or (old.reversed_at is not null and new.reversed_at is distinct from old.reversed_at) then
    raise exception 'Pagamento só pode ser estornado, uma vez: %', old.id using errcode = 'restrict_violation';
  end if;
  return new;
end $$;
create trigger only_reversal before update on payments for each row execute function check_payment_update();
