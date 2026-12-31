begin;

create table if not exists public.stock_adjustments (
  id uuid primary key default gen_random_uuid(),
  part_id uuid references public.parts(id) on delete set null,
  part_name text not null,
  quantity_before integer not null check (quantity_before >= 0),
  quantity_delta integer not null check (quantity_delta <> 0),
  quantity_after integer not null check (quantity_after >= 0),
  reason text not null check (length(btrim(reason)) > 0),
  reference text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists stock_adjustments_part_created_idx
  on public.stock_adjustments (part_id, created_at desc);
create index if not exists stock_adjustments_created_idx
  on public.stock_adjustments (created_at desc);

alter table public.stock_adjustments enable row level security;

drop policy if exists stock_adjustments_authorized_read on public.stock_adjustments;
create policy stock_adjustments_authorized_read
  on public.stock_adjustments
  for select to authenticated
  using (coalesce(public.current_access_level(), 0) >= 1);

drop policy if exists stock_adjustments_authorized_insert on public.stock_adjustments;
create policy stock_adjustments_authorized_insert
  on public.stock_adjustments
  for insert to authenticated
  with check (coalesce(public.current_access_level(), 0) >= 2);

revoke all on public.stock_adjustments from public, anon;
grant select, insert on public.stock_adjustments to authenticated;

create or replace function public.adjust_part_stock(
  p_part_id uuid,
  p_quantity_delta integer,
  p_reason text,
  p_reference text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  part_row public.parts%rowtype;
  quantity_after_value integer;
  adjustment_id_value uuid;
  reason_value text;
  reference_value text;
begin
  if auth.uid() is null or coalesce(public.current_access_level(), 0) < 2 then
    raise exception 'Only authorised managers can adjust stock' using errcode = '42501';
  end if;

  if p_part_id is null then
    raise exception 'Choose a valid part to adjust';
  end if;
  if p_quantity_delta is null or p_quantity_delta = 0 then
    raise exception 'Stock adjustment must be a non-zero whole number';
  end if;
  if abs(p_quantity_delta::bigint) > 100000 then
    raise exception 'Stock adjustment exceeds the allowed quantity';
  end if;

  reason_value := nullif(btrim(p_reason), '');
  if reason_value is null or length(reason_value) > 500 then
    raise exception 'A reason of up to 500 characters is required';
  end if;
  reference_value := nullif(btrim(p_reference), '');
  if length(reference_value) > 120 then
    raise exception 'Reference must be 120 characters or fewer';
  end if;

  select * into part_row
  from public.parts
  where id = p_part_id
  for update;

  if not found then
    raise exception 'Part not found';
  end if;

  quantity_after_value := part_row.quantity_in_stock + p_quantity_delta;
  if quantity_after_value < 0 then
    raise exception 'Stock cannot be adjusted below zero';
  end if;

  update public.parts
  set quantity_in_stock = quantity_after_value
  where id = p_part_id;

  insert into public.stock_adjustments (
    part_id, part_name, quantity_before, quantity_delta,
    quantity_after, reason, reference, created_by
  ) values (
    part_row.id, part_row.name, part_row.quantity_in_stock, p_quantity_delta,
    quantity_after_value, reason_value, reference_value, auth.uid()
  )
  returning id into adjustment_id_value;

  return jsonb_build_object(
    'adjustment_id', adjustment_id_value,
    'part_id', part_row.id,
    'part_name', part_row.name,
    'quantity_before', part_row.quantity_in_stock,
    'quantity_delta', p_quantity_delta,
    'quantity_after', quantity_after_value
  );
end;
$$;

revoke all on function public.adjust_part_stock(uuid, integer, text, text) from public, anon;
grant execute on function public.adjust_part_stock(uuid, integer, text, text) to authenticated;

commit;
