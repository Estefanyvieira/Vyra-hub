create table if not exists public.vyra_financial_entries (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('income','expense')),
  category text not null,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  occurred_at timestamptz not null,
  launched_by_name text not null,
  launched_by_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists vyra_financial_entries_occurred_at_idx
  on public.vyra_financial_entries (occurred_at desc);
create index if not exists vyra_financial_entries_direction_idx
  on public.vyra_financial_entries (direction);

alter table public.vyra_financial_entries enable row level security;

drop policy if exists "VYRA admins can read own financial ledger" on public.vyra_financial_entries;
create policy "VYRA admins can read own financial ledger"
on public.vyra_financial_entries for select to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- Writes are performed only by the authenticated, role-checked server endpoint.
revoke all on public.vyra_financial_entries from anon, authenticated;
grant select on public.vyra_financial_entries to authenticated;
