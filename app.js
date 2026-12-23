"use strict";
/* Bendahara Kegiatan — bendahara kegiatan/panitia.
   GitHub Pages + Supabase (proyek yang sama dengan Aplikasi
   Bendahara Sekolah, akun yang sama bisa dipakai).
   Data tiap kegiatan terisolasi lewat Row Level Security,
   foto struk/barang di bucket privat dengan signed URL. */

const cfg = window.APP_CONFIG || {};
const configured =
  cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_URL.includes("ISI_") && !cfg.SUPABASE_ANON_KEY.includes("ISI_");
const sb = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const BUCKET = "kegiatan-lampiran";
/* Logo bawaan kop SMP Islam Darussalam, ditanam sebagai data URI
   (320px, PNG teroptimasi) agar tidak bergantung file gambar
   terpisah di repo. Dipakai otomatis bila kegiatan belum upload
   logo sendiri; upload menggantikannya dan menghapus upload
   kembali ke logo bawaan ini. */
const DEFAULT_LOGO_SRC =
  "data:image/png;base64," +
  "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";
const DEFAULT_LOGO_KEY = "__logo_bawaan_darussalam__";
const logoKey = (ev) => (ev && ev.logo_path) || DEFAULT_LOGO_KEY;

const CATEGORIES = ["Dana kegiatan","Sponsor","Donasi","Iuran peserta","Konsumsi","Transport",
  "ATK","Dekorasi","Dokumentasi","Sewa tempat","Perlengkapan","Hadiah","Lainnya"];
const state = {
  user: null, profile: null, memberships: [], event: null, role: null,
  txns: [], members: [], invites: [], audit: [], photoUrls: {}, logoUrl: "",
  tab: "ringkasan", authMode: "masuk", busy: false,
  filterType: "semua", filterText: "",
};

const $app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rp = (n) => "Rp" + Math.round(Number(n) || 0).toLocaleString("id-ID");
const canEdit = () => state.role === "bendahara";
const fmtDate = (d) => d ? new Date(d + "T00:00:00").toLocaleDateString("id-ID",
  { day: "numeric", month: "long", year: "numeric" }) : "-";
const today = () => new Date().toISOString().slice(0, 10);

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.hidden = false;
  setTimeout(() => { t.hidden = true; }, 3800);
}
function fail(e) {
  console.error(e);
  toast("Gagal: " + (e && e.message ? e.message : "terjadi kesalahan"));
}
function totals() {
  const masuk = state.txns.filter((t) => t.type === "masuk")
    .reduce((s, t) => s + Number(t.amount), 0);
  const keluar = state.txns.filter((t) => t.type === "keluar")
    .reduce((s, t) => s + Number(t.amount), 0);
  const tanpaStruk = state.txns.filter((t) => t.type === "keluar" && !t.receipt_path).length;
  return { masuk, keluar, saldo: masuk - keluar, tanpaStruk };
}

/* ---------------- Layar penyiapan ---------------- */
function renderSetup() {
  $app.innerHTML = `
    <div class="hero">
      <h1>🌸 Bendahara Kegiatan</h1>
      <p>Uang masuk dan keluar kegiatan tercatat rapi, foto struk dan barang
      menempel di tiap transaksi, laporan siap cetak sekali klik.</p>
    </div>
    <div class="card">
      <h2>Satu langkah penyiapan dulu ya</h2>
      <p>Aplikasi ini belum tersambung ke database Supabase. Pemilik aplikasi perlu:</p>
      <ol class="steps">
        <li>Siapkan proyek Supabase (boleh proyek yang sama dengan aplikasi bendahara sekolah).</li>
        <li>Buka <strong>SQL Editor</strong>, jalankan seluruh isi file
            <code>supabase/schema-bendahara-kegiatan.sql</code> dari repositori ini.</li>
        <li>Isi Project URL dan anon/publishable key di file <code>config.js</code>,
            lalu unggah ulang ke GitHub.</li>
      </ol>
      <p class="muted small">Jangan pernah menaruh <em>service_role key</em> di config —
      cukup anon key, data dijaga Row Level Security.</p>
    </div>`;
}

/* ---------------- Autentikasi ---------------- */
function renderAuth() {
  const masuk = state.authMode === "masuk";
  $app.innerHTML = `
    <div class="hero">
      <h1>🌸 Bendahara Kegiatan</h1>
      <p>Buat bendahara kegiatan dan panitia: catat uang masuk dan keluar,
      lampirkan foto struk dan barangnya, lalu cetak laporannya.
      Sudah punya akun Aplikasi Bendahara Sekolah? Masuk saja dengan akun yang sama.</p>
    </div>
    <div class="card" style="max-width:460px;margin:18px auto">
      <div class="tabs" style="margin-top:0">
        <button class="tab ${masuk ? "active" : ""}" id="tab-masuk">Masuk</button>
        <button class="tab ${!masuk ? "active" : ""}" id="tab-daftar">Daftar</button>
      </div>
      <form id="auth-form">
        ${masuk ? "" : `<label>Nama lengkap</label><input name="name" required autocomplete="name" placeholder="Nama Anda">`}
        <label>Email</label>
        <input name="email" type="email" required autocomplete="email" placeholder="nama@email.com">
        <label>Kata sandi</label>
        <input name="password" type="password" required minlength="8"
               autocomplete="${masuk ? "current-password" : "new-password"}"
               placeholder="Minimal 8 karakter">
        <div style="height:16px"></div>
        <button class="btn" style="width:100%" ${state.busy ? "disabled" : ""}>
          ${masuk ? "Masuk" : "Buat akun"}</button>
      </form>
      <p class="muted small">${masuk
        ? "Belum punya akun? Klik tab Daftar. Diundang bendahara kegiatan Anda? Daftar dulu, lalu tukar kode undangannya."
        : "Setelah daftar, Anda bisa membuat kegiatan Anda atau menukar kode undangan dari bendahara."}</p>
    </div>`;
  document.getElementById("tab-masuk").onclick = () => { state.authMode = "masuk"; renderAuth(); };
  document.getElementById("tab-daftar").onclick = () => { state.authMode = "daftar"; renderAuth(); };
  document.getElementById("auth-form").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    state.busy = true; renderAuth();
    try {
      if (masuk) {
        const { error } = await sb.auth.signInWithPassword({
          email: f.get("email"), password: f.get("password") });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({
          email: f.get("email"), password: f.get("password"),
          options: { data: { display_name: f.get("name") } } });
        if (error) throw error;
        if (!data.session) {
          toast("Akun dibuat. Cek email Anda untuk konfirmasi, lalu masuk.");
          state.authMode = "masuk";
        } else {
          await sb.from("profiles").upsert({ id: data.user.id, display_name: f.get("name") });
        }
      }
    } catch (e) { fail(e); }
    state.busy = false;
    await boot();
  };
}

/* ---------------- Belum punya kegiatan ---------------- */
function renderOnboarding() {
  $app.innerHTML = `
    ${topbar()}
    <div class="grid">
      <div class="card">
        <h2>Buat kegiatan baru</h2>
        <p class="muted">Untuk bendahara panitia yang memulai. Setelah dibuat,
        Anda bisa langsung mencatat uang masuk dan keluar.</p>
        <form id="create-event">
          <label>Nama kegiatan</label>
          <input name="name" required placeholder="Contoh: Pentas PAI 2026">
          <label>Keterangan (boleh kosong)</label>
          <input name="description" placeholder="Contoh: Panitia seksi acara">
          <label>Nama Anda</label>
          <input name="display" required value="${esc(state.profile?.display_name || "")}" placeholder="Nama lengkap">
          <div style="height:14px"></div>
          <button class="btn" ${state.busy ? "disabled" : ""}>Buat kegiatan</button>
        </form>
      </div>
      <div class="card">
        <h2>Punya kode undangan?</h2>
        <p class="muted">Bendahara kegiatan Anda bisa memberi kode undangan sekali pakai
        dari menu Tim.</p>
        <form id="redeem">
          <label>Kode undangan</label>
          <input name="code" required placeholder="Tempel kode di sini" autocomplete="off">
          <label>Nama Anda</label>
          <input name="display" required value="${esc(state.profile?.display_name || "")}" placeholder="Nama lengkap">
          <div style="height:14px"></div>
          <button class="btn-soft" ${state.busy ? "disabled" : ""}>Gabung kegiatan</button>
        </form>
      </div>
    </div>`;
  bindTopbar();
  document.getElementById("create-event").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    state.busy = true; renderOnboarding();
    const { error } = await sb.rpc("kegiatan_create_event", {
      p_name: f.get("name"), p_description: f.get("description"),
      p_display_name: f.get("display") });
    state.busy = false;
    if (error) { fail(error); renderOnboarding(); return; }
    toast("Kegiatan dibuat. Selamat mencatat!");
    await boot();
  };
  document.getElementById("redeem").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    state.busy = true; renderOnboarding();
    const { error } = await sb.rpc("kegiatan_redeem_invite", {
      p_code: f.get("code"), p_display_name: f.get("display") });
    state.busy = false;
    if (error) { fail(error); renderOnboarding(); return; }
    toast("Berhasil bergabung.");
    await boot();
  };
}

