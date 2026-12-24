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
- **Rincian Honor** — menu **Honor** per kegiatan: daftar penerima honor
  panitia (nama, jabatan kepanitiaan, nominal, catatan) dengan total honor
  terhitung otomatis. Isi cepat: tambah banyak nama sekaligus (satu nama
  per baris) dengan jabatan dan nominal bawaan, plus pola nominal per
  jabatan (Ketua/Sekretaris/Bendahara/Anggota) yang diterapkan ke daftar.
  Bendahara bisa menambah/mengubah/menghapus, ketua hanya melihat. Honor
  hanya rincian — tidak mengubah transaksi, laporan, maupun saldo.
- **Ekspor CSV**, pencarian/filter transaksi, jejak perubahan otomatis.
- **Bot WhatsApp (opsional)** — bendahara mencatat lewat chat WA resmi
  (Meta Cloud API): foto struk ber-caption `keluar 177rb Konsumsi rapat`,
  album 2 foto struk + barang, foto barang menyusul ber-caption `barang`,
  `masuk 5jt ...`, `saldo`, `kegiatan`, `pakai <nomor>`, `batal`.
  Nomor WA dihubungkan sekali dengan kode dari menu **Tim > Bot WhatsApp**;
  nomor yang belum terhubung tidak bisa menulis data. Pesan masuk gratis,
  balasan bot 1.000 pertama/bulan gratis per nomor (skala panitia praktis
  gratis). Panduan pasang di bawah.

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
6. Instalasi lama: jalankan sekali
   [`supabase/tambah-honor.sql`](supabase/tambah-honor.sql) di SQL Editor
   yang sama untuk mengaktifkan menu **Honor** (satu tabel penerima honor
   per kegiatan; tanpa ini menu Honor menampilkan petunjuk pemasangannya
   dan menu lain tetap jalan).
7. Bila perlu, tambahkan alamat Pages aplikasi ini ke Supabase
   Authentication → URL Configuration → Redirect URLs, agar tautan konfirmasi
   email pendaftaran mengarah ke aplikasi yang benar.

## Memasang bot WhatsApp (opsional, pemilik aplikasi)

Bot memakai **WhatsApp Cloud API resmi Meta** dan berjalan sebagai
Supabase Edge Function [`supabase/functions/wa-bot/index.ts`](supabase/functions/wa-bot/index.ts)
di proyek Supabase yang sama. Urutannya:

1. **Jalankan SQL bot**: Dashboard Supabase → SQL Editor → New query →
   tempel seluruh [`supabase/tambah-bot-wa.sql`](supabase/tambah-bot-wa.sql)
   → Run (sekali saja, aman diulang).
2. **Buat aplikasi Meta**: buka [Meta for Developers](https://developers.facebook.com/apps)
   → Create App → tipe **Business** → beri nama, mis. "Bendahara Kegiatan".
   Di dalam aplikasi, tambahkan produk **WhatsApp** (Set up).
3. **Nomor uji gratis untuk percobaan**: menu WhatsApp → API Setup sudah
   menyediakan nomor uji Meta dan token sementara 24 jam. Tambahkan nomor
   WA-mu sendiri sebagai penerima uji (Add phone number, verifikasi kode),
   catat **Phone Number ID** dan **Temporary access token**-nya.
4. **Pasang Edge Function**: Dashboard Supabase → Edge Functions →
   Deploy a new function → nama persis `wa-bot` → tempel seluruh isi
   `supabase/functions/wa-bot/index.ts` → Deploy. (Alternatif CLI:
   `supabase functions deploy wa-bot --no-verify-jwt`.)
   **Matikan "Verify JWT"** untuk function ini — webhook Meta tidak
   membawa JWT Supabase; keamanan dijaga tanda tangan Meta + kode hubung.
5. **Isi secrets**: Edge Functions → wa-bot → Secrets, tambahkan:
   - `WA_VERIFY_TOKEN` — kata sandi buatanmu sendiri, mis. rangkaian acak
     panjang (dipakai lagi di langkah 6, harus sama persis).
   - `WA_ACCESS_TOKEN` — token dari langkah 3 (nanti diganti token permanen).
   - `WA_PHONE_NUMBER_ID` — Phone Number ID dari langkah 3.
   - `WA_APP_SECRET` — App settings → Basic → App Secret aplikasi Meta.
   `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` otomatis tersedia di
   Edge Function; **jangan** menaruh service role key di repo/frontend.
6. **Daftarkan webhook**: di Meta, WhatsApp → Configuration → Webhook →
   Edit: Callback URL =
   `https://<project-ref>.supabase.co/functions/v1/wa-bot`
   (project-ref sama dengan alamat Supabase di `config.js`),
   Verify token = nilai `WA_VERIFY_TOKEN` tadi → Verify and save.
   Lalu Webhook fields → Subscribe field **`messages`**.
7. **Uji**: di aplikasi web buka menu **Tim > Bot WhatsApp > Buat kode
   hubung**, kirim `hubung <kode>` dari WA-mu ke nomor uji bot. Setelah
   dibalas "Terhubung!", coba `keluar 177rb Konsumsi rapat`, kirim foto
   struk ber-caption pengeluaran, album 2 foto, lalu `saldo`.
8. **Produksi (nomor asli)**: di Meta, WhatsApp → API Setup → Add phone
   number: daftarkan nomor khusus bot (belum terpakai di WhatsApp biasa/
   Business app), selesaikan **verifikasi bisnis** (Business verification)
   agar batas kirim naik, buat **token permanen** lewat System User
   (Business settings → System users → Generate token, izin
   `whatsapp_business_messaging`), lalu perbarui secrets
   `WA_ACCESS_TOKEN` + `WA_PHONE_NUMBER_ID` dengan nomor asli.
   Terakhir isi `WA_BOT_NUMBER` di `config.js` (format `628...` tanpa `+`)
   agar tombol "Buka WhatsApp" muncul di menu Tim.

Catatan biaya: pesan masuk dari bendahara **gratis**; balasan bot
**1.000 pesan pertama tiap bulan gratis** per nomor, selebihnya sekitar
Rp357/balasan (tarif Indonesia). Tanpa perantara berbayar, skala panitia
sekolah praktis Rp0. Jangan memakai bot WA tidak resmi (scan QR WA Web):
melanggar ketentuan WhatsApp dan nomor bisa diblokir permanen.

## Catatan keamanan & kuota

- Kunci yang ada di `config.js` adalah **publishable/anon key** yang memang
  dirancang untuk publik; keamanan data dijaga Row Level Security di database
  dan kebijakan bucket foto. **Jangan pernah** menaruh `service_role`/secret
  key di repositori ini.
- Kode undangan hanya disimpan sebagai hash SHA-256 dan hanya tampil sekali
  saat dibuat. Kode hubung bot WhatsApp juga begitu (berlaku 15 menit);
  tabel `wa_*` hanya bisa diakses service role di Edge Function, aplikasi
  web hanya lewat RPC yang memeriksa peran bendahara.
- Paket gratis Supabase: database 500 MB dan penyimpanan foto 1 GB, cukup
  untuk ribuan transaksi dan foto struk yang sudah diperkecil. Proyek gratis
  bisa dijeda bila seminggu tanpa aktivitas; data tidak hilang dan bisa
  dilanjutkan (Resume) dari dashboard.
- Menghapus transaksi ikut menghapus foto lampirannya dari penyimpanan.

## Teknologi

HTML/CSS/JavaScript vanilla tanpa build step (GitHub Pages) +
Supabase Auth, Postgres (RLS), dan Storage.
