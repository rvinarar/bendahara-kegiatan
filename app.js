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
   (448px, PNG transparan teroptimasi) agar tidak bergantung file gambar
   terpisah di repo. Dipakai otomatis bila kegiatan belum upload
   logo sendiri; upload menggantikannya dan menghapus upload
   kembali ke logo bawaan ini. */
const DEFAULT_LOGO_SRC =
  "data:image/png;base64," +
  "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" +
  "Hb+T0L7be/3/9d9QPMjSO0UAAAAASUVORK5CYII=";
const DEFAULT_LOGO_KEY = "__logo_bawaan_darussalam__";
const logoKey = (ev) => (ev && ev.logo_path) || DEFAULT_LOGO_KEY;

const state = {
  user: null, profile: null, memberships: [], event: null, role: null,
  txns: [], members: [], invites: [], audit: [], photoUrls: {}, logoUrl: "",
  honors: [], honorAvailable: true,
  waLink: null, waAvailable: true,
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
      menempel di tiap pengeluaran, laporan siap cetak sekali klik.</p>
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
  /* Lampiran foto hanya untuk pengeluaran. Foto lama yang terlanjur
     ada di transaksi masuk tidak dimuat/ditampilkan lagi, tetapi
     berkas dan kolomnya dibiarkan utuh (tidak dihapus diam-diam). */
  for (const t of state.txns) {
    if (t.type !== "keluar") continue;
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
  if (t.type !== "keluar") return `<span class="muted">—</span>`;
  const parts = [];
  if (t.receipt_path && state.photoUrls[t.receipt_path])
    parts.push(`<a href="${state.photoUrls[t.receipt_path]}" target="_blank" rel="noopener"
      title="Foto struk/resi"><img class="thumb" src="${state.photoUrls[t.receipt_path]}" alt="Struk"></a>`);
  if (t.item_photo_path && state.photoUrls[t.item_photo_path])
    parts.push(`<a href="${state.photoUrls[t.item_photo_path]}" target="_blank" rel="noopener"
      title="Foto barang"><img class="thumb" src="${state.photoUrls[t.item_photo_path]}" alt="Barang"></a>`);
  return parts.length ? `<div class="thumbs">${parts.join("")}</div>`
    : `<span class="badge warn">belum ada struk</span>`;
}

/* ---------------- Tampilan utama ---------------- */
function render() {
  if (!state.user) return renderAuth();
  if (!state.event) return renderOnboarding();
  $app.innerHTML = `
    ${topbar()}
    <div class="tabs">
      ${[["ringkasan","Ringkasan"],["transaksi","Transaksi"],["honor","Honor"],["laporan","Laporan"],["tim","Tim"]]
        .map(([k, label]) =>
        `<button class="tab ${state.tab === k ? "active" : ""}" data-tab="${k}">${label}</button>`).join("")}
    </div>
    <div id="tab-body"></div>
    <dialog id="dlg"></dialog>`;
  bindTopbar();
  document.querySelectorAll("[data-tab]").forEach((b) =>
    b.onclick = () => { state.tab = b.dataset.tab; render(); });
  ({ ringkasan: renderSummary, transaksi: renderTxns, honor: renderHonor,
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
        <li>Honor panitia dicatat di menu <strong>Honor</strong>: isi penerima,
            jabatan, dan nominalnya — bisa banyak nama sekaligus dengan pola
            nominal per jabatan. Total honornya terhitung otomatis.</li>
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
  return `<table class="txn-table"><thead><tr>
      <th>Tanggal</th><th>Keterangan</th>
      <th class="num">Nominal</th><th>Bukti</th>${withActions && canEdit() ? "<th></th>" : ""}
    </tr></thead><tbody>
    ${list.map((t) => `<tr>
      <td class="txn-date">${fmtDate(t.txn_date)}</td>
      <td class="txn-desc">${esc(t.description)}${t.note ? `<div class="muted small">${esc(t.note)}</div>` : ""}</td>
      <td class="num txn-amount ${t.type === "masuk" ? "amount-in" : "amount-out"}">
        ${t.type === "masuk" ? "+" : "−"}${rp(t.amount)}</td>
      <td class="txn-proof">${thumbs(t)}</td>
      ${withActions && canEdit() ? `<td class="txn-actions">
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
    (!q || (t.description + " " + (t.note || "")).toLowerCase().includes(q)));
  document.getElementById("tab-body").innerHTML = `
    <div class="row no-print" style="margin:10px 0">
      <select id="f-type" class="narrow" style="width:auto">
        ${[["semua","Semua"],["masuk","Uang masuk"],["keluar","Uang keluar"]]
          .map(([v, l]) => `<option value="${v}" ${state.filterType === v ? "selected" : ""}>${l}</option>`).join("")}
      </select>
      <input id="f-text" placeholder="Cari keterangan…" value="${esc(state.filterText)}">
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
  const rows = [["Tanggal","Jenis","Keterangan","Jumlah","Harga satuan","Nominal","Catatan","Ada foto struk","Ada foto barang"]];
  for (const t of [...state.txns].reverse())
    rows.push([t.txn_date, t.type, t.description,
      t.quantity ?? "", t.unit_price ?? "", Number(t.amount),
      t.note,
      t.type === "keluar" && t.receipt_path ? "ya" : "tidak",
      t.type === "keluar" && t.item_photo_path ? "ya" : "tidak"]);
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
  a.download = `transaksi-${state.event.name.replace(/[^\w]+/g, "-")}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}


/* Pilihan foto: kamera belakang HP langsung atau galeri.
   Input kamera memakai capture="environment"; di desktop biasanya
   membuka pemilih file biasa. */
function photoPickerHtml(field) {
  return `<div class="photo-actions">
      <label class="photo-btn photo-btn-camera">📷 Ambil foto
        <input class="photo-input" name="${field}_camera" type="file"
          accept="image/*" capture="environment"></label>
      <label class="photo-btn">Pilih dari galeri
        <input class="photo-input" name="${field}" type="file" accept="image/*"></label>
    </div>
    <p class="muted small photo-chosen" id="chosen-${field}"></p>`;
}
function bindPhotoPicker(root, field) {
  const inputs = [root.querySelector(`[name="${field}_camera"]`),
                  root.querySelector(`[name="${field}"]`)];
  const preview = root.querySelector(`#preview-${field}`);
  const chosen = root.querySelector(`#chosen-${field}`);
  for (const input of inputs) {
    if (!input) continue;
    input.onchange = () => {
      const file = input.files && input.files[0];
      for (const other of inputs) if (other && other !== input) other.value = "";
      if (chosen) chosen.textContent = file ? `Foto terpilih: ${file.name || "hasil kamera"}` : "";
      if (!preview) return;
      if (!file) { preview.hidden = true; return; }
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    };
  }
}
function pickedPhoto(formData, field) {
  return [formData.get(`${field}_camera`), formData.get(field)]
    .find((file) => file && file.size > 0) || null;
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
      <label>Nominal (Rp)</label>
      <input name="amount" type="number" min="1" step="1" required
        value="${txn ? Number(txn.amount) : ""}" placeholder="Contoh: 250000">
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
      ${keluar ? `<label>Foto struk / resi</label>
      ${txn?.receipt_path && state.photoUrls[txn.receipt_path]
        ? `<img class="photo-preview" src="${state.photoUrls[txn.receipt_path]}" alt="Struk saat ini">
           <label class="small"><input type="checkbox" name="del_receipt" style="width:auto"> Hapus foto struk ini</label>` : ""}
      ${photoPickerHtml("receipt")}
      <img class="photo-preview" id="preview-receipt" alt="Pratinjau foto struk" hidden>
      <label>Foto barang pembelian</label>
      ${txn?.item_photo_path && state.photoUrls[txn.item_photo_path]
        ? `<img class="photo-preview" src="${state.photoUrls[txn.item_photo_path]}" alt="Foto barang saat ini">
           <label class="small"><input type="checkbox" name="del_item" style="width:auto"> Hapus foto barang ini</label>` : ""}
      ${photoPickerHtml("item")}
      <img class="photo-preview" id="preview-item" alt="Pratinjau foto barang" hidden>
      <p class="muted small">Foto otomatis diperkecil sebelum diupload agar hemat kuota.
      Foto hanya bisa dilihat anggota kegiatan ini.</p>` : ""}
      <div class="row" style="margin-top:14px">
        <button type="button" class="btn-soft" id="cancel">Batal</button>
        <button class="btn" id="save">Simpan</button>
      </div>
    </form>`;
  dlg.showModal();
  if (keluar) {
    bindPhotoPicker(dlg, "receipt");
    bindPhotoPicker(dlg, "item");
  }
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
        category: "",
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
      /* Uang masuk tanpa lampiran foto: tidak upload/hapus foto apa pun.
         Bila transaksi masuk lama terlanjur berfoto, kolom dan berkasnya
         dibiarkan utuh saat diedit (hanya tidak ditampilkan lagi). */
      for (const [field, kind, delName] of keluar ? [
          ["receipt", "struk", "del_receipt"], ["item", "barang", "del_item"]] : []) {
        const col = field === "receipt" ? "receipt_path" : "item_photo_path";
        const file = pickedPhoto(f, field);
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
/* Baris jabatan di blok Mengetahui. Bawaan Darussalam persis dua
   baris atas permintaan Ervina; sekolah lain memakai nama sekolah
   dari pengaturan, dipenggal rapi per kata bila terlalu panjang. */
function principalTitleLines(school) {
  const s = String(school || "").trim().replace(/\s+/g, " ");
  if (!s) return ["Kepala Satuan"];
  if (s.toLowerCase() === "smp islam darussalam palangka raya")
    return ["Kepala Satuan SMP Islam Darussalam", "Palangka Raya"];
  const words = `Kepala Satuan ${s}`.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    if (line && (line + " " + w).length > 42) { lines.push(line); line = w; }
    else line = line ? line + " " + w : w;
  }
  if (line) lines.push(line);
  return lines;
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
  const withPhotos = state.txns.filter((x) =>
    x.type === "keluar" && (x.receipt_path || x.item_photo_path));
  let lampNo = 0;
  const lampiran = withPhotos.map((x) => {
    const figs = [];
    const fig = (path, label) => {
      const src = imgSrc(path);
      return `<figure class="lampiran">${src
        ? `<img src="${src}" alt="${label}">`
        : `<div class="lampiran-missing">Foto ${label.toLowerCase()} tidak dapat
           dimuat saat file dibuat. Buka aplikasi lalu unduh ulang laporannya.</div>`}
        <figcaption><strong>Lampiran ${++lampNo} — ${label}.</strong>
        ${esc(x.description)} · ${fmtDate(x.txn_date)} · ${rp(x.amount)}</figcaption></figure>`;
    };
    if (x.item_photo_path) figs.push(fig(x.item_photo_path, "Foto barang"));
    if (x.receipt_path) figs.push(fig(x.receipt_path, "Struk/resi"));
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
    <div class="sign-block">
      <div class="sign-date">${d.city ? esc(d.city) + ", " : ""}${fmtDate(today())}</div>
      <div class="sign">
        <div><br>Ketua Panitia<div class="space"></div>${signName(d.chair)}</div>
        <div>Dibuat oleh,<br>Bendahara Panitia<div class="space"></div>${signName(d.treasurer)}</div>
      </div>
      <div class="sign-principal">
        <div>Mengetahui,<br>${principalTitleLines(d.school).map(esc).join("<br>")}
          <div class="space"></div>${signName(d.principal)}</div>
      </div>
    </div>
    ${lampiran ? `<div class="page-break"></div>
      <h2 class="report-title">LAMPIRAN FOTO BARANG DAN STRUK</h2>
      <div class="sub">${esc(d.ev.name)}</div>
      <div class="lampiran-grid">${lampiran}</div>`
      : `<p class="muted" style="margin-top:24px">Belum ada foto lampiran.
         Upload foto struk dan barang pada transaksi pengeluaran agar muncul di sini.</p>`}`;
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
/* Ambil foto lampiran + logo sebagai data URL untuk disematkan ke
   PDF/Word. Jalur utama: unduh langsung dari Storage Supabase
   (sb.storage.download, terautentikasi) — mengambil signed URL dengan
   fetch biasa bisa gagal/berisi pesan error, dan blob error itu dulu
   ikut tersemat sehingga gambar lampiran kosong di PDF/Word.
   Setiap blob diperiksa benar-benar gambar; foto diperkecil maks
   1000px JPEG agar file Word/PDF ringan dan Word di HP tidak kewalahan
   membuka base64 besar. Mengembalikan { map, failures }. */
async function imageDataUrls() {
  await refreshPhotoUrls();
  const paths = [];
  if (state.event.logo_path) paths.push(state.event.logo_path);
  for (const t of state.txns) {
    if (t.type !== "keluar") continue;
    if (t.receipt_path) paths.push(t.receipt_path);
    if (t.item_photo_path) paths.push(t.item_photo_path);
  }
  const blobToDataUrl = (blob) => new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ""));
    r.onerror = () => resolve("");
    r.readAsDataURL(blob);
  });
  const shrink = async (blob, keepPng) => {
    try {
      const bmp = await createImageBitmap(blob);
      const max = 1000;
      const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
      if (scale >= 1 && blob.size < 350000) return blobToDataUrl(blob);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bmp.width * scale));
      canvas.height = Math.max(1, Math.round(bmp.height * scale));
      const ctx = canvas.getContext("2d");
      if (!keepPng) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const out = await new Promise((resolve) =>
        canvas.toBlob(resolve, keepPng ? "image/png" : "image/jpeg", 0.82));
      return out ? blobToDataUrl(out) : "";
    } catch { return ""; }
  };
  const map = {};
  const failures = [];
  await Promise.all([...new Set(paths)].map(async (p) => {
    let blob = null;
    try {
      const { data, error } = await sb.storage.from(BUCKET).download(p);
      if (!error && data && /^image\//.test(data.type || "")) blob = data;
    } catch { /* lanjut ke cadangan signed URL */ }
    if (!blob && state.photoUrls[p]) {
      try {
        const res = await fetch(state.photoUrls[p]);
        if (res.ok) {
          const b = await res.blob();
          if (/^image\//.test(b.type || "")) blob = b;
        }
      } catch { /* dicatat sebagai gagal di bawah */ }
    }
    const dataUrl = blob
      ? await shrink(blob, p === state.event.logo_path && /png|webp/.test(blob.type))
      : "";
    if (dataUrl.startsWith("data:image/")) map[p] = dataUrl;
    else { map[p] = ""; failures.push(p); }
  }));
  /* Logo bawaan sudah berupa data URI, langsung disematkan agar
     PDF/Word mandiri tanpa mengambil file apa pun. */
  if (!state.event.logo_path) map[DEFAULT_LOGO_KEY] = DEFAULT_LOGO_SRC;
  return { map, failures };
}
const photoFailNote = (failures) => failures.length
  ? ` Tapi ${failures.length} foto gagal dimuat dan ditandai di lampiran — ` +
    "periksa koneksi lalu unduh ulang."
  : "";

/* Word asli (.docx) memakai pustaka docx dari CDN, dimuat hanya saat
   tombol Unduh Word ditekan (±1,1MB, sayang kuota bila dimuat selalu).
   Pendekatan lama .doc berisi HTML ditinggalkan: Word di HP mengabaikan
   lebar tabel HTML sehingga kolomnya menyempit jadi vertikal satu huruf
   per baris. Di .docx lebar kolom terkunci di grid tabel (twips),
   jadi tampil sama di Word HP maupun laptop. */
const DOCX_CDN = "https://cdn.jsdelivr.net/npm/docx@9.19.0/dist/index.iife.js";
let docxLibPromise = null;
function loadDocxLib() {
  if (window.docx && window.docx.Document) return Promise.resolve(window.docx);
  if (!docxLibPromise) {
    docxLibPromise = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = DOCX_CDN;
      el.onload = () => window.docx && window.docx.Document
        ? resolve(window.docx)
        : reject(new Error("Pustaka Word tidak tersedia"));
      el.onerror = () => reject(new Error("Pustaka Word gagal dimuat"));
      setTimeout(() => reject(new Error("Pustaka Word lama dimuat")), 20000);
      document.head.appendChild(el);
    }).catch((e) => { docxLibPromise = null; throw e; });
  }
  return docxLibPromise;
}
function dataUrlBytes(dataUrl) {
  const m = /^data:image\/(png|jpeg|jpg|gif|bmp);base64,(.*)$/.exec(dataUrl || "");
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { type: m[1] === "jpg" ? "jpeg" : m[1], bytes };
}
function imageNaturalSize(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    img.onerror = () => resolve({ w: 1, h: 1 });
    img.src = dataUrl;
  });
}
/* ImageRun dari data URL, diperkecil proporsional masuk kotak maks. */
async function docxImage(D, dataUrl, maxW, maxH) {
  const parsed = dataUrlBytes(dataUrl);
  if (!parsed) return null;
  const { w, h } = await imageNaturalSize(dataUrl);
  const scale = Math.min(maxW / w, maxH / h, 1);
  return new D.ImageRun({
    type: parsed.type,
    data: parsed.bytes,
    transformation: {
      width: Math.max(1, Math.round(w * scale)),
      height: Math.max(1, Math.round(h * scale)),
    },
  });
}

