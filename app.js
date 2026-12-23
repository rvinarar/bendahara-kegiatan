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
    ${kopHtml(d, state.event.logo_path ? imgSrc(state.event.logo_path) : "")}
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
      <label>Logo kop surat (gambar, boleh kosong)</label>
      ${state.logoUrl ? `<img class="logo-preview" src="${state.logoUrl}" alt="Logo kop saat ini">
        <label class="small"><input type="checkbox" name="del_logo" style="width:auto"> Hapus logo ini</label>` : ""}
      <input name="logo" type="file" accept="image/png,image/jpeg,image/webp">
      <p class="muted small">Logo tampil di kiri kop laporan. PNG transparan tetap transparan;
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
  await Promise.all(paths.map(async (p) => {
    const url = state.photoUrls[p];
    if (!url) return;
    try {
      const blob = await (await fetch(url)).blob();
      map[p] = await new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => resolve("");
        r.readAsDataURL(blob);
      });
    } catch { map[p] = ""; }
  }));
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
      ${reportHtml((p) => state.photoUrls[p] || "")}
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
