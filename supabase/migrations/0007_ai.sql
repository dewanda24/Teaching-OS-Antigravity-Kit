-- 0007_ai.sql
-- Tabel ai_generations, ai_usage_daily, RPC rate limit atomik, dan RLS.

-- 1. ai_generations (hasil AI terpisah dari konten final sampai disetujui guru)
create table public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  module_id uuid references public.modules(id) on delete set null,
  target_section_id uuid references public.module_sections(id) on delete set null,
  generation_type text not null check (
    generation_type in ('module_section', 'assessment_items', 'activities')
  ),
  provider text not null,
  model text not null,
  prompt_version text not null,
  input_data jsonb not null default '{}'::jsonb,
  output_data jsonb,
  validation_status text not null default 'pending' check (
    validation_status in ('pending', 'valid', 'invalid', 'failed')
  ),
  approval_status text not null default 'pending' check (
    approval_status in ('pending', 'approved', 'rejected', 'edited')
  ),
  error_message text,
  token_usage jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index ai_generations_project_created_idx
  on public.ai_generations (project_id, created_at desc);

create index ai_generations_user_created_idx
  on public.ai_generations (user_id, created_at desc);

create trigger ai_generations_set_updated_at
  before update on public.ai_generations
  for each row
  execute function public.set_updated_at();

alter table public.ai_generations enable row level security;

create policy "ai_generations_owner_all"
  on public.ai_generations
  for all
  to authenticated
  using (user_id = auth.uid() and public.owns_project(project_id))
  with check (user_id = auth.uid() and public.owns_project(project_id));

-- 2. ai_usage_daily (rate limit harian & kontrol biaya — D15)
create table public.ai_usage_daily (
  user_id uuid not null references public.profiles(id) on delete cascade,
  usage_date date not null default current_date,
  request_count integer not null default 0 check (request_count >= 0),
  token_count bigint not null default 0 check (token_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

create trigger ai_usage_daily_set_updated_at
  before update on public.ai_usage_daily
  for each row
  execute function public.set_updated_at();

alter table public.ai_usage_daily enable row level security;

create policy "ai_usage_daily_select_own"
  on public.ai_usage_daily
  for select
  to authenticated
  using (user_id = auth.uid());

create policy "ai_usage_daily_insert_own"
  on public.ai_usage_daily
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "ai_usage_daily_update_own"
  on public.ai_usage_daily
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 3. RPC atomik untuk pengecekan & penambahan kuota harian (kebal race condition)
create or replace function public.increment_ai_usage_if_allowed(p_limit integer)
returns table (
  allowed boolean,
  current_count integer,
  daily_limit integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := current_date;
  v_current integer;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  if p_limit is null or p_limit <= 0 then
    return query select false, 0, coalesce(p_limit, 0);
    return;
  end if;

  insert into public.ai_usage_daily (user_id, usage_date, request_count, token_count)
  values (v_user_id, v_today, 0, 0)
  on conflict (user_id, usage_date) do nothing;

  select request_count
    into v_current
    from public.ai_usage_daily
   where user_id = v_user_id and usage_date = v_today
   for update;

  if v_current >= p_limit then
    return query select false, v_current, p_limit;
    return;
  end if;

  update public.ai_usage_daily
     set request_count = request_count + 1
   where user_id = v_user_id and usage_date = v_today
   returning request_count into v_current;

  return query select true, v_current, p_limit;
end;
$$;

revoke all on function public.increment_ai_usage_if_allowed(integer) from public, anon;
grant execute on function public.increment_ai_usage_if_allowed(integer) to authenticated;

create or replace function public.add_ai_token_usage(p_tokens bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := current_date;
begin
  if v_user_id is null or p_tokens is null or p_tokens <= 0 then
    return;
  end if;

  insert into public.ai_usage_daily (user_id, usage_date, request_count, token_count)
  values (v_user_id, v_today, 0, p_tokens)
  on conflict (user_id, usage_date) do update
    set token_count = public.ai_usage_daily.token_count + excluded.token_count;
end;
$$;

revoke all on function public.add_ai_token_usage(bigint) from public, anon;
grant execute on function public.add_ai_token_usage(bigint) to authenticated;