async function buildWordDocument(D, imgs) {
  const d = reportData();
  const t = totals();
  const CONTENT_W = 9866; /* A4 11906 twips - margin kiri/kanan 1020+1020 */
  const run = (text, o = {}) => new D.TextRun({ text: String(text), ...o });
  const para = (children, o = {}) => new D.Paragraph({
    children: Array.isArray(children) ? children
      : [typeof children === "string" ? run(children) : children],
    spacing: { after: 0 },
    ...o,
  });
  const center = (children, o = {}) =>
    para(children, { alignment: D.AlignmentType.CENTER, ...o });
  const single = (color = "666666", size = 6) =>
    ({ style: D.BorderStyle.SINGLE, size, color });
  const noBorder = { style: D.BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const tableBorders = {
    top: single(), bottom: single(), left: single(), right: single(),
    insideHorizontal: single(), insideVertical: single(),
  };
  const noBorders = {
    top: noBorder, bottom: noBorder, left: noBorder, right: noBorder,
    insideHorizontal: noBorder, insideVertical: noBorder,
  };
  const cell = (children, o = {}) => new D.TableCell({
    children: Array.isArray(children) ? children : [children],
    verticalAlign: D.VerticalAlign.TOP,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    ...o,
  });
  const textCell = (text, o = {}) => {
    const { bold, shading, align, color, size, ...cellOpts } = o;
    return cell(para(run(text, { bold: !!bold, color, size: size || 22 }),
      align ? { alignment: align } : {}),
      { ...(shading ? { shading: { fill: shading } } : {}), ...cellOpts });
  };
  const makeTable = (columnWidths, rows, borders = tableBorders) => new D.Table({
    width: { size: CONTENT_W, type: D.WidthType.DXA },
    columnWidths,
    layout: D.TableLayoutType.FIXED,
    borders,
    rows,
  });
  const headRow = (labels, aligns) => new D.TableRow({
    tableHeader: true,
    cantSplit: true,
    children: labels.map((label, i) => textCell(label, {
      bold: true, shading: "EEEEEE",
      align: aligns && aligns[i] === "right" ? D.AlignmentType.RIGHT : undefined,
    })),
  });
  const descCell = (x) => cell([
    para(run(x.description, { size: 22 })),
    ...(x.note ? [para(run(x.note, { size: 20, color: "555555" }))] : []),
  ]);
  const heading = (text) => para(run(text, { bold: true, size: 24 }),
    { spacing: { before: 300, after: 120 }, keepNext: true });

  /* --- Kop surat: logo kiri, teks tengah, garis ganda di bawah --- */
  const logoRun = await docxImage(D, imgs[logoKey(state.event)] || "", 84, 84);
  const kopLines = [
    d.org ? center(run(d.org.toUpperCase(), { bold: true, size: 28 })) : null,
    d.school ? center(run(d.school.toUpperCase(),
      { bold: true, size: 32, color: "1A56A8" })) : null,
    d.npsn ? center(run("NPNS: " + d.npsn, { size: 20 })) : null,
    d.address ? center(run(d.address, { size: 20 })) : null,
    d.contact ? center(run(d.contact, { size: 20 })) : null,
  ].filter(Boolean);
  const kop = makeTable([1300, CONTENT_W - 2600, 1300], [
    new D.TableRow({
      cantSplit: true,
      children: [
        cell(logoRun ? para(logoRun) : para(""),
          { verticalAlign: D.VerticalAlign.CENTER }),
        cell(kopLines.length ? kopLines : [para("")],
          { verticalAlign: D.VerticalAlign.CENTER }),
        cell(para("")),
      ],
    }),
  ], { ...noBorders,
    bottom: { style: D.BorderStyle.DOUBLE, size: 12, color: "000000" } });

  /* --- Tabel uang masuk & pengeluaran --- */
  const masukTotal = d.masuk.reduce((s, x) => s + Number(x.amount), 0);
  const masukTable = makeTable([650, 2100, 4216, 2900], [
    headRow(["No", "Tanggal", "Uraian", "Total"], [null, null, null, "right"]),
    ...(d.masuk.length ? d.masuk.map((x, i) => new D.TableRow({
      cantSplit: true,
      children: [
        textCell(i + 1),
        textCell(fmtDate(x.txn_date)),
        descCell(x),
        textCell(rp(x.amount), { align: D.AlignmentType.RIGHT }),
      ],
    })) : [new D.TableRow({ children: [
      textCell("Belum ada catatan uang masuk.",
        { color: "555555", columnSpan: 4 })] })]),
    new D.TableRow({ cantSplit: true, children: [
      textCell("Total uang masuk", { bold: true, shading: "F5F5F5", columnSpan: 3 }),
      textCell(rp(masukTotal),
        { bold: true, shading: "F5F5F5", align: D.AlignmentType.RIGHT }),
    ] }),
  ]);
  const keluarTotal = d.keluar.reduce((s, x) => s + Number(x.amount), 0);
  const keluarTable = makeTable([550, 1900, 3016, 1000, 1500, 1900], [
    headRow(["No", "Tanggal", "Uraian", "Jumlah", "Harga", "Total"],
      [null, null, null, "right", "right", "right"]),
    ...(d.keluar.length ? d.keluar.map((x, i) => {
      const { q, p } = qtyPrice(x);
      return new D.TableRow({
        cantSplit: true,
        children: [
          textCell(i + 1),
          textCell(fmtDate(x.txn_date)),
          descCell(x),
          textCell(fmtQty(q), { align: D.AlignmentType.RIGHT }),
          textCell(p ? rp(p) : "—", { align: D.AlignmentType.RIGHT }),
          textCell(rp(x.amount), { align: D.AlignmentType.RIGHT }),
        ],
      });
    }) : [new D.TableRow({ children: [
      textCell("Belum ada catatan pengeluaran.",
        { color: "555555", columnSpan: 6 })] })]),
    new D.TableRow({ cantSplit: true, children: [
      textCell("Total pengeluaran", { bold: true, shading: "F5F5F5", columnSpan: 5 }),
      textCell(rp(keluarTotal),
        { bold: true, shading: "F5F5F5", align: D.AlignmentType.RIGHT }),
    ] }),
  ]);
  const ringkasanTable = makeTable([6866, 3000], [
    ["Total uang masuk", rp(t.masuk), false],
    ["Total uang keluar", rp(t.keluar), false],
    ["Saldo akhir", rp(t.saldo), true],
  ].map(([label, value, bold]) => new D.TableRow({
    cantSplit: true,
    children: [
      textCell(label, { bold, shading: bold ? "F5F5F5" : undefined }),
      textCell(value, { bold, shading: bold ? "F5F5F5" : undefined,
        align: D.AlignmentType.RIGHT }),
    ],
  })));

  /* --- Blok tanda tangan utuh: satu tabel tanpa garis, keepNext
     berantai di semua paragraf kecuali nama terakhir, agar Ketua,
     Bendahara, dan Mengetahui tidak terputus antarhalaman. --- */
  const signCell = (role, name, lead = "") => cell([
    center(run(lead, { size: 24 }), { keepNext: true, keepLines: true }),
    center(run(role, { size: 24 }), { keepNext: true, keepLines: true }),
    center(run(name || DOTS, { bold: true, size: 24 }),
      { spacing: { before: 900, after: 0 },
        keepNext: true, keepLines: true }),
  ]);
  const tandaTangan = [makeTable([CONTENT_W / 2, CONTENT_W / 2], [
    new D.TableRow({
      cantSplit: true,
      children: [cell(para(
        run(`${d.city ? d.city + ", " : ""}${fmtDate(today())}`, { size: 24 }),
        { alignment: D.AlignmentType.RIGHT,
          spacing: { before: 300, after: 120 },
          keepNext: true, keepLines: true }), { columnSpan: 2 })],
    }),
    new D.TableRow({
      cantSplit: true,
      children: [signCell("Ketua Panitia", d.chair),
                 signCell("Bendahara Panitia", d.treasurer, "Dibuat oleh,")],
    }),
    new D.TableRow({
      cantSplit: true,
      children: [cell([
        center(run("Mengetahui,", { size: 24 }),
          { spacing: { before: 300, after: 0 },
            keepNext: true, keepLines: true }),
        ...principalTitleLines(d.school).map((line) =>
          center(run(line, { size: 24 }),
            { keepNext: true, keepLines: true })),
        center(run(d.principal || DOTS, { bold: true, size: 24 }),
          { spacing: { before: 900, after: 0 }, keepLines: true }),
      ], { columnSpan: 2 })],
    }),
  ], noBorders)];

  /* --- Lampiran foto bernomor, halaman baru, 2 kolom --- */
  const figs = [];
  let lampNo = 0;
  for (const x of state.txns) {
    if (x.type !== "keluar") continue;
    for (const [path, label] of [[x.item_photo_path, "Foto barang"],
                                 [x.receipt_path, "Struk/resi"]]) {
      if (!path) continue;
      lampNo++;
      const imgRun = await docxImage(D, imgs[path] || "", 300, 400);
      figs.push(cell([
        imgRun ? para(imgRun, { spacing: { after: 80 } })
          : para(run(`Foto ${label.toLowerCase()} tidak dapat dimuat saat ` +
              "file dibuat. Buka aplikasi lalu unduh ulang laporannya.",
              { size: 20, color: "555555", italics: true }),
              { spacing: { after: 80 } }),
        para([
          run(`Lampiran ${lampNo} — ${label}. `, { bold: true, size: 20 }),
          run(`${x.description} · ${fmtDate(x.txn_date)} · ${rp(x.amount)}`,
            { size: 20, color: "333333" }),
        ]),
      ]));
    }
  }
  const lampiran = figs.length ? [
    center(run("LAMPIRAN FOTO BARANG DAN STRUK", { bold: true, size: 28 }),
      { pageBreakBefore: true, keepNext: true }),
    center(run(d.ev.name, { size: 22, color: "444444" }),
      { spacing: { after: 240 }, keepNext: true }),
    makeTable([CONTENT_W / 2, CONTENT_W / 2],
      figs.reduce((rows, figCell, i) => {
        if (i % 2 === 0) rows.push(new D.TableRow({
          cantSplit: true,
          children: [figCell, figs[i + 1] || cell(para(""))],
        }));
        return rows;
      }, []),
      { ...tableBorders,
        top: single("999999"), bottom: single("999999"),
        left: single("999999"), right: single("999999"),
        insideHorizontal: single("999999"), insideVertical: single("999999") }),
  ] : [para(run("Belum ada foto lampiran. Upload foto struk dan barang " +
      "pada transaksi pengeluaran agar muncul di sini.", { size: 22, color: "555555" }),
      { spacing: { before: 480, after: 0 } })];

  return new D.Document({
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 24 },
          paragraph: { spacing: { after: 0 } },
        },
      },
    },
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838 }, /* A4 */
          margin: { top: 1134, bottom: 1134, left: 1020, right: 1020 },
        },
      },
      children: [
        kop,
        center(run("RINCIAN PENGELUARAN KEGIATAN " + d.ev.name.toUpperCase(),
          { bold: true, size: 28 }),
          { spacing: { before: 280, after: 0 }, keepNext: true }),
        ...(d.school ? [center(run(d.school.toUpperCase(),
          { bold: true, size: 24 }), { keepNext: true })] : []),
        center(run("TAHUN " + d.year, { bold: true, size: 24 }),
          { keepNext: true }),
        ...(d.ev.description || d.ev.event_date || d.ev.location
          ? [center(run(
              `${d.ev.description || ""}` +
              `${d.ev.event_date ? " · " + fmtDate(d.ev.event_date) : ""}` +
              `${d.ev.location ? " · " + d.ev.location : ""}`,
              { size: 22, color: "444444" }),
              { spacing: { after: 160 } })]
          : []),
        heading("Rincian Uang Masuk"),
        masukTable,
        heading("Rincian Pengeluaran"),
        keluarTable,
        heading("Ringkasan"),
        ringkasanTable,
        para(run("", { size: 2 }), { spacing: { after: 0 } }),
        ...tandaTangan,
        ...lampiran,
      ],
    }],
  });
}

