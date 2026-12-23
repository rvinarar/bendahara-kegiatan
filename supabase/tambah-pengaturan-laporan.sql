-- ============================================================
-- Bendahara Kegiatan — TAMBAHAN: Pengaturan Laporan
-- (kop surat + logo, nama ketua panitia/kepala sekolah/
-- bendahara, kota tanda tangan, jumlah & harga satuan)
--
-- Cara pakai: Supabase Dashboard > SQL Editor > New query >
-- tempel SELURUH file ini > Run. Aman dijalankan sekali
-- (boleh diulang, tidak mengubah/menghapus data yang ada).
-- Hanya menambah kolom pada tabel kegiatan_*; tabel aplikasi
-- bendahara sekolah tidak disentuh. RLS dan grant yang sudah
-- ada tetap berlaku: hanya bendahara kegiatan yang bisa
-- mengubah pengaturan ini, ketua hanya bisa melihat laporan.
-- Logo kop disimpan di bucket privat "kegiatan-lampiran"
-- yang sudah ada, dengan path diawali id kegiatan.
-- ============================================================

-- Kop surat & tanda tangan laporan, per kegiatan.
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

-- Jumlah & harga satuan transaksi (opsional; total tetap amount).
alter table public.kegiatan_transactions add column if not exists quantity numeric;
alter table public.kegiatan_transactions add column if not exists unit_price numeric;

-- Pastikan izin dasar tabel tetap ada (tanpa ini muncul
-- "permission denied for table ..." walau RLS sudah benar).
grant select, insert, update, delete on public.kegiatan_events to authenticated;
grant select, insert, update, delete on public.kegiatan_transactions to authenticated;