function topbar() {
  const opts = state.memberships.map((m) =>
    `<option value="${m.event_id}" ${state.event && m.event_id === state.event.id ? "selected" : ""}>
       ${esc(m.kegiatan_events.name)}</option>`).join("");
  return `
  <div class="topbar">
    <div>
      <div class="brand">🌸 Bendahara Kegiatan</div>
      ${state.event ? `<div class="muted small">${esc(state.event.name)} ·
        Anda masuk sebagai <strong>${state.role === "bendahara" ? "Bendahara" : "Ketua"}</strong></div>` : ""}
    </div>
    <div class="row narrow">
      ${state.memberships.length > 1 ? `<select id="event-switch" class="narrow">${opts}</select>` : ""}
      <button class="btn-ghost narrow" id="signout">Keluar</button>
    </div>
  </div>`;
}
function bindTopbar() {
  const so = document.getElementById("signout");
  if (so) so.onclick = async () => { await sb.auth.signOut(); state.event = null; await boot(); };
  const sw = document.getElementById("event-switch");
  if (sw) sw.onchange = async () => { await loadEvent(sw.value); render(); };
}

/* ---------------- Foto: kompres + upload + signed URL ---------------- */
async function compressImage(file) {
  const bmp = await createImageBitmap(file);
  const max = 1280;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
}
async function uploadPhoto(txnId, kind, file) {
  const blob = await compressImage(file);
  const path = `${state.event.id}/${txnId}/${kind}-${Date.now()}.jpg`;
  const { error } = await sb.storage.from(BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}
async function refreshPhotoUrls() {
  const paths = [];
  for (const t of state.txns) {
    if (t.receipt_path) paths.push(t.receipt_path);
    if (t.item_photo_path) paths.push(t.item_photo_path);
  }
  if (state.event?.logo_path) paths.push(state.event.logo_path);
  state.photoUrls = {};
  state.logoUrl = "";
  if (!paths.length) return;
  const { data, error } = await sb.storage.from(BUCKET)
    .createSignedUrls(paths, 60 * 60);
  if (error) { console.error(error); return; }
  for (const row of data || []) if (row.signedUrl) state.photoUrls[row.path] = row.signedUrl;
  if (state.event?.logo_path) state.logoUrl = state.photoUrls[state.event.logo_path] || "";
}

/* Logo kop: perkecil maks 512px, format dipertahankan agar
   PNG transparan tidak rusak jadi JPEG. */
async function resizeLogo(file) {
  const bmp = await createImageBitmap(file);
  const max = 512;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const type = file.type === "image/png" ? "image/png"
    : file.type === "image/webp" ? "image/webp" : "image/jpeg";
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, type, type === "image/png" ? undefined : 0.92));
  return { blob, type, ext };
}
async function uploadLogo(file) {
  const { blob, type, ext } = await resizeLogo(file);
  const path = `${state.event.id}/logo/logo-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from(BUCKET)
    .upload(path, blob, { contentType: type, upsert: false });
  if (error) throw error;
  return path;
}
function thumbs(t) {
  const parts = [];
  if (t.receipt_path && state.photoUrls[t.receipt_path])
    parts.push(`<a href="${state.photoUrls[t.receipt_path]}" target="_blank" rel="noopener"
      title="Foto struk/resi"><img class="thumb" src="${state.photoUrls[t.receipt_path]}" alt="Struk"></a>`);
  if (t.item_photo_path && state.photoUrls[t.item_photo_path])
    parts.push(`<a href="${state.photoUrls[t.item_photo_path]}" target="_blank" rel="noopener"
      title="Foto barang"><img class="thumb" src="${state.photoUrls[t.item_photo_path]}" alt="Barang"></a>`);
  return parts.length ? `<div class="thumbs">${parts.join("")}</div>`
    : (t.type === "keluar" ? `<span class="badge warn">belum ada struk</span>` : "");
}

/* ---------------- Tampilan utama ---------------- */
function render() {
  if (!state.user) return renderAuth();
  if (!state.event) return renderOnboarding();
  $app.innerHTML = `
    ${topbar()}
    <div class="tabs">
      ${[["ringkasan","Ringkasan"],["transaksi","Transaksi"],["laporan","Laporan"],["tim","Tim"]]
        .map(([k, label]) =>
        `<button class="tab ${state.tab === k ? "active" : ""}" data-tab="${k}">${label}</button>`).join("")}
    </div>
    <div id="tab-body"></div>
    <dialog id="dlg"></dialog>`;
  bindTopbar();
  document.querySelectorAll("[data-tab]").forEach((b) =>
    b.onclick = () => { state.tab = b.dataset.tab; render(); });
  ({ ringkasan: renderSummary, transaksi: renderTxns,
     laporan: renderReport, tim: renderTeam }[state.tab])();
}

function renderSummary() {
  const t = totals();
  const recent = [...state.txns].slice(0, 8);
  document.getElementById("tab-body").innerHTML = `
    <div class="grid">
      <div class="stat"><div class="label">Uang masuk</div>
        <div class="value">${rp(t.masuk)}</div></div>
      <div class="stat"><div class="label">Uang keluar</div>
        <div class="value">${rp(t.keluar)}</div></div>
      <div class="stat"><div class="label">Saldo kegiatan</div>
        <div class="value">${rp(t.saldo)}</div>
        <div class="sub">${t.saldo >= 0 ? "Sisa dana kegiatan" : "Pengeluaran melebihi dana masuk"}</div></div>
      <div class="stat"><div class="label">Pengeluaran tanpa struk</div>
        <div class="value">${t.tanpaStruk}</div>
        <div class="sub">Lengkapi foto struknya sebelum laporan</div></div>
    </div>
    ${canEdit() ? `<div class="row" style="margin:16px 0">
      <button class="btn" id="add-in">+ Uang masuk</button>
      <button class="btn" id="add-out">+ Uang keluar</button>
    </div>` : `<p class="muted">Anda masuk sebagai Ketua: bisa melihat semua catatan dan laporan,
      perubahan hanya oleh bendahara.</p>`}
    <div class="card">
      <h2 style="margin-top:0">Transaksi terakhir</h2>
      ${recent.length ? txnTable(recent, false)
        : `<p class="muted">Belum ada transaksi. Catat uang masuk pertama kegiatan ini.</p>`}
    </div>
    <div class="card">
      <h2 style="margin-top:0">Cara pakai singkat</h2>
      <ol class="steps">
        <li>Catat <strong>uang masuk</strong> (dana kegiatan, sponsor, donasi, iuran).</li>
        <li>Setiap belanja, catat <strong>uang keluar</strong> lalu upload
            <strong>foto struk/resi</strong> dan <strong>foto barangnya</strong>.</li>
        <li>Undang ketua panitia dari menu <strong>Tim</strong> agar bisa memantau.</li>
        <li>Di menu <strong>Laporan</strong>, isi <strong>Pengaturan laporan</strong>
            (kop surat, logo, nama ketua panitia dan kepala sekolah), lalu unduh
            laporannya sebagai <strong>PDF, Word, atau Excel</strong> —
            rincian dan lampiran fotonya sudah tersusun.</li>
      </ol>
    </div>`;
  if (canEdit()) {
    document.getElementById("add-in").onclick = () => txnDialog(null, "masuk");
    document.getElementById("add-out").onclick = () => txnDialog(null, "keluar");
  }
  bindTxnButtons();
}

function txnTable(list, withActions) {
  return `<table><thead><tr>
      <th>Tanggal</th><th>Keterangan</th><th class="hide-sm">Kategori</th>
      <th class="num">Nominal</th><th>Bukti</th>${withActions && canEdit() ? "<th></th>" : ""}
    </tr></thead><tbody>
    ${list.map((t) => `<tr>
      <td style="white-space:nowrap">${fmtDate(t.txn_date)}</td>
      <td>${esc(t.description)}${t.note ? `<div class="muted small">${esc(t.note)}</div>` : ""}</td>
      <td class="hide-sm">${esc(t.category)}</td>
      <td class="num ${t.type === "masuk" ? "amount-in" : "amount-out"}">
        ${t.type === "masuk" ? "+" : "−"}${rp(t.amount)}</td>
      <td>${thumbs(t)}</td>
      ${withActions && canEdit() ? `<td style="white-space:nowrap">
        <button class="btn-ghost" data-edit="${t.id}">Ubah</button>
        <button class="btn-ghost" data-del="${t.id}">Hapus</button></td>` : ""}
    </tr>`).join("")}
    </tbody></table>`;
}
function bindTxnButtons() {
  document.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () =>
    txnDialog(state.txns.find((t) => t.id === b.dataset.edit)));
  document.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
    const t = state.txns.find((x) => x.id === b.dataset.del);
    if (!confirm(`Hapus transaksi "${t.description}" ${rp(t.amount)} beserta foto lampirannya?`)) return;
    const paths = [t.receipt_path, t.item_photo_path].filter(Boolean);
    if (paths.length) await sb.storage.from(BUCKET).remove(paths);
    const { error } = await sb.from("kegiatan_transactions").delete().eq("id", t.id);
    if (error) return fail(error);
    toast("Transaksi dihapus.");
    await loadEvent(state.event.id); render();
  });
}

function renderTxns() {
  const q = state.filterText.toLowerCase();
  const list = state.txns.filter((t) =>
    (state.filterType === "semua" || t.type === state.filterType) &&
    (!q || (t.description + " " + t.category + " " + t.note).toLowerCase().includes(q)));
  document.getElementById("tab-body").innerHTML = `
    <div class="row no-print" style="margin:10px 0">
      <select id="f-type" class="narrow" style="width:auto">
        ${[["semua","Semua"],["masuk","Uang masuk"],["keluar","Uang keluar"]]
          .map(([v, l]) => `<option value="${v}" ${state.filterType === v ? "selected" : ""}>${l}</option>`).join("")}
      </select>
      <input id="f-text" placeholder="Cari keterangan / kategori…" value="${esc(state.filterText)}">
      ${canEdit() ? `<button class="btn narrow" id="add-in">+ Masuk</button>
                     <button class="btn narrow" id="add-out">+ Keluar</button>` : ""}
      <button class="btn-soft narrow" id="csv">Unduh CSV</button>
    </div>
    <div class="card">
      ${list.length ? txnTable(list, true)
        : `<p class="muted">Tidak ada transaksi yang cocok.</p>`}
    </div>`;
  document.getElementById("f-type").onchange = (e) => { state.filterType = e.target.value; renderTxns(); };
  document.getElementById("f-text").oninput = (e) => {
    state.filterText = e.target.value;
    const pos = e.target.selectionStart;
    renderTxns();
    const el = document.getElementById("f-text");
    el.focus(); el.setSelectionRange(pos, pos);
  };
  if (canEdit()) {
    document.getElementById("add-in").onclick = () => txnDialog(null, "masuk");
    document.getElementById("add-out").onclick = () => txnDialog(null, "keluar");
  }
  document.getElementById("csv").onclick = downloadCsv;
  bindTxnButtons();
}

function downloadCsv() {
  const rows = [["Tanggal","Jenis","Keterangan","Kategori","Jumlah","Harga satuan","Nominal","Catatan","Ada foto struk","Ada foto barang"]];
  for (const t of [...state.txns].reverse())
    rows.push([t.txn_date, t.type, t.description, t.category,
      t.quantity ?? "", t.unit_price ?? "", Number(t.amount),
      t.note, t.receipt_path ? "ya" : "tidak", t.item_photo_path ? "ya" : "tidak"]);
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
  a.download = `transaksi-${state.event.name.replace(/[^\w]+/g, "-")}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------------- Dialog transaksi + upload foto ---------------- */
function txnDialog(txn, presetType) {
  const dlg = document.getElementById("dlg");
  const type = txn ? txn.type : presetType;
  const keluar = type === "keluar";
  dlg.innerHTML = `
    <h2 style="margin-top:0">${txn ? "Ubah" : "Catat"} uang ${type}</h2>
    <form id="txn-form">
      <label>Tanggal</label>
      <input name="date" type="date" required value="${txn ? txn.txn_date : today()}">
      <label>Keterangan</label>
      <input name="description" required value="${esc(txn?.description || "")}"
        placeholder="${keluar ? "Contoh: Beli ATK dan kertas HVS" : "Contoh: Dana kegiatan dari sekolah"}">
      <div class="row">
        <div><label>Kategori</label>
          <input name="category" list="cat-list" required value="${esc(txn?.category || (keluar ? "Konsumsi" : "Dana kegiatan"))}">
          <datalist id="cat-list">${CATEGORIES.map((c) => `<option value="${c}">`).join("")}</datalist></div>
        <div><label>Nominal (Rp)</label>
          <input name="amount" type="number" min="1" step="1" required
            value="${txn ? Number(txn.amount) : ""}" placeholder="Contoh: 250000"></div>
      </div>
      ${keluar ? `<div class="row">
        <div><label>Jumlah (boleh kosong)</label>
          <input name="quantity" type="number" min="0" step="any"
            value="${txn?.quantity != null ? Number(txn.quantity) : ""}" placeholder="Contoh: 5"></div>
        <div><label>Harga satuan (Rp, boleh kosong)</label>
          <input name="unit_price" type="number" min="0" step="1"
            value="${txn?.unit_price != null ? Number(txn.unit_price) : ""}" placeholder="Contoh: 50000"></div>
      </div>
      <p class="muted small">Bila jumlah dan harga satuan diisi, nominal terhitung otomatis
      dan keduanya tampil di tabel rincian laporan.</p>` : ""}
      <label>Catatan (boleh kosong)</label>
      <input name="note" value="${esc(txn?.note || "")}" placeholder="Contoh: untuk 50 peserta">
      <label>Foto struk / resi ${keluar ? "" : "(bila ada)"}</label>
      ${txn?.receipt_path && state.photoUrls[txn.receipt_path]
        ? `<img class="photo-preview" src="${state.photoUrls[txn.receipt_path]}" alt="Struk saat ini">
           <label class="small"><input type="checkbox" name="del_receipt" style="width:auto"> Hapus foto struk ini</label>` : ""}
      <input name="receipt" type="file" accept="image/*">
      <label>Foto barang pembelian ${keluar ? "" : "(bila ada)"}</label>
      ${txn?.item_photo_path && state.photoUrls[txn.item_photo_path]
        ? `<img class="photo-preview" src="${state.photoUrls[txn.item_photo_path]}" alt="Foto barang saat ini">
           <label class="small"><input type="checkbox" name="del_item" style="width:auto"> Hapus foto barang ini</label>` : ""}
      <input name="item" type="file" accept="image/*">
      <p class="muted small">Foto otomatis diperkecil sebelum diupload agar hemat kuota.
      Foto hanya bisa dilihat anggota kegiatan ini.</p>
      <div class="row" style="margin-top:14px">
        <button type="button" class="btn-soft" id="cancel">Batal</button>
        <button class="btn" id="save">Simpan</button>
      </div>
    </form>`;
  dlg.showModal();
  document.getElementById("cancel").onclick = () => dlg.close();
  const qtyEl = dlg.querySelector('[name="quantity"]');
  const priceEl = dlg.querySelector('[name="unit_price"]');
  const amountEl = dlg.querySelector('[name="amount"]');
  const autoAmount = () => {
    const q = Number(qtyEl?.value), p = Number(priceEl?.value);
    if (q > 0 && p > 0) amountEl.value = Math.round(q * p);
  };
  if (qtyEl) qtyEl.oninput = autoAmount;
  if (priceEl) priceEl.oninput = autoAmount;
  document.getElementById("txn-form").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const saveBtn = document.getElementById("save");
    saveBtn.disabled = true; saveBtn.textContent = "Menyimpan…";
    try {
      const payload = {
        event_id: state.event.id, type,
        txn_date: f.get("date"), description: f.get("description").trim(),
        category: f.get("category").trim() || "Lainnya",
        amount: Number(f.get("amount")), note: f.get("note").trim(),
        quantity: f.get("quantity") ? Number(f.get("quantity")) : null,
        unit_price: f.get("unit_price") ? Number(f.get("unit_price")) : null,
        updated_at: new Date().toISOString(),
      };
      let row = txn;
      const saveTxn = async (body) => txn
        ? sb.from("kegiatan_transactions").update(body).eq("id", txn.id).select().single()
        : sb.from("kegiatan_transactions")
            .insert({ ...body, created_by: state.user.id }).select().single();
      let saved = await saveTxn(payload);
      if (saved.error && /quantity|unit_price/.test(saved.error.message || "")) {
        // SQL tambahan pengaturan laporan belum dijalankan: simpan tanpa
        // jumlah/harga satuan agar transaksi tidak hilang.
        const { quantity, unit_price, ...rest } = payload;
        saved = await saveTxn(rest);
        if (!saved.error) toast("Tersimpan. Jumlah/harga satuan belum bisa disimpan — " +
          "jalankan supabase/tambah-pengaturan-laporan.sql di Supabase.");
      }
      if (saved.error) throw saved.error;
      row = saved.data;
      const patch = {};
      const removePaths = [];
      for (const [field, kind, delName] of [
          ["receipt", "struk", "del_receipt"], ["item", "barang", "del_item"]]) {
        const col = field === "receipt" ? "receipt_path" : "item_photo_path";
        const file = f.get(field);
        if (file && file.size > 0) {
          patch[col] = await uploadPhoto(row.id, kind, file);
          if (row[col]) removePaths.push(row[col]);
        } else if (f.get(delName) && row[col]) {
          patch[col] = null;
          removePaths.push(row[col]);
        }
      }
      if (Object.keys(patch).length) {
        const { error } = await sb.from("kegiatan_transactions")
          .update(patch).eq("id", row.id);
        if (error) throw error;
      }
      if (removePaths.length) await sb.storage.from(BUCKET).remove(removePaths);
      dlg.close();
      toast("Transaksi tersimpan.");
      await loadEvent(state.event.id); render();
    } catch (e) {
      fail(e);
      saveBtn.disabled = false; saveBtn.textContent = "Simpan";
    }
  };
}

