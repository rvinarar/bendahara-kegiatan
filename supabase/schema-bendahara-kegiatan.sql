-- ============================================================
-- Bendahara Kegiatan — skema TAMBAHAN untuk proyek Supabase
-- yang SAMA dengan Aplikasi Bendahara Sekolah.
--
-- Cara pakai: Supabase Dashboard > SQL Editor > New query >
-- tempel SELURUH file ini > Run. Aman dijalankan sekali;
-- tabel aplikasi bendahara sekolah tidak diubah sama sekali.
-- Akun pengguna juga sama (Supabase Auth yang sama), jadi
-- bendahara yang sudah daftar di aplikasi sekolah bisa
-- langsung masuk ke aplikasi ini dengan email & kata sandi
-- yang sama.
--
-- Keamanan: semua tabel berawalan kegiatan_ memakai Row Level
-- Security. Data tiap kegiatan terisolasi: hanya anggota
-- kegiatan yang bisa melihat, hanya peran "bendahara" yang
-- bisa mengubah. Peran "ketua" hanya bisa melihat.
-- Foto struk/barang disimpan di bucket privat
-- "kegiatan-lampiran" dengan path diawali id kegiatan.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Tabel ----------
create table if not exists public.kegiatan_events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  event_date date,
  location text not null default '',
  status text not null default 'berjalan' check (status in ('berjalan','selesai')),
  -- Pengaturan laporan: kop surat + tanda tangan (semua opsional).
  org_name text,
  school_name text,
  npsn text,
  address text,
  contact text,
  chair_name text,
  principal_name text,
  treasurer_name text,
  city text,
  logo_path text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.kegiatan_members (
  event_id uuid not null references public.kegiatan_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('bendahara','ketua')),
  display_name text not null default '',
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table if not exists public.kegiatan_transactions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.kegiatan_events(id) on delete cascade,
  type text not null check (type in ('masuk','keluar')),
  txn_date date not null default current_date,
  description text not null,
  category text not null default 'Lainnya',
  amount numeric(16,2) not null check (amount > 0),
  quantity numeric,
  unit_price numeric,
  note text not null default '',
  receipt_path text,
  item_photo_path text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.kegiatan_invites (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.kegiatan_events(id) on delete cascade,
  role text not null check (role in ('bendahara','ketua')),
  code_hash text not null unique,
  expires_at timestamptz not null default (now() + interval '7 days'),
  used_by uuid references auth.users(id),
  used_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.kegiatan_honor (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.kegiatan_events(id) on delete cascade,
  name text not null,
  position text not null default 'Anggota',
  amount numeric(16,2) not null default 0 check (amount >= 0),
  note text not null default '',
  sort_order integer not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.kegiatan_audit_log (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.kegiatan_events(id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Instalasi lama yang menjalankan ulang file ini: tambahkan kolom
-- pengaturan laporan & jumlah/harga satuan bila belum ada.
alter table public.kegiatan_events add column if not exists org_name text;
alter table public.kegiatan_events add column if not exists school_name text;
alter table public.kegiatan_events add column if not exists npsn text;
alter table public.kegiatan_events add column if not exists address text;
alter table public.kegiatan_events add column if not exists contact text;
alter table public.kegiatan_events add column if not exists chair_name text;
alter table public.kegiatan_events add column if not exists principal_name text;
alter table public.kegiatan_events add column if not exists treasurer_name text;
alter table public.kegiatan_events add column if not exists city text;
alter table public.kegiatan_events add column if not exists logo_path text;
alter table public.kegiatan_transactions add column if not exists quantity numeric;
alter table public.kegiatan_transactions add column if not exists unit_price numeric;

create index if not exists idx_kegiatan_members_user on public.kegiatan_members(user_id);
create index if not exists idx_kegiatan_txn_event on public.kegiatan_transactions(event_id, txn_date);
create index if not exists idx_kegiatan_audit_event on public.kegiatan_audit_log(event_id, created_at desc);
create index if not exists idx_kegiatan_honor_event
  on public.kegiatan_honor(event_id, sort_order, created_at);

-- ---------- Fungsi pembantu (security definer agar RLS tidak rekursif) ----------
create or replace function public.kegiatan_is_member(ev uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kegiatan_members
                 where event_id = ev and user_id = auth.uid());
$$;

create or replace function public.kegiatan_member_role(ev uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from public.kegiatan_members
  where event_id = ev and user_id = auth.uid();
$$;

create or replace function public.kegiatan_can_edit(ev uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.kegiatan_member_role(ev) = 'bendahara';
$$;

-- Ambil id kegiatan dari path foto "event_id/transaksi_id/berkas.jpg"
-- dengan aman (null bila formatnya tidak dikenal).
create or replace function public.kegiatan_path_event(p text)
returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  return split_part(p, '/', 1)::uuid;
exception when others then
  return null;
end;
$$;

-- ---------- Aktifkan RLS ----------
alter table public.kegiatan_events enable row level security;
alter table public.kegiatan_members enable row level security;
alter table public.kegiatan_transactions enable row level security;
alter table public.kegiatan_invites enable row level security;
alter table public.kegiatan_audit_log enable row level security;
alter table public.kegiatan_honor enable row level security;

-- ---------- Kebijakan RLS ----------
drop policy if exists kegiatan_events_select on public.kegiatan_events;
create policy kegiatan_events_select on public.kegiatan_events for select to authenticated
  using (public.kegiatan_is_member(id));
drop policy if exists kegiatan_events_update on public.kegiatan_events;
create policy kegiatan_events_update on public.kegiatan_events for update to authenticated
  using (public.kegiatan_can_edit(id)) with check (public.kegiatan_can_edit(id));
drop policy if exists kegiatan_events_delete on public.kegiatan_events;
create policy kegiatan_events_delete on public.kegiatan_events for delete to authenticated
  using (public.kegiatan_can_edit(id) and created_by = auth.uid());
-- Insert kegiatan hanya lewat RPC kegiatan_create_event.

drop policy if exists kegiatan_members_select on public.kegiatan_members;
create policy kegiatan_members_select on public.kegiatan_members for select to authenticated
  using (public.kegiatan_is_member(event_id));
drop policy if exists kegiatan_members_update on public.kegiatan_members;
create policy kegiatan_members_update on public.kegiatan_members for update to authenticated
  using (public.kegiatan_can_edit(event_id)) with check (public.kegiatan_can_edit(event_id));
drop policy if exists kegiatan_members_delete on public.kegiatan_members;
create policy kegiatan_members_delete on public.kegiatan_members for delete to authenticated
  using (public.kegiatan_can_edit(event_id) and user_id <> auth.uid());
-- Insert anggota hanya lewat RPC kegiatan_create_event / kegiatan_redeem_invite.

drop policy if exists kegiatan_txn_select on public.kegiatan_transactions;
create policy kegiatan_txn_select on public.kegiatan_transactions for select to authenticated
  using (public.kegiatan_is_member(event_id));
drop policy if exists kegiatan_txn_insert on public.kegiatan_transactions;
create policy kegiatan_txn_insert on public.kegiatan_transactions for insert to authenticated
  with check (public.kegiatan_can_edit(event_id) and created_by = auth.uid());
drop policy if exists kegiatan_txn_update on public.kegiatan_transactions;
create policy kegiatan_txn_update on public.kegiatan_transactions for update to authenticated
  using (public.kegiatan_can_edit(event_id))
  with check (public.kegiatan_can_edit(event_id));
drop policy if exists kegiatan_txn_delete on public.kegiatan_transactions;
create policy kegiatan_txn_delete on public.kegiatan_transactions for delete to authenticated
  using (public.kegiatan_can_edit(event_id));

drop policy if exists kegiatan_invites_select on public.kegiatan_invites;
create policy kegiatan_invites_select on public.kegiatan_invites for select to authenticated
  using (public.kegiatan_can_edit(event_id));
drop policy if exists kegiatan_invites_insert on public.kegiatan_invites;
create policy kegiatan_invites_insert on public.kegiatan_invites for insert to authenticated
  with check (public.kegiatan_can_edit(event_id) and created_by = auth.uid()
              and used_by is null and used_at is null);
drop policy if exists kegiatan_invites_delete on public.kegiatan_invites;
create policy kegiatan_invites_delete on public.kegiatan_invites for delete to authenticated
  using (public.kegiatan_can_edit(event_id) and used_at is null);
-- Penukaran kode hanya lewat RPC kegiatan_redeem_invite.

drop policy if exists kegiatan_audit_select on public.kegiatan_audit_log;
create policy kegiatan_audit_select on public.kegiatan_audit_log for select to authenticated
  using (public.kegiatan_is_member(event_id));
-- Insert audit hanya lewat trigger/RPC (security definer).

drop policy if exists kegiatan_honor_select on public.kegiatan_honor;
create policy kegiatan_honor_select on public.kegiatan_honor for select to authenticated
  using (public.kegiatan_is_member(event_id));
drop policy if exists kegiatan_honor_insert on public.kegiatan_honor;
create policy kegiatan_honor_insert on public.kegiatan_honor for insert to authenticated
  with check (public.kegiatan_can_edit(event_id));
drop policy if exists kegiatan_honor_update on public.kegiatan_honor;
create policy kegiatan_honor_update on public.kegiatan_honor for update to authenticated
  using (public.kegiatan_can_edit(event_id))
  with check (public.kegiatan_can_edit(event_id));
drop policy if exists kegiatan_honor_delete on public.kegiatan_honor;
create policy kegiatan_honor_delete on public.kegiatan_honor for delete to authenticated
  using (public.kegiatan_can_edit(event_id));

-- ---------- Jejak perubahan otomatis ----------
create or replace function public.kegiatan_log_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ev uuid;
  eid text;
  row_json jsonb;
begin
  if tg_op = 'DELETE' then
    row_json := to_jsonb(old); eid := old.id::text;
  else
    row_json := to_jsonb(new); eid := new.id::text;
  end if;
  ev := coalesce((row_json ->> 'event_id')::uuid, (row_json ->> 'id')::uuid);
  if ev is not null and exists (select 1 from public.kegiatan_events where id = ev) then
    insert into public.kegiatan_audit_log (event_id, actor_id, action, entity, entity_id, detail)
    values (ev, auth.uid(), lower(tg_op), tg_table_name, eid,
            jsonb_build_object('label', coalesce(row_json ->> 'description', row_json ->> 'name', '')));
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists kegiatan_audit_txn on public.kegiatan_transactions;
create trigger kegiatan_audit_txn after insert or update or delete on public.kegiatan_transactions
  for each row execute function public.kegiatan_log_audit();
drop trigger if exists kegiatan_audit_event on public.kegiatan_events;
create trigger kegiatan_audit_event after update on public.kegiatan_events
  for each row execute function public.kegiatan_log_audit();

-- ---------- RPC: buat kegiatan ----------
create or replace function public.kegiatan_create_event(
  p_name text, p_description text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare ev uuid;
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  if length(trim(p_name)) = 0 then raise exception 'Nama kegiatan wajib diisi'; end if;

  -- Profil bersama dengan aplikasi bendahara sekolah.
  insert into public.profiles (id, display_name) values (auth.uid(), coalesce(p_display_name,''))
  on conflict (id) do update set display_name = excluded.display_name
    where public.profiles.display_name = '';

  insert into public.kegiatan_events (name, description, created_by)
  values (trim(p_name), coalesce(p_description,''), auth.uid()) returning id into ev;

  insert into public.kegiatan_members (event_id, user_id, role, display_name)
  values (ev, auth.uid(), 'bendahara', coalesce(p_display_name,''));

  insert into public.kegiatan_audit_log (event_id, actor_id, action, entity, entity_id, detail)
  values (ev, auth.uid(), 'create', 'kegiatan_events', ev::text,
          jsonb_build_object('label', trim(p_name)));
  return ev;
end;
$$;

-- ---------- RPC: tukar kode undangan ----------
create or replace function public.kegiatan_redeem_invite(p_code text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  inv public.kegiatan_invites%rowtype;
  h text := encode(digest(trim(p_code), 'sha256'), 'hex');
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  select * into inv from public.kegiatan_invites
  where code_hash = h and used_at is null and expires_at > now()
  for update;
  if not found then raise exception 'Kode undangan tidak valid atau sudah kedaluwarsa'; end if;

  insert into public.profiles (id, display_name) values (auth.uid(), coalesce(p_display_name,''))
  on conflict (id) do update set display_name = excluded.display_name
    where public.profiles.display_name = '';

  insert into public.kegiatan_members (event_id, user_id, role, display_name)
  values (inv.event_id, auth.uid(), inv.role, coalesce(p_display_name,''))
  on conflict (event_id, user_id) do nothing;

  update public.kegiatan_invites set used_by = auth.uid(), used_at = now() where id = inv.id;

  insert into public.kegiatan_audit_log (event_id, actor_id, action, entity, entity_id, detail)
  values (inv.event_id, auth.uid(), 'join', 'kegiatan_members', auth.uid()::text,
          jsonb_build_object('label', inv.role));
  return inv.event_id;
end;
$$;

-- ---------- Bucket foto privat ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kegiatan-lampiran', 'kegiatan-lampiran', false, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists kegiatan_lampiran_select on storage.objects;
create policy kegiatan_lampiran_select on storage.objects for select to authenticated
  using (bucket_id = 'kegiatan-lampiran'
         and public.kegiatan_is_member(public.kegiatan_path_event(name)));
drop policy if exists kegiatan_lampiran_insert on storage.objects;
create policy kegiatan_lampiran_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'kegiatan-lampiran'
              and public.kegiatan_can_edit(public.kegiatan_path_event(name)));
drop policy if exists kegiatan_lampiran_update on storage.objects;
create policy kegiatan_lampiran_update on storage.objects for update to authenticated
  using (bucket_id = 'kegiatan-lampiran'
         and public.kegiatan_can_edit(public.kegiatan_path_event(name)))
  with check (bucket_id = 'kegiatan-lampiran'
              and public.kegiatan_can_edit(public.kegiatan_path_event(name)));
drop policy if exists kegiatan_lampiran_delete on storage.objects;
create policy kegiatan_lampiran_delete on storage.objects for delete to authenticated
  using (bucket_id = 'kegiatan-lampiran'
         and public.kegiatan_can_edit(public.kegiatan_path_event(name)));

-- ---------- Izin dasar tabel (WAJIB; tanpa ini muncul
-- "permission denied for table ..." walau RLS sudah benar) ----------
grant select, insert, update, delete on public.kegiatan_events to authenticated;
grant select, insert, update, delete on public.kegiatan_members to authenticated;
grant select, insert, update, delete on public.kegiatan_transactions to authenticated;
grant select, insert, update, delete on public.kegiatan_invites to authenticated;
grant select, insert, update, delete on public.kegiatan_audit_log to authenticated;
grant select, insert, update, delete on public.kegiatan_honor to authenticated;

revoke all on function public.kegiatan_create_event(text,text,text) from public, anon;
revoke all on function public.kegiatan_redeem_invite(text,text) from public, anon;
grant execute on function public.kegiatan_create_event(text,text,text) to authenticated;
grant execute on function public.kegiatan_redeem_invite(text,text) to authenticated;
