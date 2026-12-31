-- Cada linha pertence a quem a criou (owner_id = auth.uid()). `anon` não acessa nada. Sem login nesta etapa:
-- até a autenticação existir, a API pública não lê nem grava nestas tabelas.
do $$
declare
  t text;
  -- DELETE só onde a aplicação realmente apaga linhas; o restante é histórico.
  deletable constant text[] := array['schedule_slots', 'student_periods', 'student_price_periods', 'lessons',
    'lesson_makeup_origins', 'notifications', 'billing_off_periods'];
begin
  foreach t in array array['students', 'schedule_slots', 'student_periods', 'student_price_periods', 'lessons',
    'lesson_makeup_origins', 'lesson_price_changes', 'lesson_evaluations', 'level_records', 'level_record_revisions',
    'lesson_plans', 'lesson_plan_revisions', 'tasks', 'notifications', 'teacher_settings', 'billing_off_periods',
    'charges', 'charge_covered_lessons', 'charge_allocations', 'charge_complement_origins', 'charge_complement_sources',
    'charge_revisions', 'charge_reviews', 'finance_decisions', 'payments', 'payment_allocations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy owner_select on public.%I for select to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check (owner_id = (select auth.uid()))', t);
    execute format('create policy owner_update on public.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    if t = any (deletable) then
      execute format('grant delete on public.%I to authenticated', t);
      execute format('create policy owner_delete on public.%I for delete to authenticated using (owner_id = (select auth.uid()))', t);
    end if;
  end loop;
end $$;

-- Tarefas: só a manual pode ser apagada. As automáticas são preservadas.
grant delete on public.tasks to authenticated;
create policy owner_delete_manual on public.tasks for delete to authenticated
  using (owner_id = (select auth.uid()) and type = 'manual');