async function downloadWord() {
  const btn = document.getElementById("dl-word");
  if (btn) { btn.disabled = true; btn.textContent = "Menyiapkan Word…"; }
  toast("Menyiapkan file Word…");
  try {
    let D;
    try {
      D = await loadDocxLib();
    } catch {
      toast("Pembuat Word gagal dimuat (periksa koneksi internet). " +
        "Silakan gunakan Unduh PDF untuk laporan yang sama.");
      return;
    }
    const { map: imgs, failures } = await imageDataUrls();
    const doc = await buildWordDocument(D, imgs);
    const blob = await D.Packer.toBlob(doc);
    downloadBlob(blob, fileBase() + ".docx");
    toast("File Word (.docx) diunduh." + photoFailNote(failures));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Unduh Word"; }
  }
}

/* Pemecahan halaman PDF diatur MANUAL di klon sebelum ditangkap.
   Pemutus halaman bawaan html2pdf menyisipkan pengganjalnya sendiri
   SETELAH tinggi tangkapan diukur, sehingga isi bergeser melewati
   tinggi canvas dan bagian akhir (lampiran foto) terpotong hilang,
   sementara blok TTD terdorong sendirian ke halaman berikutnya.
   Klon selebar 794px dipetakan ke A4 (210x297mm), jadi satu halaman
   setinggi 794*297/210 px di klon. */
