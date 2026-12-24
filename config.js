// ============================================================
// Konfigurasi proyek Supabase Bendahara Kegiatan.
// Proyeknya SAMA dengan Aplikasi Bendahara Sekolah, jadi akun
// pengguna yang sama bisa dipakai di kedua aplikasi.
// Kunci publishable/anon aman ditaruh di sini karena data
// dijaga oleh Row Level Security. JANGAN PERNAH menaruh
// service_role/secret key di file ini atau di repositori.
// ============================================================
window.APP_CONFIG = {
  SUPABASE_URL: "https://gjharwrsrmlekpzmtthf.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_gxLB1LlqcrWaITHvmgGHsA_l_nDK5Xv",
  // Nomor WhatsApp bot bendahara (format internasional tanpa "+",
  // contoh "6281234567890"). Kosongkan bila bot belum dipasang;
  // petunjuk hubung di menu Tim tetap tampil secara umum.
  WA_BOT_NUMBER: "",
};