/* ---------------- Laporan: kop surat, rincian, tanda tangan ---------------- */
const DOTS = "………………………………";
/* Template bawaan kop SMP Islam Darussalam, otomatis dipakai untuk
   kolom kop yang kosong (belum pernah disimpan maupun tersimpan
   kosong) dan untuk isian lama yang hanya potongan awal kop bawaan
   (mis. alamat tersimpan sebagian). Sekolah lain menggantinya dengan
   mengisi kolomnya sendiri di form Pengaturan laporan. */
const KOP_DEFAULTS = {
  org_name: "YAYASAN PENDIDIKAN ISLAM DARUSSALAM",
  school_name: "SMP ISLAM DARUSSALAM PALANGKA RAYA",
  npsn: "69908128",
  address: "Jl. G. Obos Komplek Islamic Center - Menteng - Jekan Raya - Palangka Raya 73111",
  contact: "Telp: (0536) 4210527 SMS: 085387655495 Email: smpislamdarussalam.pky@gmail.com",
  city: "Palangka Raya",
  principal_name: "Isnawati Diah, S.Pd.I., Gr.",
};
const KOP_KEYS = Object.keys(KOP_DEFAULTS);
function kopValue(ev, key) {
  const v = ev && ev[key] != null ? String(ev[key]).trim() : "";
  if (!v) return KOP_DEFAULTS[key];
  /* Isian lama yang hanya potongan kop bawaan (alamat terpotong saat
     disimpan sebelum template ada) dilengkapi jadi kop utuh. */
  const norm = (s) => s.toLowerCase().replace(/complek/g, "komplek")
    .replace(/[^a-z0-9]+/g, " ").trim();
  const nv = norm(v), nd = norm(KOP_DEFAULTS[key]);
  if (nv.length >= 10 && nd.startsWith(nv)) return KOP_DEFAULTS[key];
  return v;
}
function reportData() {
  const ev = state.event;
  const bendahara = state.members.find((m) => m.role === "bendahara");
  const ketua = state.members.find((m) => m.role === "ketua");
  const year = (ev.event_date || state.txns[0]?.txn_date || today()).slice(0, 4);
  return {
    ev, year,
    org: kopValue(ev, "org_name"),
    school: kopValue(ev, "school_name"),
    npsn: kopValue(ev, "npsn"),
    address: kopValue(ev, "address"),
    contact: kopValue(ev, "contact"),
    chair: (ev.chair_name || "").trim() || ketua?.display_name || "",
    principal: kopValue(ev, "principal_name"),
    treasurer: (ev.treasurer_name || "").trim() || bendahara?.display_name || "",
    city: kopValue(ev, "city"),
    masuk: state.txns.filter((x) => x.type === "masuk"),
    keluar: state.txns.filter((x) => x.type === "keluar"),
  };
}
function qtyPrice(t) {
  let q = t.quantity != null ? Number(t.quantity) : null;
  let p = t.unit_price != null ? Number(t.unit_price) : null;
  if (q > 0 && !(p > 0)) p = Number(t.amount) / q;
  if (p > 0 && !(q > 0) && Number(t.amount) % p === 0) q = Number(t.amount) / p;
  return { q: q > 0 ? q : null, p: p > 0 ? p : null };
}
const fmtQty = (q) => q == null ? "—"
  : q.toLocaleString("id-ID", { maximumFractionDigits: 2 });