const PDF_PAGE_H = 794 * 297 / 210;
/* Tinggi pengganjal agar elemen yang mulai di `top` pindah tepat ke
   awal halaman berikutnya; 0 bila sudah di awal halaman. */
const pdfPageSpacer = (top, pageH = PDF_PAGE_H) => {
  const rest = ((top % pageH) + pageH) % pageH;
  return rest <= 2 ? 0 : pageH - rest;
};
const pdfInsertSpacer = (beforeEl, height) => {
  if (!beforeEl || height <= 0) return;
  const spacer = document.createElement("div");
  spacer.className = "pdf-page-spacer";
  spacer.style.height = height + "px";
  beforeEl.parentNode.insertBefore(spacer, beforeEl);
};

/* Jaga blok tanda tangan (kota+tanggal, Ketua, Bendahara, Mengetahui,
   Kepala Satuan + nama) tidak terputus antarhalaman PDF dan tidak
   sendirian sehalaman bila masih bisa dimuatkan. Bila blok melewati
   batas halaman: ruang tanda tangan dan jarak antarbarisnya
   dipadatkan dulu secukupnya agar blok tetap muat di halaman yang
   sama; bila tetap tidak muat, sisipkan pengganjal setinggi sisa
   halaman agar seluruh blok pindah utuh ke halaman berikutnya. */
function keepSignBlockTogether(clone) {
  const block = clone.querySelector(".sign-block");
  if (!block) return;
  const pageH = PDF_PAGE_H;
  const measure = () => {
    const c = clone.getBoundingClientRect();
    const b = block.getBoundingClientRect();
    return { top: b.top - c.top, bottom: b.bottom - c.top, height: b.height };
  };
  let m = measure();
  if (m.height >= pageH) return; /* blok lebih tinggi dari sehalaman: biarkan */
  const boundaryAfter = (top) => Math.ceil((top + 1) / pageH) * pageH;
  let boundary = boundaryAfter(m.top);
  if (m.bottom <= boundary) return; /* sudah utuh di satu halaman */
  /* Padatkan: ruang TTD 72px -> min 24px, lalu jarak antarbaris blok. */
  let need = m.bottom - boundary + 6;
  const spaces = [...block.querySelectorAll(".space")];
  spaces.forEach((el, i) => {
    if (need <= 0) return;
    const share = Math.ceil(need / (spaces.length - i));
    const cut = Math.min(share, Math.max(0, el.offsetHeight - 24));
    if (cut > 0) { el.style.height = (el.offsetHeight - cut) + "px"; need -= cut; }
  });
  if (need > 0) {
    const principal = block.querySelector(".sign-principal");
    const sign = block.querySelector(".sign");
    const cuts = [
      [principal, "marginTop", 8], [block, "marginTop", 10], [sign, "marginTop", 2],
    ];
    for (const [el, prop, min] of cuts) {
      if (!el || need <= 0) break;
      const cur = parseFloat(getComputedStyle(el)[prop]) || 0;
      const cut = Math.min(need, Math.max(0, cur - min));
      if (cut > 0) { el.style[prop] = (cur - cut) + "px"; need -= cut; }
    }
  }
  m = measure();
  boundary = boundaryAfter(m.top);
  if (m.bottom <= boundary) return; /* muat setelah dipadatkan */
  /* Tidak muat: ganjal sisa halaman, blok mulai utuh di halaman baru. */
  pdfInsertSpacer(block, boundary - m.top + 2);
}

/* Lampiran foto selalu mulai di halaman baru sesudah blok TTD, dan
   tiap foto tidak terpotong batas halaman. Pengganjal disisipkan
   sebelum tangkapan dan tinggi klon diukur sesudahnya, jadi tidak
   ada isi yang bergeser keluar canvas. */
function paginatePdfClone(clone) {
  keepSignBlockTogether(clone);
  const relTop = (el) =>
    el.getBoundingClientRect().top - clone.getBoundingClientRect().top;
  const breakEl = clone.querySelector(".page-break");
  if (breakEl) pdfInsertSpacer(breakEl, pdfPageSpacer(relTop(breakEl)));
  for (const fig of clone.querySelectorAll("figure.lampiran")) {
    const top = relTop(fig);
    const height = fig.getBoundingClientRect().height;
    const boundary = Math.ceil((top + 1) / PDF_PAGE_H) * PDF_PAGE_H;
    if (height < PDF_PAGE_H && top + height > boundary)
      pdfInsertSpacer(fig, pdfPageSpacer(top));
  }
}

