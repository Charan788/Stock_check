alter table public.products
  add column if not exists quantity integer not null default 0
  check (quantity >= 0);

create or replace function public.receive_stock(
  p_barcode text,
  p_product_name text,
  p_brand text,
  p_quantity integer
)
returns public.products
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_product public.products%rowtype;
begin
  if v_owner_id is null then
    raise exception 'Sign in before adding stock';
  end if;

  if p_barcode is null or p_barcode !~ '^[0-9]+$' then
    raise exception 'Barcode must contain digits only';
  end if;

  if p_quantity is null or p_quantity < 1 then
    raise exception 'Quantity must be at least 1';
  end if;

  insert into public.products (owner_id, barcode, name, brand, quantity)
  values (
    v_owner_id,
    p_barcode,
    coalesce(nullif(pg_catalog.btrim(p_product_name), ''), 'Item ' || p_barcode),
    nullif(pg_catalog.btrim(p_brand), ''),
    p_quantity
  )
  on conflict (owner_id, barcode) do update
    set quantity = public.products.quantity + excluded.quantity
  returning * into v_product;

  return v_product;
end;
$$;

revoke all on function public.receive_stock(text, text, text, integer) from public;
revoke all on function public.receive_stock(text, text, text, integer) from anon;
grant execute on function public.receive_stock(text, text, text, integer) to authenticated;