function kopHtml(d, logoSrc) {
  const lines = [];
  if (d.org) lines.push(`<div class="kop-org">${esc(d.org.toUpperCase())}</div>`);
  if (d.school) lines.push(`<div class="kop-school">${esc(d.school.toUpperCase())}</div>`);
  if (d.npsn) lines.push(`<div class="kop-line">NPNS: ${esc(d.npsn)}</div>`);
  if (d.address) lines.push(`<div class="kop-line">${esc(d.address)}</div>`);
  if (d.contact) lines.push(`<div class="kop-line">${esc(d.contact)}</div>`);
  if (!lines.length && !logoSrc) return "";
  return `<div class="kop">
    ${logoSrc ? `<img class="kop-logo" src="${logoSrc}" alt="Logo">` : ""}
    <div class="kop-text">${lines.join("")}</div>
    ${logoSrc ? `<div class="kop-spacer"></div>` : ""}
  </div>`;
}

function masukTable(list) {
  const total = list.reduce((s, t) => s + Number(t.amount), 0);
  return `<h3>Rincian Uang Masuk</h3>
  <table class="report-table"><thead><tr><th style="width:44px">No</th><th>Tanggal</th>
    <th>Uraian</th><th class="num">Total</th></tr></thead><tbody>
    ${list.length ? list.map((t, i) => `<tr><td>${i + 1}</td>
      <td style="white-space:nowrap">${fmtDate(t.txn_date)}</td>
      <td>${esc(t.description)}${t.note ? `<div class="muted small">${esc(t.note)}</div>` : ""}</td>
      <td class="num">${rp(t.amount)}</td></tr>`).join("")
      : `<tr><td colspan="4" class="muted">Belum ada catatan uang masuk.</td></tr>`}
    <tr class="total"><td colspan="3">Total uang masuk</td>
      <td class="num">${rp(total)}</td></tr>
  </tbody></table>`;
}

