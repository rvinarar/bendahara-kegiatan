-- ============================================================
-- Bendahara Kegiatan — fitur Rincian Honor (sederhana).
--
-- Cara pakai: Supabase Dashboard > SQL Editor > New query >
-- tempel SELURUH file ini > Run. Aman dijalankan sekali
-- (boleh diulang). Jalankan SETELAH schema-bendahara-kegiatan.sql.
--
-- Isi: satu tabel kegiatan_honor berisi penerima honor per
-- kegiatan (nama, jabatan kepanitiaan, nominal, catatan,
-- urutan tampil). Honor hanya rincian: TIDAK mengubah
-- transaksi, laporan, maupun saldo kegiatan sama sekali.
--
-- Keamanan mengikuti pola kegiatan: anggota bisa melihat,
-- hanya peran "bendahara" yang bisa mengubah. Ketua lihat saja.
-- ============================================================

create extension if not exists pgcrypto;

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

create index if not exists idx_kegiatan_honor_event
  on public.kegiatan_honor(event_id, sort_order, created_at);

alter table public.kegiatan_honor enable row level security;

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

-- Izin dasar tabel (tanpa ini muncul "permission denied").
grant select, insert, update, delete on public.kegiatan_honor to authenticated;
