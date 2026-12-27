-- Gastos MVP — esquema para un proyecto Supabase nuevo e independiente.
-- No ejecutar sobre una base existente sin inspeccionarla. No contiene datos personales.
-- Las dos personas se autorizan mediante filas de profiles administradas fuera del cliente.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (length(trim(display_name)) between 1 and 60),
  avatar jsonb not null default '{}'::jsonb check (jsonb_typeof(avatar) = 'object'),
  created_at timestamptz not null default now()
);

create function private.is_gastos_member()
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.profiles p where p.id = auth.uid()
  );
$$;
revoke all on function private.is_gastos_member() from public, anon, authenticated;
grant execute on function private.is_gastos_member() to authenticated;

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  owner_id uuid references public.profiles(id),
  -- NULL = cuenta de los dos; el saldo se suma una sola vez.
  kind text not null default 'bank' check (kind in ('cash','bank','savings')),
  opening_balance numeric(14,2) not null default 0 check (opening_balance <> 'NaN'::numeric),
  active boolean not null default true,
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  kind text not null check (kind in ('income','expense')),
  icon text not null default 'circle',
  unique (name, kind),
  unique (id, kind)
);

create table public.movements (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('income','expense','transfer')),
  amount numeric(14,2) not null check (amount > 0 and amount <> 'NaN'::numeric),
  occurred_on date not null default (now() at time zone 'America/Bogota')::date,
  description text not null check (length(trim(description)) between 1 and 200),
  source_account_id uuid references public.accounts(id),
  destination_account_id uuid references public.accounts(id),
  category_id uuid,
  paid_by uuid references public.profiles(id),
  expense_scope text check (expense_scope in ('personal','shared')),
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  foreign key (category_id, kind) references public.categories(id, kind),
  check (
    (kind='income' and source_account_id is null and destination_account_id is not null
      and category_id is not null and paid_by is null and expense_scope is null)
    or
    (kind='expense' and source_account_id is not null and destination_account_id is null
      and category_id is not null and paid_by is not null and expense_scope is not null)
    or
    (kind='transfer' and source_account_id is not null and destination_account_id is not null
      and source_account_id <> destination_account_id and category_id is null
      and paid_by is null and expense_scope is null)
  )
);

-- Si se paga de una cuenta personal, el pagador es el titular de esa cuenta.
-- Al registrar desde una cuenta común ambos perfiles son pagadores posibles.
create function private.validate_movement()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare v_owner uuid;
begin
  if new.kind = 'expense' then
    select owner_id into v_owner from public.accounts where id = new.source_account_id;
    if not found then raise exception 'Cuenta origen no disponible'; end if;
    if v_owner is not null and v_owner <> new.paid_by then
      raise exception 'El pagador debe coincidir con el titular de la cuenta personal';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.validate_movement() from public, anon, authenticated;
create trigger validate_movement before insert or update on public.movements
for each row execute function private.validate_movement();

create index accounts_owner_idx on public.accounts(owner_id);
create index accounts_creator_idx on public.accounts(created_by);
create index movements_date_idx on public.movements(occurred_on desc);
create index movements_source_idx on public.movements(source_account_id);
create index movements_destination_idx on public.movements(destination_account_id);
create index movements_category_idx on public.movements(category_id, kind);
create index movements_payer_idx on public.movements(paid_by);
create index movements_creator_idx on public.movements(created_by);

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.movements enable row level security;

-- El sitio/repositorio puede ser público; los datos no. Ambos miembros autorizados
-- comparten la lectura, pero solamente modifican los registros que ellos crearon.
revoke all on public.profiles, public.accounts, public.categories, public.movements from public, anon, authenticated;
grant select on public.profiles, public.accounts, public.categories, public.movements to authenticated;
grant update (display_name, avatar) on public.profiles to authenticated;
grant insert (name, owner_id, kind, opening_balance, active) on public.accounts to authenticated;
grant update (name, active) on public.accounts to authenticated;
grant insert (kind, amount, occurred_on, description, source_account_id, destination_account_id, category_id, paid_by, expense_scope) on public.movements to authenticated;
grant update (kind, amount, occurred_on, description, source_account_id, destination_account_id, category_id, paid_by, expense_scope) on public.movements to authenticated;
grant delete on public.movements to authenticated;

create policy profiles_read on public.profiles for select to authenticated
  using ((select private.is_gastos_member()));
create policy profiles_update on public.profiles for update to authenticated
  using ((select private.is_gastos_member()) and id=(select auth.uid()))
  with check ((select private.is_gastos_member()) and id=(select auth.uid()));
create policy accounts_read on public.accounts for select to authenticated
  using ((select private.is_gastos_member()));
create policy accounts_insert on public.accounts for insert to authenticated
  with check ((select private.is_gastos_member()) and created_by=(select auth.uid()));
create policy accounts_update on public.accounts for update to authenticated
  using ((select private.is_gastos_member()) and created_by=(select auth.uid()))
  with check ((select private.is_gastos_member()) and created_by=(select auth.uid()));
create policy categories_read on public.categories for select to authenticated
  using ((select private.is_gastos_member()));
create policy movements_read on public.movements for select to authenticated
  using ((select private.is_gastos_member()));
create policy movements_insert on public.movements for insert to authenticated
  with check ((select private.is_gastos_member()) and created_by=(select auth.uid()));
create policy movements_update on public.movements for update to authenticated
  using ((select private.is_gastos_member()) and created_by=(select auth.uid()))
  with check ((select private.is_gastos_member()) and created_by=(select auth.uid()));
create policy movements_delete on public.movements for delete to authenticated
  using ((select private.is_gastos_member()) and created_by=(select auth.uid()));

-- El saldo no se mantiene manualmente: se deriva de los movimientos.
create view public.account_balances with (security_invoker = true) as
select a.id, a.name, a.owner_id, a.kind, a.active, a.opening_balance,
       a.opening_balance
       + coalesce(i.total, 0) - coalesce(o.total, 0) as balance
from public.accounts a
left join (select destination_account_id as id, sum(amount) as total
           from public.movements where destination_account_id is not null
           group by destination_account_id) i on i.id = a.id
left join (select source_account_id as id, sum(amount) as total
           from public.movements where source_account_id is not null
           group by source_account_id) o on o.id = a.id;
revoke all on public.account_balances from public, anon, authenticated;
grant select on public.account_balances to authenticated;

insert into public.categories(name,kind,icon) values
('Salario','income','briefcase'),('Ingresos extra','income','wallet'),
('Otros ingresos','income','plus'),('Alimentación','expense','utensils'),
('Transporte','expense','car'),('Hogar','expense','house'),
('Servicios','expense','zap'),('Salud','expense','heart-pulse'),
('Ocio','expense','gamepad-2'),('Mascotas','expense','paw-print'),
('Compras','expense','shopping-bag'),('Otros gastos','expense','circle');
commit;
