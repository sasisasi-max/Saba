-- SABA database for Supabase. Paste this whole file into SQL Editor and click Run.
-- It is safe to run again. It never deletes data.

create extension if not exists pgcrypto;

-- 1. SETTINGS -------------------------------------------------------------
create table if not exists public.app_settings (
  key text primary key,
  value text not null
);
insert into public.app_settings (key, value) values ('listing_fee', '200')
on conflict (key) do nothing;

-- 2. TABLES ---------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  phone text,
  role text not null default 'seller' check (role in ('seller', 'admin')),
  suspended boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.listings (
  id bigint generated always as identity (start with 1000) primary key,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  seller_name text,
  name text not null check (char_length(name) between 2 and 120),
  category text not null check (category in
    ('Fashion','Traditional','Beauty','Bags','Jewelry','Intimates','Hair','Wellness','Lifestyle','Salon')),
  price numeric(12,2) not null check (price > 0),
  description text not null default '',
  photos text[] not null check (cardinality(photos) between 1 and 4),  -- max 4 photos per post
  status text not null default 'awaiting'
    check (status in ('awaiting','pending','approved','rejected','suspended')),
  created_at timestamptz not null default now()
);
create index if not exists listings_status_idx on public.listings (status);
create index if not exists listings_seller_idx on public.listings (seller_id);

-- 2b. Salon category, also for databases created before Salon existed (safe to re-run)
alter table public.listings drop constraint if exists listings_category_check;
alter table public.listings add constraint listings_category_check check (category in
  ('Fashion','Traditional','Beauty','Bags','Jewelry','Intimates','Hair','Wellness','Lifestyle','Salon'));