/* PDF dibuat dari klon laporan khusus selebar A4 (794px) yang ditaruh
   ter-render di pojok kiri atas layar, BUKAN dari elemen laporan yang
   sedang tampil. Menangkap elemen yang sedang tampil di HP membuat
   html2canvas salah menghitung posisi scroll sehingga isi laporan
   bergeser keluar halaman dan PDF-nya kosong. Gambar disematkan
   sebagai data URL (seperti Word) agar tidak gagal karena CORS
   signed URL, dan ditunggu sampai termuat sebelum ditangkap. */
async function downloadPdf() {
  return downloadPdfDoc({
    html: null, filename: fileBase() + ".pdf",
    btnId: "dl-pdf", btnLabel: "Unduh PDF",
  });
}
async function downloadPdfDoc({ html, filename, btnId, btnLabel }) {
  if (!window.html2pdf) {
    toast("Pembuat PDF belum termuat. Gunakan Cetak / Simpan PDF dari browser.");
    window.print();
    return;
  }
  const btn = btnId ? document.getElementById(btnId) : null;
  if (btn) { btn.disabled = true; btn.textContent = "Menyiapkan PDF…"; }
  toast("Menyiapkan file PDF…");
  let wrap = null;
  const prevScrollY = window.scrollY;
  try {
    const { map: imgs, failures } = await imageDataUrls();
    wrap = document.createElement("div");
    wrap.id = "pdf-clone-wrap";
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = `<style>
      #pdf-clone-wrap{position:absolute;top:0;left:0;width:794px;z-index:9998;
        background:#fff;overflow:hidden;margin:0;padding:0}
      #pdf-clone{width:794px;padding:32px 45px;background:#fff;color:#111;
        border:0;border-radius:0;box-shadow:none;margin:0;
        font-family:"Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif;
        font-size:14px;line-height:1.45}
      #pdf-clone *{box-sizing:border-box;color:#111}
      #pdf-clone h2{text-align:center;margin:.2em 0}
      #pdf-clone h3{margin:.8em 0 .35em}
      #pdf-clone .sub{text-align:center;color:#555;margin-bottom:18px}
      #pdf-clone .muted{color:#555}
      #pdf-clone .small{font-size:.88rem}
      #pdf-clone .kop{display:flex;align-items:center;gap:16px;
        border-bottom:3px double #333;padding-bottom:8px;margin-bottom:12px}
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
      #pdf-clone th,#pdf-clone td{padding:7px 8px;text-align:left;vertical-align:top}
      #pdf-clone .report-table th,#pdf-clone .report-table td{border:1px solid #999}
      #pdf-clone .report-table th{background:#eee;font-weight:600}
      #pdf-clone td.num,#pdf-clone th.num{text-align:right;white-space:nowrap}
      #pdf-clone tr.total td{font-weight:700;background:#f5f5f5}
      #pdf-clone .sign-block{margin-top:36px;break-inside:avoid;page-break-inside:avoid}
      #pdf-clone .sign-date{text-align:right;margin-top:0}
      #pdf-clone .sign{display:flex;gap:24px;margin-top:10px;text-align:center}
      #pdf-clone .sign>div{flex:1}
      #pdf-clone .sign .space{height:60px}
      #pdf-clone .sign-principal{text-align:center;margin-top:30px}
      #pdf-clone .sign-principal .space{height:60px}
      #pdf-clone .page-break{height:1px;break-before:page;page-break-before:always}
      #pdf-clone .lampiran-grid{display:block}
      #pdf-clone figure.lampiran{display:inline-block;width:48%;vertical-align:top;
        margin:0 1% 16px 0;border:1px solid #bbb;border-radius:12px;padding:12px}
      #pdf-clone .lampiran img{width:100%;height:auto;max-height:430px;object-fit:contain;display:block;background:#fafafa}
      #pdf-clone .lampiran-missing{border:1px dashed #999;color:#555;padding:28px 10px;text-align:center}
      #pdf-clone .lampiran figcaption{font-size:.88rem;color:#555;margin-top:8px}
    </style><div id="pdf-clone">${typeof html === "function" ? html(imgs)
      : html != null ? html
      : reportHtml((p) => imgs[p] || "")}</div>`;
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
    paginatePdfClone(clone);
    const height = Math.ceil(clone.getBoundingClientRect().height);
    if (!height) throw new Error("Klon laporan kosong");
    await window.html2pdf().set({
      margin: 0,
      filename,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2, useCORS: true, allowTaint: false,
        backgroundColor: "#ffffff",
        scrollX: 0, scrollY: 0, x: 0, y: 0,
        width: 794, height, windowWidth: 794,
      },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      /* Pemecahan halaman sudah diatur manual oleh paginatePdfClone;
         pemutus bawaan html2pdf dimatikan agar pengganjalnya tidak
         menggeser lampiran keluar tinggi tangkapan. */
      pagebreak: { mode: [] },
    }).from(clone).save();
    toast("File PDF diunduh." + photoFailNote(failures));
  } catch (e) {
    console.error(e);
    toast("PDF langsung gagal dibuat. Gunakan Cetak / Simpan PDF dari browser.");
    window.print();
  } finally {
    if (wrap) wrap.remove();
    window.scrollTo(0, prevScrollY);
    if (btn) { btn.disabled = false; btn.textContent = btnLabel || "Unduh PDF"; }
  }
}

/* Excel asli (.xlsx) memakai ExcelJS dari CDN, dimuat hanya saat
   tombol Unduh Excel ditekan. Pustaka SheetJS gratis yang dipakai
   sebelumnya tidak mendukung gaya sel maupun gambar, sehingga kop
   tanpa logo, tabel tanpa garis, dan blok tanda tangan menyebar.
   ExcelJS mendukung logo tertanam, arsiran, garis, lebar kolom,
   format angka, dan pengaturan cetak A4. */
const EXCELJS_CDN = "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js";
let excelLibPromise = null;
function loadExcelLib() {
  if (window.ExcelJS && window.ExcelJS.Workbook)
    return Promise.resolve(window.ExcelJS);
  if (!excelLibPromise) {
    excelLibPromise = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = EXCELJS_CDN;
      el.onload = () => window.ExcelJS && window.ExcelJS.Workbook
        ? resolve(window.ExcelJS)
        : reject(new Error("Pustaka Excel tidak tersedia"));
      el.onerror = () => reject(new Error("Pustaka Excel gagal dimuat"));
      setTimeout(() => reject(new Error("Pustaka Excel lama dimuat")), 20000);
      document.head.appendChild(el);
    }).catch((e) => { excelLibPromise = null; throw e; });
  }
  return excelLibPromise;
}
/* Logo kop sebagai data URL untuk disematkan ke Excel. Logo bawaan
   sudah data URI; logo upload diambil dari Storage (jalur utama
   terautentikasi, cadangan signed URL) dan diperiksa benar-benar
   gambar. Format webp diubah ke PNG karena Excel tidak mendukungnya. */
async function logoDataUrl() {
  const path = state.event.logo_path;
  if (!path) return DEFAULT_LOGO_SRC;
  await refreshPhotoUrls();
  let blob = null;
  try {
    const { data, error } = await sb.storage.from(BUCKET).download(path);
    if (!error && data && /^image\//.test(data.type || "")) blob = data;
  } catch { /* lanjut ke cadangan signed URL */ }
  if (!blob && state.photoUrls[path]) {
    try {
      const res = await fetch(state.photoUrls[path]);
      if (res.ok) {
        const b = await res.blob();
        if (/^image\//.test(b.type || "")) blob = b;
      }
    } catch { /* logo kosong, kop teks tetap tampil */ }
  }
  if (!blob) return "";
  if (/webp/.test(blob.type)) {
    try {
      const bmp = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width; canvas.height = bmp.height;
      canvas.getContext("2d").drawImage(bmp, 0, 0);
      return canvas.toDataURL("image/png");
    } catch { return ""; }
  }
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ""));
    r.onerror = () => resolve("");
    r.readAsDataURL(blob);
  });
}

