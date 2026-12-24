-- ============================================================
-- Bendahara Kegiatan — tabel BOT WHATSAPP (Meta Cloud API resmi).
--
-- Cara pakai: Supabase Dashboard > SQL Editor > New query >
-- tempel SELURUH file ini > Run. Aman dijalankan sekali
-- (dan aman diulang); tabel kegiatan yang sudah ada tidak
-- diubah. Prasyarat: supabase/schema-bendahara-kegiatan.sql
-- sudah pernah dijalankan di proyek yang sama.
--
-- Keamanan: semua tabel wa_* memakai Row Level Security dan
-- TIDAK punya kebijakan untuk pengguna biasa — hanya service
-- role (Edge Function wa-bot) yang bisa mengakses langsung.
-- Aplikasi web hanya boleh lewat tiga RPC di bawah:
--   wa_create_link_code(event)  -> buat kode hubung sekali pakai
--   wa_my_link_status()         -> lihat nomor WA terhubung
--   wa_unlink()                 -> putuskan hubungan
-- Kode hubung hanya disimpan sebagai hash SHA-256, sama
-- seperti kode undangan kegiatan.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Tabel ----------
-- Satu nomor WA terhubung ke satu akun; active_event_id adalah
-- kegiatan tujuan pencatatan bot saat ini (bisa diganti lewat
-- perintah "pakai <nomor/nama>" di WA).
create table if not exists public.wa_links (
  phone text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  active_event_id uuid references public.kegiatan_events(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Kode hubung sekali pakai yang dibuat dari aplikasi web
-- (menu Tim > Bot WhatsApp), berlaku singkat.
create table if not exists public.wa_link_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.kegiatan_events(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  used_at timestamptz,
  used_phone text,
  created_at timestamptz not null default now()
);

-- Transaksi yang dibuat bot, agar perintah "batal" hanya
-- membatalkan transaksi buatan bot (bukan dari aplikasi web)
-- dan foto "barang" menyusul menempel ke transaksi yang benar.
create table if not exists public.wa_bot_transactions (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.kegiatan_events(id) on delete cascade,
  txn_id uuid not null,
  wa_message_id text,
  undone_at timestamptz,
  created_at timestamptz not null default now()
);

-- Penanda album 2 foto: setelah foto struk ber-caption
-- "keluar ..." tercatat, foto berikutnya dari nomor yang sama
-- tanpa caption (dalam masa berlaku singkat) dianggap foto
-- barang untuk transaksi ini.
create table if not exists public.wa_pending_photos (
  phone text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.kegiatan_events(id) on delete cascade,
  txn_id uuid not null,
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  created_at timestamptz not null default now()
);

-- Anti-duplikat: Meta bisa mengirim webhook yang sama dua kali.
create table if not exists public.wa_processed_messages (
  message_id text primary key,
  phone text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_wa_links_user on public.wa_links(user_id);
create index if not exists idx_wa_bot_txn_phone
  on public.wa_bot_transactions(phone, created_at desc);
create index if not exists idx_wa_link_codes_user
  on public.wa_link_codes(user_id, created_at desc);

-- ---------- RLS: hanya service role ----------
alter table public.wa_links enable row level security;
alter table public.wa_link_codes enable row level security;
alter table public.wa_bot_transactions enable row level security;
alter table public.wa_pending_photos enable row level security;
alter table public.wa_processed_messages enable row level security;
-- Sengaja TANPA kebijakan untuk anon/authenticated: akses
-- langsung ditolak. Service role melewati RLS (dipakai Edge
-- Function wa-bot saja, kuncinya tidak pernah ada di frontend).
revoke all on public.wa_links from anon, authenticated;
revoke all on public.wa_link_codes from anon, authenticated;
revoke all on public.wa_bot_transactions from anon, authenticated;
revoke all on public.wa_pending_photos from anon, authenticated;
revoke all on public.wa_processed_messages from anon, authenticated;
grant all on public.wa_links to service_role;
grant all on public.wa_link_codes to service_role;
grant all on public.wa_bot_transactions to service_role;
grant all on public.wa_pending_photos to service_role;
grant all on public.wa_processed_messages to service_role;

-- ---------- RPC untuk aplikasi web ----------
-- Buat kode hubung sekali pakai (berlaku 15 menit). Hanya
-- bendahara kegiatan itu yang boleh. Kode mentah hanya
-- dikembalikan sekali ini; database menyimpan hash-nya.
create or replace function public.wa_create_link_code(p_event uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  code text;
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  if not public.kegiatan_can_edit(p_event) then
    raise exception 'Hanya bendahara kegiatan ini yang bisa menghubungkan WhatsApp';
  end if;
  -- Kode lama yang belum dipakai untuk akun+kegiatan ini dibatalkan.
  delete from public.wa_link_codes
  where user_id = auth.uid() and event_id = p_event and used_at is null;
  code := 'WA-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 10));
  insert into public.wa_link_codes (code_hash, user_id, event_id)
  values (encode(digest(code, 'sha256'), 'hex'), auth.uid(), p_event);
  return code;
end;
$$;

-- Status hubungan WA milik pengguna yang sedang masuk.
create or replace function public.wa_my_link_status()
returns table (phone text, active_event_id uuid, event_name text)
language sql stable security definer set search_path = public as $$
  select l.phone, l.active_event_id, e.name
  from public.wa_links l
  left join public.kegiatan_events e on e.id = l.active_event_id
  where l.user_id = auth.uid();
$$;

-- Putuskan hubungan WA milik pengguna yang sedang masuk.
create or replace function public.wa_unlink()
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  delete from public.wa_links where user_id = auth.uid();
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.wa_create_link_code(uuid) from public, anon;
revoke all on function public.wa_my_link_status() from public, anon;
revoke all on function public.wa_unlink() from public, anon;
grant execute on function public.wa_create_link_code(uuid) to authenticated;
grant execute on function public.wa_my_link_status() to authenticated;
grant execute on function public.wa_unlink() to authenticated;