create table if not exists public.payments (
  id bigint generated always as identity primary key,
  listing_id bigint not null references public.listings (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(12,2) not null,
  method text not null check (method in ('telebirr','cbe_birr')),
  txn_number text not null,
  proof_path text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists payments_txn_idx on public.payments (lower(trim(txn_number)));

create table if not exists public.reports (
  id bigint generated always as identity primary key,
  listing_id bigint not null references public.listings (id) on delete cascade,
  reporter_id uuid references public.profiles (id) on delete set null,
  reason text not null default 'reported',
  created_at timestamptz not null default now()
);

-- 3. HELPER FUNCTIONS -----------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_active_seller() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not suspended);
$$;

-- 4. NEW ACCOUNT -> PROFILE ----------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (new.id,
          new.raw_user_meta_data ->> 'full_name',
          new.email,
          new.raw_user_meta_data ->> 'phone')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- 5. GUARDS: sellers cannot make themselves admin or publish their own listing
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  new.id := old.id; new.email := old.email;
  new.role := old.role; new.suspended := old.suspended;
  return new;
end $$;
drop trigger if exists guard_profile_trg on public.profiles;
create trigger guard_profile_trg before update on public.profiles
for each row execute function public.guard_profile();

create or replace function public.guard_listing() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin()
     or current_setting('saba.bypass', true) = '1' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'awaiting';
    new.seller_id := auth.uid();
    select full_name into new.seller_name from public.profiles where id = auth.uid();
  else
    new.status := old.status;
    new.seller_id := old.seller_id;
    new.seller_name := old.seller_name;
  end if;
  return new;
end $$;
drop trigger if exists guard_listing_trg on public.listings;
create trigger guard_listing_trg before insert or update on public.listings
for each row execute function public.guard_listing();

-- 6. SELLER ACTION: submit payment proof (listing stays private) ----------
create or replace function public.submit_payment(
  p_listing bigint, p_method text, p_txn text, p_proof_path text
) returns bigint
language plpgsql security definer set search_path = public as $$
declare l public.listings; fee numeric; pid bigint;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if not public.is_active_seller() then raise exception 'This seller account is suspended'; end if;
  select * into l from public.listings where id = p_listing and seller_id = auth.uid();
  if not found then raise exception 'Listing not found'; end if;
  if l.status not in ('awaiting','rejected') then
    raise exception 'This listing is not waiting for payment';
  end if;
  if p_method not in ('telebirr','cbe_birr') then raise exception 'Choose Telebirr or CBE Birr'; end if;
  if length(trim(coalesce(p_txn, ''))) < 4 then raise exception 'Enter the transaction number'; end if;
  if p_proof_path is null or split_part(p_proof_path, '/', 1) <> auth.uid()::text then
    raise exception 'Upload your payment proof';
  end if;
  select value::numeric into fee from public.app_settings where key = 'listing_fee';
  insert into public.payments (listing_id, seller_id, amount, method, txn_number, proof_path)
  values (p_listing, auth.uid(), fee, p_method, trim(p_txn), p_proof_path)
  returning id into pid;
  perform set_config('saba.bypass', '1', true);
  update public.listings set status = 'pending' where id = p_listing;   -- Pending payment verification
  return pid;
end $$;

-- 7. ADMIN ACTIONS: only SABA admin can approve, reject, suspend ----------
create or replace function public.review_payment(p_payment bigint, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare pay public.payments;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  update public.payments
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_payment and status = 'pending'
   returning * into pay;
  if not found then raise exception 'Payment not found or already reviewed'; end if;
  update public.listings
     set status = case when p_approve then 'approved' else 'rejected' end
   where id = pay.listing_id;                 -- only now does the product go public
end $$;

create or replace function public.set_listing_status(p_listing bigint, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if p_status not in ('approved','suspended') then raise exception 'Invalid status'; end if;
  update public.listings set status = p_status where id = p_listing;
end $$;

create or replace function public.set_seller_suspended(p_user uuid, p_suspended boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  update public.profiles set suspended = p_suspended where id = p_user;
  if p_suspended then
    update public.listings set status = 'suspended' where seller_id = p_user and status = 'approved';
  else
    update public.listings set status = 'approved' where seller_id = p_user and status = 'suspended';
  end if;
end $$;

revoke all on function public.submit_payment(bigint,text,text,text) from public, anon;
revoke all on function public.review_payment(bigint,boolean) from public, anon;
revoke all on function public.set_listing_status(bigint,text) from public, anon;
revoke all on function public.set_seller_suspended(uuid,boolean) from public, anon;
grant execute on function public.submit_payment(bigint,text,text,text) to authenticated;
grant execute on function public.review_payment(bigint,boolean) to authenticated;
grant execute on function public.set_listing_status(bigint,text) to authenticated;
grant execute on function public.set_seller_suspended(uuid,boolean) to authenticated;

-- 8. ADMIN VIEW: suspicious items ------------------------------------------
create or replace view public.admin_suspicious with (security_invoker = true) as
  select 'duplicate_transaction'::text as reason, p.listing_id, p.id as payment_id, p.txn_number as detail
    from public.payments p
   where (select count(*) from public.payments q
           where lower(trim(q.txn_number)) = lower(trim(p.txn_number))) > 1
  union all
  select 'multiple_reports', r.listing_id, null::bigint, count(*)::text
    from public.reports r group by r.listing_id having count(*) >= 2;
grant select on public.admin_suspicious to authenticated;

-- 9. ROW LEVEL SECURITY ------------------------------------------------------
alter table public.app_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.payments enable row level security;
alter table public.reports enable row level security;

drop policy if exists settings_read on public.app_settings;
create policy settings_read on public.app_settings for select to authenticated using (true);
drop policy if exists settings_admin on public.app_settings;
create policy settings_admin on public.app_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

drop policy if exists listings_public on public.listings;
create policy listings_public on public.listings for select to anon, authenticated
  using (status = 'approved');                               -- visitors see approved only
drop policy if exists listings_own on public.listings;
create policy listings_own on public.listings for select to authenticated
  using (seller_id = auth.uid());
drop policy if exists listings_admin on public.listings;
create policy listings_admin on public.listings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists listings_insert on public.listings;
create policy listings_insert on public.listings for insert to authenticated
  with check (seller_id = auth.uid() and public.is_active_seller());
drop policy if exists listings_update on public.listings;
create policy listings_update on public.listings for update to authenticated
  using (seller_id = auth.uid() and status in ('awaiting','rejected'))
  with check (seller_id = auth.uid());
drop policy if exists listings_delete on public.listings;
create policy listings_delete on public.listings for delete to authenticated
  using (seller_id = auth.uid() and status = 'awaiting');

drop policy if exists payments_select on public.payments;   -- no insert policy: sellers pay only via submit_payment()
create policy payments_select on public.payments for select to authenticated
  using (seller_id = auth.uid() or public.is_admin());

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());
drop policy if exists reports_admin on public.reports;
create policy reports_admin on public.reports for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 10. STORAGE: product photos (public links) and payment proofs (private) ----
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('listing-photos', 'listing-photos', true,  2097152, array['image/jpeg','image/png','image/webp']),
  ('payment-proofs', 'payment-proofs', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos read" on storage.objects;
create policy "photos read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'listing-photos');
drop policy if exists "photos upload own" on storage.objects;
create policy "photos upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos delete own" on storage.objects;
create policy "photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "proofs upload own" on storage.objects;
create policy "proofs upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "proofs read own or admin" on storage.objects;
create policy "proofs read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 11. MAKE YOURSELF ADMIN (run AFTER you create your own account on the site) ---
-- Change the email, remove the two dashes at the start, then run only this line:
-- update public.profiles set role = 'admin' where email = 'YOU@EXAMPLE.COM';