function keluarTable(list) {
  const total = list.reduce((s, t) => s + Number(t.amount), 0);
  return `<h3>Rincian Pengeluaran</h3>
  <table class="report-table"><thead><tr><th style="width:44px">No</th><th>Tanggal</th>
    <th>Uraian</th><th class="num">Jumlah</th><th class="num">Harga</th>
    <th class="num">Total</th></tr></thead><tbody>
    ${list.length ? list.map((t, i) => {
      const { q, p } = qtyPrice(t);
      return `<tr><td>${i + 1}</td>
      <td style="white-space:nowrap">${fmtDate(t.txn_date)}</td>
      <td>${esc(t.description)}${t.note ? `<div class="muted small">${esc(t.note)}</div>` : ""}</td>
      <td class="num">${fmtQty(q)}</td>
      <td class="num">${p ? rp(p) : "—"}</td>
      <td class="num">${rp(t.amount)}</td></tr>`;
    }).join("")
      : `<tr><td colspan="6" class="muted">Belum ada catatan pengeluaran.</td></tr>`}
    <tr class="total"><td colspan="5">Total pengeluaran</td>
      <td class="num">${rp(total)}</td></tr>
  </tbody></table>`;
}

/* HTML laporan utuh; imgSrc(path) menentukan sumber gambar
   (signed URL di layar, base64 di file Word). */
function reportHtml(imgSrc) {
  const d = reportData();
  const t = totals();
  const byCat = {};
  for (const x of d.keluar) byCat[x.category] = (byCat[x.category] || 0) + Number(x.amount);
  const withPhotos = state.txns.filter((x) => x.receipt_path || x.item_photo_path);
  let lampNo = 0;
  const lampiran = withPhotos.map((x) => {
    const figs = [];
    if (x.item_photo_path && imgSrc(x.item_photo_path))
      figs.push(`<figure class="lampiran"><img src="${imgSrc(x.item_photo_path)}" alt="Foto barang">
        <figcaption><strong>Lampiran ${++lampNo} — Foto barang.</strong>
        ${esc(x.description)} · ${fmtDate(x.txn_date)} · ${rp(x.amount)}</figcaption></figure>`);
    if (x.receipt_path && imgSrc(x.receipt_path))
      figs.push(`<figure class="lampiran"><img src="${imgSrc(x.receipt_path)}" alt="Foto struk">
        <figcaption><strong>Lampiran ${++lampNo} — Struk/resi.</strong>
        ${esc(x.description)} · ${fmtDate(x.txn_date)} · ${rp(x.amount)}</figcaption></figure>`);
    return figs.join("");
  }).join("");
  const signName = (name) => `<strong>${esc(name || DOTS)}</strong>`;
  return `
    ${kopHtml(d, imgSrc(logoKey(state.event)))}
    <h2 class="report-title">RINCIAN PENGELUARAN KEGIATAN ${esc(d.ev.name.toUpperCase())}</h2>
    ${d.school ? `<div class="report-subtitle">${esc(d.school.toUpperCase())}</div>` : ""}
    <div class="report-subtitle">TAHUN ${esc(d.year)}</div>
    ${d.ev.description || d.ev.event_date || d.ev.location ? `<div class="sub">
      ${esc(d.ev.description || "")}${d.ev.event_date ? ` · ${fmtDate(d.ev.event_date)}` : ""}
      ${d.ev.location ? ` · ${esc(d.ev.location)}` : ""}</div>` : ""}
    ${masukTable(d.masuk)}
    ${keluarTable(d.keluar)}
    <h3>Ringkasan</h3>
    <table class="report-table"><tbody>
      <tr><td>Total uang masuk</td><td class="num">${rp(t.masuk)}</td></tr>
      <tr><td>Total uang keluar</td><td class="num">${rp(t.keluar)}</td></tr>
      <tr class="total"><td>Saldo akhir</td><td class="num">${rp(t.saldo)}</td></tr>
    </tbody></table>
    ${Object.keys(byCat).length ? `<h3>Pengeluaran per kategori</h3>
    <table class="report-table"><tbody>${Object.entries(byCat).sort((a, b) => b[1] - a[1])
      .map(([c, v]) => `<tr><td>${esc(c)}</td><td class="num">${rp(v)}</td></tr>`).join("")}
    </tbody></table>` : ""}
    <div class="sign-date">${d.city ? esc(d.city) + ", " : ""}${fmtDate(today())}</div>
    <div class="sign">
      <div>Ketua Panitia<div class="space"></div>${signName(d.chair)}</div>
      <div>Bendahara Panitia<div class="space"></div>${signName(d.treasurer)}</div>
    </div>
    <div class="sign-principal">
      <div>Mengetahui,<br>Kepala Sekolah${d.school ? " " + esc(d.school) : ""}
        <div class="space"></div>${signName(d.principal)}</div>
    </div>
    ${lampiran ? `<div class="page-break"></div>
      <h2 class="report-title">LAMPIRAN FOTO BARANG DAN STRUK</h2>
      <div class="sub">${esc(d.ev.name)}</div>
      <div class="lampiran-grid">${lampiran}</div>`
      : `<p class="muted" style="margin-top:24px">Belum ada foto lampiran.
         Upload foto struk dan barang pada transaksi agar muncul di sini.</p>`}`;
}

function reportSettingsForm() {
  const ev = state.event;
  const bendahara = state.members.find((m) => m.role === "bendahara");
  const ketua = state.members.find((m) => m.role === "ketua");
  const field = (label, name, value, placeholder) => `
    <div><label>${label}</label>
    <input name="${name}" value="${esc(value || "")}" placeholder="${esc(placeholder)}"></div>`;
  return `<div class="card no-print">
    <h2 style="margin-top:0">Pengaturan laporan</h2>
    <p class="muted">Kop surat otomatis memakai kop SMP Islam Darussalam:
    kolom yang kosong akan diisi kop bawaan itu. Sekolah lain menggantinya
    dengan mengisi kolom-kolom ini dengan kop sendiri, lalu Simpan.
    Nama ketua panitia/bendahara
    yang kosong tampil sebagai garis titik-titik untuk diisi tangan,
    atau memakai nama anggota bila ada.</p>
    <form id="report-settings">
      <div class="row">
        ${field("Nama yayasan (opsional)", "org_name", kopValue(ev, "org_name"), "Nama yayasan")}
        ${field("Nama sekolah / instansi", "school_name", kopValue(ev, "school_name"), "Nama sekolah / instansi")}
      </div>
      <div class="row">
        ${field("NPNS (opsional)", "npsn", kopValue(ev, "npsn"), "NPNS")}
        ${field("Kota untuk tanda tangan", "city", kopValue(ev, "city"), "Kota")}
      </div>
      ${field("Alamat (opsional)", "address", kopValue(ev, "address"), "Alamat sekolah")}
      ${field("Telepon / email (opsional)", "contact", kopValue(ev, "contact"), "Telp. … Email: …")}
      <div class="row">
        ${field("Nama ketua panitia", "chair_name", ev.chair_name, ketua?.display_name || "Nama ketua panitia")}
        ${field("Nama bendahara", "treasurer_name", ev.treasurer_name, bendahara?.display_name || "Nama bendahara")}
      </div>
      ${field("Nama kepala sekolah", "principal_name", kopValue(ev, "principal_name"), "Nama kepala sekolah")}
      <label>Logo kop surat</label>
      <img class="logo-preview" src="${state.logoUrl || DEFAULT_LOGO_SRC}"
        alt="${state.logoUrl ? "Logo kop saat ini" : "Logo bawaan SMP Islam Darussalam"}">
      ${state.logoUrl ? `<label class="small"><input type="checkbox" name="del_logo" style="width:auto">
        Hapus logo upload ini (kembali ke logo bawaan Darussalam)</label>` : ""}
      <input name="logo" type="file" accept="image/png,image/jpeg,image/webp">
      <p class="muted small">Logo bawaan SMP Islam Darussalam otomatis tampil di kiri kop
      laporan. Upload logo sendiri untuk menggantinya; menghapus logo upload
      akan kembali ke logo bawaan. PNG transparan tetap transparan;
      gambar diperkecil maks 512px agar tetap tajam dan hemat kuota.</p>
      <div style="height:10px"></div>
      <button class="btn" id="save-report-settings">Simpan pengaturan laporan</button>
    </form>
  </div>`;
}