async function buildExcelWorkbook(E, logoSrc) {
  const d = reportData();
  const t = totals();
  const wb = new E.Workbook();
  wb.creator = "Bendahara Kegiatan";
  wb.title = "Rincian Pengeluaran Kegiatan " + d.ev.name;
  const ws = wb.addWorksheet("Rincian Pengeluaran", {
    pageSetup: {
      paperSize: 9, /* A4 */
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.45, right: 0.45, top: 0.5, bottom: 0.5,
                 header: 0.3, footer: 0.3 },
    },
  });
  ws.columns = [
    { width: 7 },   /* No */
    { width: 19 },  /* Tanggal */
    { width: 38 },  /* Uraian */
    { width: 12 },  /* Jumlah */
    { width: 17 },  /* Harga */
    { width: 19 },  /* Total */
  ];
  const FONT = "Calibri";
  const thin = { style: "thin", color: { argb: "FF999999" } };
  const cellBorders = { top: thin, left: thin, bottom: thin, right: thin };
  const headerFill = { type: "pattern", pattern: "solid",
    fgColor: { argb: "FFEEEEEE" } };
  const totalFill = { type: "pattern", pattern: "solid",
    fgColor: { argb: "FFF5F5F5" } };
  const RP_FMT = '"Rp"#,##0;-"Rp"#,##0';
  let row = 0;
  const put = (r, c, value, o = {}) => {
    const cell = ws.getCell(r, c);
    cell.value = value;
    cell.font = { name: FONT, size: o.size || 11, bold: !!o.bold,
      italic: !!o.italic,
      color: o.color ? { argb: o.color } : undefined };
    cell.alignment = { horizontal: o.align || "left",
      vertical: "middle", wrapText: !!o.wrap };
    if (o.fill) cell.fill = o.fill;
    if (o.border) cell.border = o.border;
    if (o.numFmt) cell.numFmt = o.numFmt;
    return cell;
  };
  const merged = (r, c1, c2, value, o = {}) => {
    ws.mergeCells(r, c1, r, c2);
    const cell = put(r, c1, value, o);
    if (o.border || o.fill) {
      for (let c = c1 + 1; c <= c2; c++) {
        const extra = ws.getCell(r, c);
        if (o.border) extra.border = o.border;
        if (o.fill) extra.fill = o.fill;
      }
    }
    return cell;
  };
  const borderRow = (r, c1 = 1, c2 = 6) => {
    for (let c = c1; c <= c2; c++) ws.getCell(r, c).border = cellBorders;
  };

  /* --- Kop surat: logo kiri, teks tengah, garis ganda di bawah --- */
  const kopLines = [
    d.org ? { text: d.org.toUpperCase(), size: 13, bold: true, h: 19 } : null,
    d.school ? { text: d.school.toUpperCase(), size: 16, bold: true,
      color: "FF1A56A8", h: 24 } : null,
    d.npsn ? { text: "NPNS: " + d.npsn, size: 10, h: 15 } : null,
    d.address ? { text: d.address, size: 10, h: 15 } : null,
    d.contact ? { text: d.contact, size: 10, h: 15 } : null,
  ].filter(Boolean);
  kopLines.forEach((line, i) => {
    row++;
    ws.getRow(row).height = line.h;
    merged(row, 2, 6, line.text,
      { align: "center", wrap: true, size: line.size,
        bold: line.bold, color: line.color });
  });
  if (!kopLines.length) { row++; ws.getRow(row).height = 15; }
  const kopBottom = { style: "double", color: { argb: "FF000000" } };
  for (let c = 1; c <= 6; c++)
    ws.getCell(row, c).border = { bottom: kopBottom };
  const parsedLogo = dataUrlBytes(logoSrc);
  if (parsedLogo) {
    const { w, h } = await imageNaturalSize(logoSrc);
    const scale = Math.min(84 / w, 84 / h, 1);
    const imageId = wb.addImage({
      base64: logoSrc.split(",")[1],
      extension: parsedLogo.type === "jpeg" ? "jpeg" : parsedLogo.type,
    });
    ws.addImage(imageId, {
      tl: { col: 0, row: 0 },
      ext: { width: Math.max(1, Math.round(w * scale)),
             height: Math.max(1, Math.round(h * scale)) },
    });
  }

  /* --- Judul --- */
  row += 2;
  ws.getRow(row).height = 21;
  merged(row, 1, 6, "RINCIAN PENGELUARAN KEGIATAN " + d.ev.name.toUpperCase(),
    { align: "center", wrap: true, size: 14, bold: true });
  if (d.school) {
    row++;
    merged(row, 1, 6, d.school.toUpperCase(),
      { align: "center", wrap: true, size: 12, bold: true });
  }
  row++;
  merged(row, 1, 6, "TAHUN " + d.year,
    { align: "center", size: 12, bold: true });
  if (d.ev.description || d.ev.event_date || d.ev.location) {
    row++;
    merged(row, 1, 6,
      `${d.ev.description || ""}` +
      `${d.ev.event_date ? " · " + fmtDate(d.ev.event_date) : ""}` +
      `${d.ev.location ? " · " + d.ev.location : ""}`,
      { align: "center", wrap: true, size: 11, color: "FF444444" });
  }

  const heading = (text) => {
    row += 2;
    ws.getRow(row).height = 19;
    merged(row, 1, 6, text, { size: 12, bold: true });
  };
  const descText = (x) => x.description + (x.note ? "\n" + x.note : "");
  const descHeight = (x) => {
    const lines = Math.ceil(descText(x).length / 38) +
      (x.note ? 1 : 0);
    return Math.max(18, lines * 15);
  };

  /* --- Rincian Uang Masuk --- */
  heading("Rincian Uang Masuk");
  row++;
  ws.getRow(row).height = 19;
  put(row, 1, "No", { bold: true, align: "center", fill: headerFill });
  put(row, 2, "Tanggal", { bold: true, fill: headerFill });
  merged(row, 3, 5, "Uraian", { bold: true, fill: headerFill });
  put(row, 6, "Total", { bold: true, align: "right", fill: headerFill });
  borderRow(row);
  if (d.masuk.length) {
    d.masuk.forEach((x, i) => {
      row++;
      ws.getRow(row).height = descHeight(x);
      put(row, 1, i + 1, { align: "center" });
      put(row, 2, fmtDate(x.txn_date), { wrap: true });
      merged(row, 3, 5, descText(x), { wrap: true });
      put(row, 6, Number(x.amount), { align: "right", numFmt: RP_FMT });
      borderRow(row);
    });
  } else {
    row++;
    merged(row, 1, 5, "Belum ada catatan uang masuk.",
      { color: "FF555555" });
    borderRow(row);
  }
  row++;
  merged(row, 1, 5, "Total uang masuk", { bold: true, fill: totalFill });
  put(row, 6, d.masuk.reduce((s, x) => s + Number(x.amount), 0),
    { bold: true, align: "right", fill: totalFill, numFmt: RP_FMT });
  borderRow(row);

  /* --- Rincian Pengeluaran --- */
  heading("Rincian Pengeluaran");
  row++;
  ws.getRow(row).height = 19;
  ["No", "Tanggal", "Uraian", "Jumlah", "Harga", "Total"].forEach((label, i) =>
    put(row, i + 1, label, { bold: true, fill: headerFill,
      align: i === 0 ? "center" : i >= 3 ? "right" : "left" }));
  borderRow(row);
  if (d.keluar.length) {
    d.keluar.forEach((x, i) => {
      const { q, p } = qtyPrice(x);
      row++;
      ws.getRow(row).height = descHeight(x);
      put(row, 1, i + 1, { align: "center" });
      put(row, 2, fmtDate(x.txn_date), { wrap: true });
      put(row, 3, descText(x), { wrap: true });
      if (q == null) put(row, 4, "—", { align: "right" });
      else put(row, 4, q, { align: "right", numFmt: "#,##0.##" });
      if (!p) put(row, 5, "—", { align: "right" });
      else put(row, 5, p, { align: "right", numFmt: RP_FMT });
      put(row, 6, Number(x.amount), { align: "right", numFmt: RP_FMT });
      borderRow(row);
    });
  } else {
    row++;
    merged(row, 1, 6, "Belum ada catatan pengeluaran.",
      { color: "FF555555" });
    borderRow(row);
  }
  row++;
  merged(row, 1, 5, "Total pengeluaran", { bold: true, fill: totalFill });
  put(row, 6, d.keluar.reduce((s, x) => s + Number(x.amount), 0),
    { bold: true, align: "right", fill: totalFill, numFmt: RP_FMT });
  borderRow(row);

  /* --- Ringkasan --- */
  heading("Ringkasan");
  [["Total uang masuk", t.masuk, false],
   ["Total uang keluar", t.keluar, false],
   ["Saldo akhir", t.saldo, true]].forEach(([label, value, bold]) => {
    row++;
    merged(row, 1, 5, label,
      { bold, fill: bold ? totalFill : undefined });
    put(row, 6, value, { bold, align: "right",
      fill: bold ? totalFill : undefined, numFmt: RP_FMT });
    borderRow(row);
  });

  row += 2;
  ws.getRow(row).height = 30;
  merged(row, 1, 6,
    "Catatan: lampiran foto barang dan struk pengeluaran tersedia " +
    "di file PDF/Word laporan ini.",
    { italic: true, wrap: true, size: 10, color: "FF555555" });

  /* --- Blok tanda tangan utuh --- */
  row += 2;
  merged(row, 4, 6, (d.city ? d.city + ", " : "") + fmtDate(today()),
    { align: "right", size: 12 });
  row++;
  merged(row, 4, 6, "Dibuat oleh,", { align: "center", size: 12 });
  row++;
  merged(row, 1, 3, "Ketua Panitia", { align: "center", size: 12 });
  merged(row, 4, 6, "Bendahara Panitia", { align: "center", size: 12 });
  row += 4;
  merged(row, 1, 3, d.chair || DOTS,
    { align: "center", size: 12, bold: true });
  merged(row, 4, 6, d.treasurer || DOTS,
    { align: "center", size: 12, bold: true });
  row += 2;
  merged(row, 1, 6, "Mengetahui,", { align: "center", size: 12 });
  for (const line of principalTitleLines(d.school)) {
    row++;
    merged(row, 1, 6, line, { align: "center", size: 12 });
  }
  row += 4;
  merged(row, 1, 6, d.principal || DOTS,
    { align: "center", size: 12, bold: true });

  ws.pageSetup.printArea = `A1:F${row}`;
  ws.pageSetup.printTitlesRow = "1:5";
  ws.sheetProperties = { ...(ws.sheetProperties || {}),
    pageSetUpPr: { fitToPage: true } };
  return wb;
}

