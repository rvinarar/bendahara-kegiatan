# 🌸 Bendahara Kegiatan

Aplikasi web untuk **bendahara kegiatan/panitia**: catat uang masuk dan keluar,
lampirkan **foto struk/resi** dan **foto barang pembelian** pada transaksi
pengeluaran (uang masuk tanpa lampiran foto),
lalu cetak **laporan keuangan kegiatan** lengkap dengan lampiran fotonya.

Aplikasi ini memakai **proyek Supabase yang sama** dengan
[Aplikasi Bendahara Sekolah](https://github.com/rvinarar/aplikasi-bendahara-sekolah),
jadi akun yang sudah terdaftar di sana bisa langsung masuk di sini dengan
email dan kata sandi yang sama. Data tiap kegiatan terisolasi: hanya anggota
kegiatan yang bisa melihat, hanya bendahara yang bisa mengubah, ketua hanya
bisa melihat.

## Fitur

- **Per kegiatan** — buat kegiatan, undang anggota panitia dengan kode sekali
  pakai (berlaku 7 hari), peran bendahara (bisa ubah) dan ketua (lihat saja).
- **Uang masuk / keluar** — tanggal, keterangan, nominal, catatan;
  total dan saldo kegiatan terhitung otomatis; peringatan pengeluaran yang
  belum ada foto struknya.
- **Lampiran foto pengeluaran** — pada uang keluar saja (uang masuk tanpa
  lampiran foto), foto struk/resi dan foto barang bisa
  diambil langsung dengan **kamera HP** (tombol 📷 Ambil foto) atau dipilih
  dari galeri, otomatis
  diperkecil di browser (maks ±1280px) agar hemat kuota, disimpan di bucket
  privat dan ditampilkan lewat tautan bertanda tangan (signed URL).
- **Pengaturan laporan per kegiatan** — kop surat bawaan SMP Islam
  Darussalam Palangka Raya (yayasan, sekolah, NPNS, alamat, telepon/email,
  kota, nama kepala sekolah) yang bisa diedit/dikosongkan sekolah lain,
  plus **logo kop bawaan Darussalam HD transparan yang otomatis tampil**
  (tertanam di `app.js`, tanpa file gambar terpisah) dan bisa
  diganti dengan upload logo sendiri (menghapus upload kembali ke logo
  bawaan), nama ketua panitia
  dan bendahara. Hanya bendahara yang bisa mengubah.
- **Laporan unduh PDF / Word / Excel** — kop surat berlogo, judul rincian
  pengeluaran kegiatan, tabel uang masuk dan pengeluaran
  (No, Tanggal, Uraian, Jumlah, Harga, Total), ringkasan saldo, blok tanda tangan ketua panitia, bendahara, dan
  "Mengetahui, Kepala Satuan SMP Islam Darussalam / Palangka Raya"
  yang dijaga utuh tidak terputus antarhalaman,
  lalu lampiran foto barang dan struk pengeluaran
  berurutan bernomor mulai halaman baru (di PDF/Word; Excel berisi tabel dan tanda tangannya).
  Word diunduh sebagai file **.docx asli** (pustaka
  [docx](https://docx.js.org/) dimuat dari CDN hanya saat tombol Unduh Word
  ditekan; bila gagal dimuat, aplikasi memberi tahu dan menyarankan PDF).
  Excel diunduh sebagai file **.xlsx berformat** (pustaka
  [ExcelJS](https://github.com/exceljs/exceljs) dimuat dari CDN hanya saat
  tombol Unduh Excel ditekan) lengkap dengan kop berlogo, tabel bergaris
  berarsir, angka Rp berformat ribuan, blok tanda tangan, dan pengaturan
  cetak A4 muat lebar satu halaman; bila gagal dimuat, aplikasi memberi
  tahu dan menyarankan PDF/Word.
  Foto lampiran disematkan langsung ke file PDF/Word; bila ada foto yang
  gagal dimuat, lampirannya ditandai jelas dan aplikasi memberi tahu
  untuk mengunduh ulang. Tabel transaksi tampil sebagai kartu di HP
  agar tidak melebar keluar layar.
- **Ekspor CSV**, pencarian/filter transaksi, jejak perubahan otomatis.

## Cara memasang (pemilik aplikasi)

1. **Buat repositori GitHub** bernama `bendahara-kegiatan` (Public, kosong —
   jangan centang README/.gitignore/license), unggah seluruh isi folder ini
   ke branch `main`.
2. **Aktifkan GitHub Pages**: repositori → Settings → Pages →
   Deploy from a branch → `main` / (root) → Save.
   Alamatnya menjadi `https://<username>.github.io/bendahara-kegiatan/`.
3. **Jalankan skema tambahan** di proyek Supabase yang sama dengan aplikasi
   bendahara sekolah: Dashboard → SQL Editor → New query → tempel seluruh isi
   [`supabase/schema-bendahara-kegiatan.sql`](supabase/schema-bendahara-kegiatan.sql)
   → Run. File ini hanya menambah tabel berawalan `kegiatan_` dan bucket foto
   privat `kegiatan-lampiran`; tabel aplikasi sekolah tidak diubah.
4. **Isi `config.js`** dengan Project URL dan anon/publishable key proyek
   Supabase tersebut (sama persis dengan aplikasi bendahara sekolah), lalu
   unggah ulang.
5. Instalasi lama yang sudah menjalankan skema di atas sebelum fitur
   pengaturan laporan ada: jalankan sekali
   [`supabase/tambah-pengaturan-laporan.sql`](supabase/tambah-pengaturan-laporan.sql)
   di SQL Editor yang sama (hanya menambah kolom kop/tanda tangan/logo dan
   jumlah/harga satuan, data tidak berubah).
6. Bila perlu, tambahkan alamat Pages aplikasi ini ke Supabase
   Authentication → URL Configuration → Redirect URLs, agar tautan konfirmasi
   email pendaftaran mengarah ke aplikasi yang benar.

## Catatan keamanan & kuota

- Kunci yang ada di `config.js` adalah **publishable/anon key** yang memang
  dirancang untuk publik; keamanan data dijaga Row Level Security di database
  dan kebijakan bucket foto. **Jangan pernah** menaruh `service_role`/secret
  key di repositori ini.
- Kode undangan hanya disimpan sebagai hash SHA-256 dan hanya tampil sekali
  saat dibuat.
- Paket gratis Supabase: database 500 MB dan penyimpanan foto 1 GB, cukup
  untuk ribuan transaksi dan foto struk yang sudah diperkecil. Proyek gratis
  bisa dijeda bila seminggu tanpa aktivitas; data tidak hilang dan bisa
  dilanjutkan (Resume) dari dashboard.
- Menghapus transaksi ikut menghapus foto lampirannya dari penyimpanan.

## Teknologi

HTML/CSS/JavaScript vanilla tanpa build step (GitHub Pages) +
Supabase Auth, Postgres (RLS), dan Storage.