function bindReportSettings() {
  const form = document.getElementById("report-settings");
  if (!form) return;
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const btn = document.getElementById("save-report-settings");
    btn.disabled = true; btn.textContent = "Menyimpan…";
    try {
      const patch = {};
      /* Kolom kop/kepala sekolah: kosong disimpan sebagai "" agar
         dibedakan dari belum pernah disimpan (null = pakai bawaan). */
      for (const k of KOP_KEYS) patch[k] = f.get(k).trim();
      for (const k of ["chair_name","treasurer_name"])
        patch[k] = f.get(k).trim() || null;
      const oldLogo = state.event.logo_path || null;
      const logoFile = f.get("logo");
      if (logoFile && logoFile.size > 0) patch.logo_path = await uploadLogo(logoFile);
      else if (f.get("del_logo") && oldLogo) patch.logo_path = null;
      const { error } = await sb.from("kegiatan_events")
        .update(patch).eq("id", state.event.id);
      if (error) {
        if (patch.logo_path && patch.logo_path !== oldLogo)
          await sb.storage.from(BUCKET).remove([patch.logo_path]);
        if (/org_name|school_name|npsn|address|contact|chair_name|principal_name|treasurer_name|city|logo_path/
            .test(error.message || ""))
          throw new Error("Kolom pengaturan laporan belum ada. Jalankan " +
            "supabase/tambah-pengaturan-laporan.sql sekali di SQL Editor Supabase, lalu simpan lagi.");
        throw error;
      }
      if (oldLogo && patch.logo_path !== undefined && patch.logo_path !== oldLogo)
        await sb.storage.from(BUCKET).remove([oldLogo]);
      toast("Pengaturan laporan tersimpan.");
      await loadEvent(state.event.id); render();
    } catch (e) {
      fail(e);
      btn.disabled = false; btn.textContent = "Simpan pengaturan laporan";
    }
  };
}

/* ---------------- Unduh PDF / Word / Excel ---------------- */
const fileBase = () => "Laporan-" +
  state.event.name.replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "");
function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function imageDataUrls() {
  const paths = [];
  if (state.event.logo_path) paths.push(state.event.logo_path);
  for (const t of state.txns) {
    if (t.receipt_path) paths.push(t.receipt_path);
    if (t.item_photo_path) paths.push(t.item_photo_path);
  }
  const map = {};
  const toDataUrl = async (url) => {
    const blob = await (await fetch(url)).blob();
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => resolve("");
      r.readAsDataURL(blob);
    });
  };
  await Promise.all(paths.map(async (p) => {
    const url = state.photoUrls[p];
    if (!url) return;
    try { map[p] = await toDataUrl(url); } catch { map[p] = ""; }
  }));
  /* Logo bawaan sudah berupa data URI, langsung disematkan agar
     PDF/Word mandiri tanpa mengambil file apa pun. */
  if (!state.event.logo_path) map[DEFAULT_LOGO_KEY] = DEFAULT_LOGO_SRC;
  return map;
}