async function downloadExcel() {
  const btn = document.getElementById("dl-excel");
  if (btn) { btn.disabled = true; btn.textContent = "Menyiapkan Excel…"; }
  toast("Menyiapkan file Excel…");
  try {
    let E;
    try {
      E = await loadExcelLib();
    } catch {
      toast("Pembuat Excel gagal dimuat (periksa koneksi internet). " +
        "Silakan gunakan Unduh PDF atau Word untuk laporan yang sama.");
      return;
    }
    const wb = await buildExcelWorkbook(E, await logoDataUrl());
    const buffer = await wb.xlsx.writeBuffer();
    downloadBlob(new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }), fileBase() + ".xlsx");
    toast("File Excel diunduh.");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Unduh Excel"; }
  }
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
  document.getElementById("dl-excel").onclick = () =>
    downloadExcel().catch(fail);
  document.getElementById("print").onclick = () => window.print();
}

/* ---------------- Rincian Honor panitia ----------------
   Daftar penerima honor per kegiatan: nama, jabatan kepanitiaan,
   nominal, catatan. Total honor terhitung otomatis. Honor hanya
   rincian — tidak mengubah transaksi, laporan, maupun saldo. */
const HONOR_POSITIONS = ["Ketua", "Sekretaris", "Bendahara", "Anggota"];
function honorTotals(list = state.honors) {
  return {
    total: list.reduce((sum, h) => sum + Number(h.amount || 0), 0),
    count: list.length,
  };
}

function renderHonor() {
  const body = document.getElementById("tab-body");
  if (!state.honorAvailable) {
    body.innerHTML = `<div class="card">
      <h2 style="margin-top:0">Rincian Honor</h2>
      <p class="muted">Fitur honor belum dipasang di database. Pemilik
      aplikasi perlu menjalankan <code>supabase/tambah-honor.sql</code>
      sekali di SQL Editor Supabase (panduan di README), lalu muat ulang
      halaman ini. Menu lain tetap bisa dipakai seperti biasa.</p>
    </div>`;
    return;
  }
  const h = honorTotals();
  body.innerHTML = `
    <div class="grid">
      <div class="stat"><div class="label">Total honor</div>
        <div class="value">${rp(h.total)}</div>
        <div class="sub">${h.count} penerima</div></div>
      <div class="stat"><div class="label">Rata-rata per penerima</div>
        <div class="value">${h.count ? rp(h.total / h.count) : rp(0)}</div>
        <div class="sub">Dari daftar di bawah</div></div>
    </div>
    <div class="card">
      <div class="row" style="justify-content:space-between">
        <h2 style="margin:0">Penerima honor</h2>
        ${canEdit() ? `<button class="btn narrow" id="honor-add">+ Penerima</button>` : ""}
      </div>
      <p class="muted small">Rincian honor panitia kegiatan ini. Daftar ini
      tidak mengubah transaksi, laporan, maupun saldo kegiatan.</p>
      ${state.honors.length ? `<table class="honor-list"><thead><tr>
        <th>No</th><th>Nama</th><th>Jabatan</th><th class="num">Nominal</th>
        ${canEdit() ? "<th></th>" : ""}</tr></thead><tbody>
        ${state.honors.map((x, i) => `<tr>
          <td>${i + 1}</td>
          <td><strong>${esc(x.name)}</strong>
            ${x.note ? `<div class="muted small">${esc(x.note)}</div>` : ""}</td>
          <td>${esc(x.position)}</td>
          <td class="num">${rp(x.amount)}</td>
          ${canEdit() ? `<td class="txn-actions">
            <button class="btn-ghost" data-honor-edit="${x.id}">Ubah</button>
            <button class="btn-ghost" data-honor-del="${x.id}">Hapus</button></td>` : ""}
        </tr>`).join("")}
        <tr class="total"><td colspan="3">Total honor</td>
          <td class="num">${rp(h.total)}</td>
          ${canEdit() ? "<td></td>" : ""}</tr>
        </tbody></table>`
      : `<p class="muted">Belum ada penerima honor. Tambahkan satu-satu,
         atau pakai isi cepat di bawah untuk banyak nama sekaligus.</p>`}
      ${canEdit() ? "" : `<p class="muted small">Anda masuk sebagai Ketua:
        daftar honor hanya bisa diubah bendahara.</p>`}
    </div>
    ${canEdit() ? `<div class="card">
      <h2 style="margin-top:0">Isi cepat</h2>
      <h3>Tambah banyak nama sekaligus</h3>
      <p class="muted">Tulis satu nama per baris, pilih jabatan dan nominal
      bawaannya, lalu tambahkan. Nominal per orang bisa diubah lagi sesudahnya.</p>
      <form id="honor-bulk">
        <label>Nama penerima (satu per baris)</label>
        <textarea name="names" rows="5" required
          placeholder="Nama pertama&#10;Nama kedua&#10;Nama ketiga"></textarea>
        <div class="row">
          <div><label>Jabatan</label>
            <input name="position" list="honor-positions" value="Anggota" required></div>
          <div><label>Nominal per orang (Rp)</label>
            <input name="amount" type="number" min="0" step="1" required
              placeholder="Contoh: 110000"></div>
        </div>
        <datalist id="honor-positions">
          ${HONOR_POSITIONS.map((p) => `<option value="${p}">`).join("")}
        </datalist>
        <div style="height:12px"></div>
        <button class="btn" id="honor-bulk-btn">Tambahkan semua</button>
      </form>
      <h3>Pola nominal per jabatan</h3>
      <p class="muted">Isi nominal untuk jabatan yang mau disamakan, lalu
      terapkan ke penerima yang jabatannya cocok. Kosongkan jabatan yang
      tidak mau diubah.</p>
      <form id="honor-pattern">
        <div class="row">
          ${HONOR_POSITIONS.map((p) => `<div><label>${p} (Rp)</label>
            <input name="pos_${p}" type="number" min="0" step="1"
              placeholder="Kosong = lewati"></div>`).join("")}
        </div>
        <div style="height:12px"></div>
        <button class="btn-soft" id="honor-pattern-btn">Terapkan pola ke daftar</button>
      </form>
    </div>` : ""}`;

  const addBtn = document.getElementById("honor-add");
  if (addBtn) addBtn.onclick = () => honorDialog(null);
  document.querySelectorAll("[data-honor-edit]").forEach((b) => b.onclick = () =>
    honorDialog(state.honors.find((x) => x.id === b.dataset.honorEdit)));
  document.querySelectorAll("[data-honor-del]").forEach((b) => b.onclick = async () => {
    const x = state.honors.find((y) => y.id === b.dataset.honorDel);
    if (!confirm(`Hapus penerima honor "${x.name}" ${rp(x.amount)}?`)) return;
    const { error } = await sb.from("kegiatan_honor").delete().eq("id", x.id);
    if (error) return fail(error);
    toast("Penerima honor dihapus.");
    await loadEvent(state.event.id); render();
  });
  const bulk = document.getElementById("honor-bulk");
  if (bulk) bulk.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const names = String(f.get("names") || "").split("\n")
      .map((n) => n.trim()).filter(Boolean);
    if (!names.length) return toast("Tulis dulu nama penerimanya.");
    const btn = document.getElementById("honor-bulk-btn");
    btn.disabled = true; btn.textContent = "Menambahkan…";
    const base = state.honors.reduce((m, x) => Math.max(m, x.sort_order || 0), 0);
    const rows = names.map((name, i) => ({
      event_id: state.event.id, name,
      position: String(f.get("position") || "Anggota").trim() || "Anggota",
      amount: Number(f.get("amount")) || 0,
      sort_order: base + i + 1, created_by: state.user.id,
    }));
    const { error } = await sb.from("kegiatan_honor").insert(rows);
    if (error) { fail(error); btn.disabled = false; btn.textContent = "Tambahkan semua"; return; }
    toast(`${names.length} penerima honor ditambahkan.`);
    await loadEvent(state.event.id); render();
  };
  const pattern = document.getElementById("honor-pattern");
  if (pattern) pattern.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const btn = document.getElementById("honor-pattern-btn");
    btn.disabled = true; btn.textContent = "Menerapkan…";
    let changed = 0;
    try {
      for (const pos of HONOR_POSITIONS) {
        const raw = f.get("pos_" + pos);
        if (raw === "" || raw == null) continue;
        const amount = Number(raw) || 0;
        const targets = state.honors.filter((x) =>
          x.position.trim().toLowerCase() === pos.toLowerCase()
          && Number(x.amount) !== amount);
        for (const x of targets) {
          const { error } = await sb.from("kegiatan_honor")
            .update({ amount, updated_at: new Date().toISOString() }).eq("id", x.id);
          if (error) throw error;
          changed++;
        }
      }
      toast(changed ? `Pola diterapkan ke ${changed} penerima.`
        : "Tidak ada penerima yang berubah.");
      await loadEvent(state.event.id); render();
    } catch (e) {
      fail(e);
      btn.disabled = false; btn.textContent = "Terapkan pola ke daftar";
    }
  };
}