async function downloadWord() {
  toast("Menyiapkan file Word…");
  const imgs = await imageDataUrls();
  const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office"
    xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="UTF-8">
    <title>Laporan ${esc(state.event.name)}</title><style>
    @page{size:A4;margin:2cm 1.8cm}
    body{font-family:"Times New Roman",serif;font-size:12pt;color:#000}
    .kop{text-align:center;border-bottom:3px double #000;padding-bottom:8px;margin-bottom:16px}
    .kop-logo{width:80px;height:80px;object-fit:contain;float:left}
    .kop-org{font-weight:bold;font-size:14pt}
    .kop-school{font-weight:bold;font-size:16pt;color:#1a56a8}
    .kop-line{font-size:10pt}
    .report-title{text-align:center;font-size:14pt;margin:4px 0}
    .report-subtitle{text-align:center;font-weight:bold;font-size:12pt}
    .sub{text-align:center;color:#444;margin-bottom:12px}
    h3{font-size:12pt;margin:16px 0 6px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #666;padding:5px 7px;font-size:11pt;vertical-align:top}
    th{background:#eee}
    td.num,th.num{text-align:right}
    tr.total td{font-weight:bold;background:#f5f5f5}
    .muted{color:#555}.small{font-size:10pt}
    .sign-date{text-align:right;margin-top:28px}
    .sign{width:100%;margin-top:8px}
    .sign div{width:48%;display:inline-block;text-align:center;vertical-align:top}
    .sign .space,.sign-principal .space{height:70px}
    .sign-principal{text-align:center;margin-top:28px}
    .page-break{page-break-before:always}
    .lampiran{display:inline-block;width:47%;vertical-align:top;margin:0 1% 14px 0;
      border:1px solid #999;padding:8px}
    .lampiran img{width:100%}
    .lampiran figcaption{font-size:10pt;color:#333;margin-top:6px}
    </style></head><body>${reportHtml((p) => imgs[p] || "")}</body></html>`;
  downloadBlob(new Blob(["\ufeff" + html], { type: "application/msword" }),
    fileBase() + ".doc");
  toast("File Word diunduh.");
}

/* PDF dibuat dari klon laporan khusus selebar A4 (794px) yang ditaruh
   ter-render di pojok kiri atas layar, BUKAN dari elemen laporan yang
   sedang tampil. Menangkap elemen yang sedang tampil di HP membuat
   html2canvas salah menghitung posisi scroll sehingga isi laporan
   bergeser keluar halaman dan PDF-nya kosong. Gambar disematkan
   sebagai data URL (seperti Word) agar tidak gagal karena CORS
   signed URL, dan ditunggu sampai termuat sebelum ditangkap. */
async function downloadPdf() {
  if (!window.html2pdf) {
    toast("Pembuat PDF belum termuat. Gunakan Cetak / Simpan PDF dari browser.");
    window.print();
    return;
  }
  const btn = document.getElementById("dl-pdf");
  if (btn) { btn.disabled = true; btn.textContent = "Menyiapkan PDF…"; }
  toast("Menyiapkan file PDF…");
  let wrap = null;
  const prevScrollY = window.scrollY;
  try {
    const imgs = await imageDataUrls();
    wrap = document.createElement("div");
    wrap.id = "pdf-clone-wrap";
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = `<style>
      #pdf-clone-wrap{position:absolute;top:0;left:0;width:794px;z-index:9998;
        background:#fff;overflow:hidden;margin:0;padding:0}
      #pdf-clone{width:794px;padding:40px 45px;background:#fff;color:#111;
        border:0;border-radius:0;box-shadow:none;margin:0;
        font-family:"Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif;
        font-size:14px;line-height:1.45}
      #pdf-clone *{box-sizing:border-box;color:#111}
      #pdf-clone h2{text-align:center;margin:.2em 0}
      #pdf-clone h3{margin:1em 0 .4em}
      #pdf-clone .sub{text-align:center;color:#555;margin-bottom:18px}
      #pdf-clone .muted{color:#555}
      #pdf-clone .small{font-size:.88rem}
      #pdf-clone .kop{display:flex;align-items:center;gap:16px;
        border-bottom:3px double #333;padding-bottom:10px;margin-bottom:18px}
      #pdf-clone .kop-logo{width:84px;height:84px;object-fit:contain;flex:0 0 auto}
      #pdf-clone .kop-spacer{width:84px;flex:0 0 auto}
      #pdf-clone .kop-text{flex:1;text-align:center}
      #pdf-clone .kop-org{font-weight:700;font-size:1.05rem}
      #pdf-clone .kop-school{font-weight:800;font-size:1.35rem;color:#1a56a8;line-height:1.25}
      #pdf-clone .kop-line{font-size:.88rem;color:#444;white-space:normal;
        overflow-wrap:break-word}
      #pdf-clone .report-title{font-size:1.15rem}
      #pdf-clone .report-subtitle{text-align:center;font-weight:700}
      #pdf-clone table{width:100%;border-collapse:collapse;font-size:.95rem}
      #pdf-clone th,#pdf-clone td{padding:9px 8px;text-align:left;vertical-align:top}
      #pdf-clone .report-table th,#pdf-clone .report-table td{border:1px solid #999}
      #pdf-clone .report-table th{background:#eee;font-weight:600}
      #pdf-clone td.num,#pdf-clone th.num{text-align:right;white-space:nowrap}
      #pdf-clone tr.total td{font-weight:700;background:#f5f5f5}
      #pdf-clone .sign-date{text-align:right;margin-top:36px}
      #pdf-clone .sign{display:flex;gap:24px;margin-top:10px;text-align:center}
      #pdf-clone .sign>div{flex:1}
      #pdf-clone .sign .space{height:72px}
      #pdf-clone .sign-principal{text-align:center;margin-top:30px}
      #pdf-clone .sign-principal .space{height:72px}
      #pdf-clone .page-break{height:1px;break-before:page;page-break-before:always}
      #pdf-clone .lampiran-grid{display:block}
      #pdf-clone figure.lampiran{display:inline-block;width:48%;vertical-align:top;
        margin:0 1% 16px 0;border:1px solid #bbb;border-radius:12px;padding:12px}
      #pdf-clone .lampiran img{width:100%;max-height:340px;object-fit:contain;background:#fafafa}
      #pdf-clone .lampiran figcaption{font-size:.88rem;color:#555;margin-top:8px}
    </style><div id="pdf-clone">${reportHtml((p) => imgs[p] || "")}</div>`;
    document.body.appendChild(wrap);
    /* html2canvas menggeser hasil tangkapan mengikuti posisi scroll
       halaman di HP, jadi naik ke paling atas dulu sebelum menangkap
       (posisi scroll dikembalikan setelah selesai). */
    window.scrollTo(0, 0);
    const clone = document.getElementById("pdf-clone");
    /* Tunggu semua gambar (logo + foto lampiran) dan font selesai,
       lalu beri browser dua frame untuk benar-benar me-render klon. */
    await Promise.all([...clone.querySelectorAll("img")].map((img) =>
      img.complete && img.naturalWidth
        ? Promise.resolve()
        : new Promise((resolve) => {
            img.onload = img.onerror = resolve;
            setTimeout(resolve, 5000);
          })));
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const height = Math.ceil(clone.getBoundingClientRect().height);
    if (!height) throw new Error("Klon laporan kosong");
    await window.html2pdf().set({
      margin: 0,
      filename: fileBase() + ".pdf",
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2, useCORS: true, allowTaint: false,
        backgroundColor: "#ffffff",
        scrollX: 0, scrollY: 0, x: 0, y: 0,
        width: 794, height, windowWidth: 794,
      },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"], before: ".page-break",
        avoid: ["tr", "h3", ".sign", ".sign-principal", "figure.lampiran"] },
    }).from(clone).save();
    toast("File PDF diunduh.");
  } catch (e) {
    console.error(e);
    toast("PDF langsung gagal dibuat. Gunakan Cetak / Simpan PDF dari browser.");
    window.print();
  } finally {
    if (wrap) wrap.remove();
    window.scrollTo(0, prevScrollY);
    if (btn) { btn.disabled = false; btn.textContent = "Unduh PDF"; }
  }
}

function downloadExcel() {
  if (!window.XLSX) {
    toast("Pembuat Excel belum termuat. Coba lagi sebentar, atau unduh CSV di menu Transaksi.");
    return;
  }
  const d = reportData();
  const t = totals();
  const rows = [];
  const center = (v) => rows.push([v]);
  if (d.org) center(d.org.toUpperCase());
  if (d.school) center(d.school.toUpperCase());
  if (d.npsn) center("NPNS: " + d.npsn);
  if (d.address) center(d.address);
  if (d.contact) center(d.contact);
  rows.push([]);
  center(`RINCIAN PENGELUARAN KEGIATAN ${d.ev.name.toUpperCase()}`);
  if (d.school) center(d.school.toUpperCase());
  center(`TAHUN ${d.year}`);
  rows.push([]);
  const table = (title, list, withQty) => {
    rows.push([title]);
    rows.push(withQty ? ["No", "Tanggal", "Uraian", "Jumlah", "Harga", "Total"]
                      : ["No", "Tanggal", "Uraian", "", "", "Total"]);
    list.forEach((x, i) => {
      const { q, p } = qtyPrice(x);
      rows.push([i + 1, fmtDate(x.txn_date),
        x.description + (x.note ? ` (${x.note})` : ""),
        withQty ? (q ?? "") : "", withQty ? (p ?? "") : "",
        Number(x.amount)]);
    });
    rows.push(["", "", withQty ? "Total pengeluaran" : "Total uang masuk", "", "",
      list.reduce((s, x) => s + Number(x.amount), 0)]);
    rows.push([]);
  };
  table("Rincian Uang Masuk", d.masuk, false);
  table("Rincian Pengeluaran", d.keluar, true);
  rows.push(["Ringkasan"]);
  rows.push(["", "", "Total uang masuk", "", "", t.masuk]);
  rows.push(["", "", "Total uang keluar", "", "", t.keluar]);
  rows.push(["", "", "Saldo akhir", "", "", t.saldo]);
  rows.push([]);
  rows.push(["Catatan: lampiran foto barang dan struk tersedia di file PDF/Word laporan ini."]);
  rows.push([]);
  rows.push(["", "", "", "", "", (d.city ? d.city + ", " : "") + fmtDate(today())]);
  rows.push(["Ketua Panitia", "", "", "Bendahara Panitia"]);
  rows.push([], [], []);
  rows.push([d.chair || DOTS, "", "", d.treasurer || DOTS]);
  rows.push([]);
  rows.push(["", "", "Mengetahui,"]);
  rows.push(["", "", "Kepala Sekolah" + (d.school ? " " + d.school : "")]);
  rows.push([], [], []);
  rows.push(["", "", d.principal || DOTS]);

  const ws = window.XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 8 }, { wch: 20 }, { wch: 48 }, { wch: 12 }, { wch: 18 }, { wch: 20 }];
  const range = window.XLSX.utils.decode_range(ws["!ref"]);
  for (let r = range.s.r; r <= range.e.r; r++) {
    for (const c of [3, 4, 5]) {
      const cell = ws[window.XLSX.utils.encode_cell({ r, c })];
      if (cell && typeof cell.v === "number")
        cell.z = c === 3 ? '#,##0.##' : '"Rp"#,##0';
    }
  }
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, "Rincian Pengeluaran");
  window.XLSX.writeFile(wb, fileBase() + ".xlsx");
  toast("File Excel diunduh.");
}

function renderReport() {
  document.getElementById("tab-body").innerHTML = `
    ${canEdit() ? reportSettingsForm() : ""}
    <div class="row no-print" style="margin:10px 0">
      <p class="muted" style="margin:0">Laporan di bawah ini siap diunduh sebagai
      PDF, Word, atau Excel, lengkap dengan kop surat, tanda tangan,
      dan lampiran foto barang dan struknya (di PDF/Word).</p>
      <button class="btn narrow" id="dl-pdf">Unduh PDF</button>
      <button class="btn narrow" id="dl-word">Unduh Word</button>
      <button class="btn narrow" id="dl-excel">Unduh Excel</button>
      <button class="btn-soft narrow" id="print">Cetak</button>
    </div>
    <div class="report" id="report-doc">
      ${reportHtml((p) => p === DEFAULT_LOGO_KEY ? DEFAULT_LOGO_SRC : state.photoUrls[p] || "")}
    </div>`;
  bindReportSettings();
  document.getElementById("dl-pdf").onclick = downloadPdf;
  document.getElementById("dl-word").onclick = () =>
    downloadWord().catch(fail);
  document.getElementById("dl-excel").onclick = downloadExcel;
  document.getElementById("print").onclick = () => window.print();
}

/* ---------------- Tim, undangan, jejak ---------------- */
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function renderTeam() {
  const roleLabel = (r) => r === "bendahara" ? "Bendahara" : "Ketua";
  const actionLabel = { insert: "Ditambah", update: "Diubah", delete: "Dihapus",
    create: "Dibuat", join: "Bergabung" };
  const entityLabel = { kegiatan_transactions: "Transaksi", kegiatan_events: "Kegiatan",
    kegiatan_members: "Anggota tim" };
  document.getElementById("tab-body").innerHTML = `
    <div class="card">
      <h2 style="margin-top:0">Anggota kegiatan</h2>
      <table><thead><tr><th>Nama</th><th>Peran</th>${canEdit() ? "<th></th>" : ""}</tr></thead>
      <tbody>${state.members.map((m) => `<tr>
        <td>${esc(m.display_name || "(tanpa nama)")}${m.user_id === state.user.id ? " (Anda)" : ""}</td>
        <td><span class="badge soft">${roleLabel(m.role)}</span></td>
        ${canEdit() ? `<td>${m.user_id !== state.user.id
          ? `<button class="btn-ghost" data-remove="${m.user_id}">Keluarkan</button>` : ""}</td>` : ""}
      </tr>`).join("")}</tbody></table>
      ${canEdit() ? `
      <h3>Undang anggota</h3>
      <p class="muted">Buat kode undangan sekali pakai (berlaku 7 hari), lalu kirimkan ke orangnya.
      Ketua hanya bisa melihat; bendahara bisa mencatat dan mengubah.</p>
      <form id="invite-form"><div class="row">
        <select name="role">
          <option value="ketua">Ketua (lihat saja)</option>
          <option value="bendahara">Bendahara (bisa ubah)</option>
        </select>
        <button class="btn narrow">Buat kode undangan</button>
      </div></form>
      <div id="invite-result"></div>
      ${state.invites.filter((i) => !i.used_at).length ? `
        <h3>Undangan aktif</h3>
        <table><thead><tr><th>Peran</th><th>Dibuat</th><th>Berlaku sampai</th><th></th></tr></thead>
        <tbody>${state.invites.filter((i) => !i.used_at).map((i) => `<tr>
          <td>${roleLabel(i.role)}</td>
          <td>${new Date(i.created_at).toLocaleDateString("id-ID")}</td>
          <td>${new Date(i.expires_at).toLocaleDateString("id-ID")}</td>
          <td><button class="btn-ghost" data-del-invite="${i.id}">Batalkan</button></td></tr>`).join("")}
        </tbody></table>` : ""}` : ""}
    </div>
    ${canEdit() ? `<div class="card">
      <h2 style="margin-top:0">Pengaturan kegiatan</h2>
      <form id="event-form">
        <label>Nama kegiatan</label>
        <input name="name" required value="${esc(state.event.name)}">
        <label>Keterangan</label>
        <input name="description" value="${esc(state.event.description)}">
        <div class="row">
          <div><label>Tanggal kegiatan</label>
            <input name="date" type="date" value="${state.event.event_date || ""}"></div>
          <div><label>Tempat</label>
            <input name="location" value="${esc(state.event.location)}"></div>
          <div><label>Status</label>
            <select name="status">
              <option value="berjalan" ${state.event.status === "berjalan" ? "selected" : ""}>Berjalan</option>
              <option value="selesai" ${state.event.status === "selesai" ? "selected" : ""}>Selesai</option>
            </select></div>
        </div>
        <div style="height:14px"></div>
        <button class="btn">Simpan pengaturan</button>
      </form>
    </div>` : ""}
    <div class="card">
      <h2 style="margin-top:0">Jejak perubahan</h2>
      <p class="muted">Catatan otomatis setiap data ditambah, diubah, atau dihapus di kegiatan ini.</p>
      ${state.audit.length ? `<table><thead><tr><th>Waktu</th><th>Aksi</th><th>Data</th>
        <th class="hide-sm">Keterangan</th></tr></thead><tbody>
        ${state.audit.slice(0, 30).map((a) => `<tr>
          <td>${esc(new Date(a.created_at).toLocaleString("id-ID"))}</td>
          <td>${esc(actionLabel[a.action] || a.action)}</td>
          <td>${esc(entityLabel[a.entity] || a.entity)}</td>
          <td class="hide-sm muted">${esc(a.detail?.label || "")}</td></tr>`).join("")}
        </tbody></table>` : `<p class="muted">Belum ada perubahan tercatat.</p>`}
    </div>
    <div class="card">
      <h2 style="margin-top:0">Kegiatan lain</h2>
      <p class="muted">Punya kegiatan lain, atau diundang ke kegiatan lain?</p>
      <button class="btn-soft" id="goto-onboard">Buat / gabung kegiatan</button>
    </div>`;

  document.getElementById("goto-onboard").onclick = () => {
    state.event = null; renderOnboarding();
  };
  document.querySelectorAll("[data-remove]").forEach((b) => b.onclick = async () => {
    if (!confirm("Keluarkan anggota ini dari kegiatan?")) return;
    const { error } = await sb.from("kegiatan_members").delete()
      .eq("event_id", state.event.id).eq("user_id", b.dataset.remove);
    if (error) return fail(error);
    await loadEvent(state.event.id); render();
  });
  document.querySelectorAll("[data-del-invite]").forEach((b) => b.onclick = async () => {
    const { error } = await sb.from("kegiatan_invites").delete().eq("id", b.dataset.delInvite);
    if (error) return fail(error);
    toast("Undangan dibatalkan.");
    await loadEvent(state.event.id); render();
  });
  const inviteForm = document.getElementById("invite-form");
  if (inviteForm) inviteForm.onsubmit = async (ev) => {
    ev.preventDefault();
    const role = new FormData(ev.target).get("role");
    const code = "KG-" + [...crypto.getRandomValues(new Uint8Array(9))]
      .map((b) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");
    const { error } = await sb.from("kegiatan_invites").insert({
      event_id: state.event.id, role, code_hash: await sha256Hex(code),
      created_by: state.user.id });
    if (error) return fail(error);
    await loadEvent(state.event.id); render();
    const box = document.getElementById("invite-result");
    if (box) box.innerHTML = `<div class="okbox">Kode undangan ${roleLabel(role)}:
      <code>${code}</code><br>Kirim kode ini ke orangnya. Kode hanya tampil sekali ini,
      berlaku 7 hari dan sekali pakai.</div>`;
  };
  const eventForm = document.getElementById("event-form");
  if (eventForm) eventForm.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const { error } = await sb.from("kegiatan_events").update({
      name: f.get("name").trim(), description: f.get("description").trim(),
      event_date: f.get("date") || null, location: f.get("location").trim(),
      status: f.get("status"),
    }).eq("id", state.event.id);
    if (error) return fail(error);
    toast("Pengaturan kegiatan tersimpan.");
    await boot();
  };
}

/* ---------------- Muat data ---------------- */
async function loadEvent(eventId) {
  const [ev, txns, members, invites, audit] = await Promise.all([
    sb.from("kegiatan_events").select("*").eq("id", eventId).single(),
    sb.from("kegiatan_transactions").select("*").eq("event_id", eventId)
      .order("txn_date", { ascending: false }).order("created_at", { ascending: false }),
    sb.from("kegiatan_members").select("*").eq("event_id", eventId)
      .order("created_at", { ascending: true }),
    sb.from("kegiatan_invites").select("*").eq("event_id", eventId)
      .order("created_at", { ascending: false }),
    sb.from("kegiatan_audit_log").select("*").eq("event_id", eventId)
      .order("created_at", { ascending: false }).limit(50),
  ]);
  for (const r of [ev, txns, members, invites, audit]) if (r.error) throw r.error;
  state.event = ev.data;
  state.txns = txns.data;
  state.members = members.data;
  state.invites = invites.data;
  state.audit = audit.data;
  const mine = state.memberships.find((m) => m.event_id === eventId);
  state.role = mine ? mine.role : null;
  await refreshPhotoUrls();
}

async function boot() {
  if (!configured) return renderSetup();
  try {
    const { data: { session } } = await sb.auth.getSession();
    state.user = session ? session.user : null;
    if (!state.user) { state.event = null; return renderAuth(); }
    const [profile, memberships] = await Promise.all([
      sb.from("profiles").select("*").eq("id", state.user.id).maybeSingle(),
      sb.from("kegiatan_members")
        .select("event_id, role, display_name, kegiatan_events(id, name)")
        .eq("user_id", state.user.id),
    ]);
    if (memberships.error) throw memberships.error;
    state.profile = profile.data || {
      display_name: state.user.user_metadata?.display_name || "" };
    state.memberships = memberships.data || [];
    if (!state.memberships.length) { state.event = null; return renderOnboarding(); }
    const keep = state.event &&
      state.memberships.some((m) => m.event_id === state.event.id);
    await loadEvent(keep ? state.event.id : state.memberships[0].event_id);
    render();
  } catch (e) {
    console.error(e);
    $app.innerHTML = `<div class="card"><h2>Ada kendala memuat data</h2>
      <p class="muted">${esc(e.message || "terjadi kesalahan")}</p>
      <p class="muted">Periksa config.js dan pastikan
      supabase/schema-bendahara-kegiatan.sql sudah dijalankan di proyek Supabase yang sama.</p>
      <button class="btn" onclick="location.reload()">Coba lagi</button></div>`;
  }
}

if (configured) sb.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") { state.user = null; state.event = null; renderAuth(); }
});
boot();