function honorDialog(item) {
  const dlg = document.getElementById("dlg");
  dlg.innerHTML = `
    <h2 style="margin-top:0">${item ? "Ubah" : "Tambah"} penerima honor</h2>
    <form id="honor-form">
      <label>Nama penerima</label>
      <input name="name" required value="${esc(item?.name || "")}"
        placeholder="Nama lengkap">
      <div class="row">
        <div><label>Jabatan kepanitiaan</label>
          <input name="position" list="honor-positions-dialog" required
            value="${esc(item?.position || "Anggota")}"></div>
        <div><label>Nominal (Rp)</label>
          <input name="amount" type="number" min="0" step="1" required
            value="${item ? Number(item.amount) : ""}" placeholder="Contoh: 150000"></div>
      </div>
      <datalist id="honor-positions-dialog">
        ${HONOR_POSITIONS.map((p) => `<option value="${p}">`).join("")}
      </datalist>
      <label>Catatan (boleh kosong)</label>
      <input name="note" value="${esc(item?.note || "")}"
        placeholder="Contoh: termasuk transport">
      <div class="row" style="margin-top:14px">
        <button type="button" class="btn-soft" id="honor-cancel">Batal</button>
        <button class="btn" id="honor-save">Simpan</button>
      </div>
    </form>`;
  dlg.showModal();
  document.getElementById("honor-cancel").onclick = () => dlg.close();
  document.getElementById("honor-form").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const btn = document.getElementById("honor-save");
    btn.disabled = true; btn.textContent = "Menyimpan…";
    const payload = {
      event_id: state.event.id,
      name: String(f.get("name") || "").trim(),
      position: String(f.get("position") || "Anggota").trim() || "Anggota",
      amount: Number(f.get("amount")) || 0,
      note: String(f.get("note") || "").trim(),
      updated_at: new Date().toISOString(),
    };
    const query = item
      ? sb.from("kegiatan_honor").update(payload).eq("id", item.id)
      : sb.from("kegiatan_honor").insert({
          ...payload, created_by: state.user.id,
          sort_order: state.honors.reduce(
            (m, x) => Math.max(m, x.sort_order || 0), 0) + 1 });
    const { error } = await query;
    if (error) { fail(error); btn.disabled = false; btn.textContent = "Simpan"; return; }
    dlg.close();
    toast("Penerima honor tersimpan.");
    await loadEvent(state.event.id); render();
  };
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
      <h2 style="margin-top:0">Bot WhatsApp</h2>
      <p class="muted">Catat pengeluaran cukup lewat chat WhatsApp: kirim foto
      struk dengan caption <code>keluar 177rb Konsumsi rapat</code> (album
      2 foto struk + barang juga bisa), atau teks
      <code>masuk 5jt Dari bendahara sekolah</code>. Catatan dan fotonya
      langsung masuk ke kegiatan ini dan tampil di laporan.</p>
      ${!state.waAvailable ? `<p class="muted">Bot belum dipasang di database.
        Pemilik aplikasi perlu menjalankan
        <code>supabase/tambah-bot-wa.sql</code> dan memasang Edge Function
        <code>wa-bot</code> (panduan di README).</p>`
      : state.waLink ? `<p>Nomor terhubung: <strong>+${esc(state.waLink.phone)}</strong>
        ${state.waLink.event_name
          ? `· kegiatan aktif bot: <strong>${esc(state.waLink.event_name)}</strong>` : ""}
        </p>
        <p class="muted">Ganti kegiatan aktif lewat WA dengan perintah
        <code>kegiatan</code> lalu <code>pakai &lt;nomor&gt;</code>, atau buat
        kode hubung baru di kegiatan lain.</p>
        <div class="row">
          <button class="btn narrow" id="wa-code-btn">Buat kode hubung baru</button>
          <button class="btn-ghost" id="wa-unlink-btn">Putuskan hubungan</button>
        </div>
        <div id="wa-code-result"></div>`
      : `<p class="muted">Nomor WA-mu belum terhubung. Buat kode hubung
        (berlaku 15 menit, sekali pakai), lalu kirim kode itu ke nomor bot
        dari WhatsApp-mu.</p>
        <button class="btn narrow" id="wa-code-btn">Buat kode hubung</button>
        <div id="wa-code-result"></div>`}
    </div>` : ""}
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
  const waCodeBtn = document.getElementById("wa-code-btn");
  if (waCodeBtn) waCodeBtn.onclick = async () => {
    waCodeBtn.disabled = true;
    const { data: code, error } = await sb.rpc("wa_create_link_code",
      { p_event: state.event.id });
    waCodeBtn.disabled = false;
    if (error) return fail(error);
    const botNumber = String(cfg.WA_BOT_NUMBER || "").replace(/\D/g, "");
    const box = document.getElementById("wa-code-result");
    if (box) box.innerHTML = `<div class="okbox">Kode hubung:
      <code>${esc(code)}</code><br>
      ${botNumber
        ? `Kirim ke bot WhatsApp <strong>+${esc(botNumber)}</strong> pesan:
           <code>hubung ${esc(code)}</code><br>
           <a href="https://wa.me/${botNumber}?text=${encodeURIComponent("hubung " + code)}"
             target="_blank" rel="noopener">Buka WhatsApp &amp; kirim sekarang</a>`
        : `Kirim ke nomor bot WhatsApp sekolah pesan:
           <code>hubung ${esc(code)}</code>`}
      <br>Kode hanya tampil sekali ini, berlaku 15 menit dan sekali pakai.
      Setelah terhubung, muat ulang halaman ini untuk melihat statusnya.</div>`;
  };
  const waUnlinkBtn = document.getElementById("wa-unlink-btn");
  if (waUnlinkBtn) waUnlinkBtn.onclick = async () => {
    if (!confirm("Putuskan hubungan nomor WhatsApp dari akunmu? " +
      "Bot tidak akan bisa mencatat lagi sampai dihubungkan ulang.")) return;
    const { error } = await sb.rpc("wa_unlink");
    if (error) return fail(error);
    toast("Hubungan WhatsApp diputuskan.");
    await loadEvent(state.event.id); render();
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
  // Rincian honor; bila SQL honor belum dijalankan, menu Honor
  // menampilkan petunjuk pemasangannya, aplikasi tetap jalan.
  try {
    const honor = await sb.from("kegiatan_honor").select("*")
      .eq("event_id", eventId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (honor.error) throw honor.error;
    state.honorAvailable = true;
    state.honors = honor.data || [];
  } catch {
    state.honorAvailable = false;
    state.honors = [];
  }
  const mine = state.memberships.find((m) => m.event_id === eventId);
  state.role = mine ? mine.role : null;
  // Status bot WhatsApp; bila SQL bot belum dijalankan, kartu di
  // menu Tim menampilkan petunjuk pemasangannya, aplikasi tetap jalan.
  try {
    const wa = await sb.rpc("wa_my_link_status");
    if (wa.error) throw wa.error;
    state.waAvailable = true;
    state.waLink = (wa.data && wa.data[0]) || null;
  } catch {
    state.waAvailable = false;
    state.waLink = null;
  }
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
