// ============================================================
// Bot WhatsApp Bendahara Kegiatan — Meta WhatsApp Cloud API
// resmi, berjalan sebagai Supabase Edge Function (Deno).
//
// Alur: bendahara menghubungkan nomor WA-nya sekali lewat
// kode dari aplikasi web (menu Tim > Bot WhatsApp), lalu
// mencatat cukup dengan chat:
//   keluar 177000 Konsumsi rapat        (teks saja)
//   [foto struk] caption: keluar 177rb Konsumsi rapat
//   [album 2 foto] struk dulu, barang kedua, caption di struk
//   [foto barang] caption: barang       (menyusul)
//   masuk 5jt Dari bendahara sekolah
//   saldo | kegiatan | pakai <nomor/nama> | batal | bantuan
//
// Data ditulis ke tabel & bucket yang sama dengan aplikasi
// web (kegiatan_transactions, bucket kegiatan-lampiran path
// <event_id>/<txn_id>/struk|barang-....jpg), jadi laporan
// PDF/Word/Excel langsung memuat catatan dari WA.
//
// Secrets (Supabase Dashboard > Edge Functions > wa-bot >
// Secrets). SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY otomatis
// tersedia di Edge Function; jangan pernah menaruhnya di
// frontend/repo.
//   WA_VERIFY_TOKEN     kata sandi webhook buatan sendiri
//   WA_ACCESS_TOKEN     token akses WhatsApp Cloud API (Meta)
//   WA_PHONE_NUMBER_ID  Phone Number ID nomor bot (Meta)
//   WA_APP_SECRET       App Secret Meta (untuk verifikasi
//                       tanda tangan webhook; sangat dianjurkan)
// Deploy TANPA verifikasi JWT (webhook Meta tidak membawa
// JWT Supabase): dashboard matikan "Verify JWT", atau CLI
// `supabase functions deploy wa-bot --no-verify-jwt`.
// ============================================================

const env = (k: string): string =>
  // deno-lint-ignore no-explicit-any
  ((globalThis as any).Deno?.env?.get(k) ??
    // deno-lint-ignore no-explicit-any
    (globalThis as any).process?.env?.[k] ?? "") as string;

const GRAPH = "https://graph.facebook.com/v21.0";
const BUCKET = "kegiatan-lampiran";

/* ---------------- Fungsi murni (diuji lokal) ---------------- */

export function formatRp(n: number): string {
  const neg = n < 0;
  const s = Math.round(Math.abs(n)).toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (neg ? "-Rp" : "Rp") + s;
}

/** Nominal WA: 177000, 177.000, 177rb, 177,5rb, 5jt, 1,5juta, Rp50.000 */
export function parseAmount(raw: string, suffix = ""): number | null {
  let s = raw.trim().toLowerCase().replace(/^rp\.?\s*/, "");
  const suf = suffix.trim().toLowerCase();
  let mult = 1;
  if (["rb", "ribu", "k"].includes(suf)) mult = 1_000;
  else if (["jt", "juta"].includes(suf)) mult = 1_000_000;
  if (mult > 1) {
    s = s.replace(/\./g, "").replace(",", "."); // 1,5jt / 177,5rb
    if (/^\d+\.\d+$/.test(raw.replace(",", ".")) && !raw.includes(",")) {
      s = raw.replace(/^rp\.?\s*/i, ""); // 1.5jt gaya titik desimal
    }
  } else {
    s = s.replace(/\./g, "").replace(",", "."); // 177.000 = ribuan
  }
  const n = Number(s);
  if (!isFinite(n) || n <= 0) return null;
  return Math.round(n * mult);
}

export type Command =
  | { kind: "keluar" | "masuk"; amount: number; description: string }
  | { kind: "saldo" | "kegiatan" | "batal" | "bantuan" }
  | { kind: "pakai"; target: string }
  | { kind: "hubung"; code: string }
  | { kind: "barang" | "struk" }
  | { kind: "tidak-dikenal" };

export function parseCommand(text: string): Command {
  const t = (text || "").trim();
  const low = t.toLowerCase();
  if (!t) return { kind: "tidak-dikenal" };
  if (["bantuan", "help", "menu", "halo", "hai", "hi", "assalamualaikum"]
    .includes(low)) return { kind: "bantuan" };
  if (low === "saldo") return { kind: "saldo" };
  if (low === "kegiatan" || low === "daftar kegiatan") return { kind: "kegiatan" };
  if (low === "batal" || low === "batalkan") return { kind: "batal" };
  if (low === "barang" || low === "foto barang") return { kind: "barang" };
  if (low === "struk" || low === "resi" || low === "foto struk") return { kind: "struk" };
  let m = t.match(/^hubung\s+(\S+)$/i);
  if (m) return { kind: "hubung", code: m[1].trim().toUpperCase() };
  m = t.match(/^pakai\s+(.+)$/i);
  if (m) return { kind: "pakai", target: m[1].trim() };
  m = t.match(/^(keluar|masuk)\s+(?:rp\.?\s*)?([\d][\d.,]*)\s*(rb|ribu|jt|juta|k)?\s+(.+)$/i);
  if (m) {
    const amount = parseAmount(m[2], m[3] || "");
    const description = m[4].trim();
    if (amount && description) {
      return { kind: m[1].toLowerCase() as "keluar" | "masuk", amount, description };
    }
  }
  return { kind: "tidak-dikenal" };
}

/** Keputusan untuk foto masuk, murni agar bisa diuji stub. */
export function decidePhotoAction(
  caption: string,
  hasPending: boolean,
): "catat-keluar-struk" | "catat-masuk-tanpa-foto" | "tempel-barang"
  | "tempel-struk" | "album-barang" | "tanya-format" {
  const cmd = parseCommand(caption);
  if (cmd.kind === "keluar") return "catat-keluar-struk";
  if (cmd.kind === "masuk") return "catat-masuk-tanpa-foto";
  if (cmd.kind === "barang") return "tempel-barang";
  if (cmd.kind === "struk") return "tempel-struk";
  if (!caption.trim() && hasPending) return "album-barang";
  return "tanya-format";
}

export const HELP_TEXT =
  "Halo! Saya bot Bendahara Kegiatan 🌸\n\n" +
  "Catat pengeluaran:\n" +
  "• keluar 177000 Konsumsi rapat\n" +
  "• atau kirim foto struk dengan caption: keluar 177rb Konsumsi rapat\n" +
  "• album 2 foto juga bisa: struk dulu, barang kedua, caption di foto struk\n" +
  "• foto barang menyusul: kirim foto dengan caption: barang\n\n" +
  "Catat pemasukan:\n" +
  "• masuk 5jt Dari bendahara sekolah\n\n" +
  "Lainnya:\n" +
  "• saldo — lihat saldo kegiatan aktif\n" +
  "• kegiatan — daftar kegiatanmu\n" +
  "• pakai 2 — ganti kegiatan aktif (nomor/nama)\n" +
  "• batal — batalkan transaksi terakhir dari bot\n" +
  "• bantuan — pesan ini";

export const UNLINKED_TEXT =
  "Nomor ini belum terhubung ke Bendahara Kegiatan, jadi belum bisa mencatat.\n\n" +
  "Caranya: buka aplikasi Bendahara Kegiatan > menu Tim > Bot WhatsApp > " +
  "Buat kode hubung, lalu kirim ke sini: hubung <kode>\n" +
  "Contoh: hubung WA-AB12CD34EF";

/* ---------------- Util ---------------- */

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function validSignature(req: Request, raw: string): Promise<boolean> {
  const secret = env("WA_APP_SECRET");
  if (!secret) return true; // belum diisi: lewati (README menganjurkan mengisi)
  const header = req.headers.get("x-hub-signature-256") || "";
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
  const expected = "sha256=" +
    [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (header.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < header.length; i++) {
    diff |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

const todayJakarta = (): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------------- Akses Supabase (REST + service role) ---------------- */

function sbHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra };
}

// deno-lint-ignore no-explicit-any
async function db(path: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(`${env("SUPABASE_URL")}/rest/v1/${path}`, {
    ...init,
    headers: sbHeaders({
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers as Record<string, string> || {}),
    }),
  });
  const text = await res.text();
  // deno-lint-ignore no-explicit-any
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    throw new Error(`DB ${res.status} ${path}: ${JSON.stringify(data).slice(0, 300)}`);
  }
  return data;
}

const q = encodeURIComponent;
// deno-lint-ignore no-explicit-any
const one = (rows: any): any => (Array.isArray(rows) && rows.length ? rows[0] : null);

async function getLink(phone: string) {
  return one(await db(`wa_links?phone=eq.${q(phone)}&select=*`));
}

async function memberships(userId: string) {
  return await db(
    `kegiatan_members?user_id=eq.${q(userId)}` +
    `&select=event_id,role,display_name,kegiatan_events(name,status)` +
    `&order=created_at.asc`) || [];
}

async function eventTotals(eventId: string) {
  const rows = await db(
    `kegiatan_transactions?event_id=eq.${q(eventId)}&select=type,amount`) || [];
  let masuk = 0, keluar = 0;
  for (const r of rows) {
    if (r.type === "masuk") masuk += Number(r.amount);
    else keluar += Number(r.amount);
  }
  return { masuk, keluar, saldo: masuk - keluar };
}

async function insertTxn(
  link: { user_id: string; active_event_id: string },
  type: "masuk" | "keluar", amount: number, description: string,
  phone: string, waMessageId: string,
) {
  const txn = one(await db("kegiatan_transactions", {
    method: "POST",
    body: JSON.stringify({
      event_id: link.active_event_id, type, txn_date: todayJakarta(),
      description, category: "", amount,
      note: "Dicatat lewat WhatsApp", created_by: link.user_id,
      updated_at: new Date().toISOString(),
    }),
  }));
  await db("wa_bot_transactions", {
    method: "POST",
    body: JSON.stringify({
      phone, user_id: link.user_id, event_id: link.active_event_id,
      txn_id: txn.id, wa_message_id: waMessageId,
    }),
  });
  return txn;
}

async function lastBotTxn(phone: string) {
  const log = one(await db(
    `wa_bot_transactions?phone=eq.${q(phone)}&undone_at=is.null` +
    `&select=*&order=created_at.desc&limit=1`));
  if (!log) return null;
  const txn = one(await db(
    `kegiatan_transactions?id=eq.${q(log.txn_id)}&select=*`));
  return txn ? { log, txn } : null;
}

/* ---------------- WhatsApp Cloud API ---------------- */

async function sendText(to: string, body: string): Promise<void> {
  const res = await fetch(`${GRAPH}/${env("WA_PHONE_NUMBER_ID")}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env("WA_ACCESS_TOKEN")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp", recipient_type: "individual",
      to, type: "text", text: { body },
    }),
  });
  if (!res.ok) {
    console.error("Kirim WA gagal", res.status, (await res.text()).slice(0, 300));
  }
}

async function downloadMedia(mediaId: string): Promise<{ bytes: Uint8Array; mime: string }> {
  const metaRes = await fetch(`${GRAPH}/${mediaId}`, {
    headers: { Authorization: `Bearer ${env("WA_ACCESS_TOKEN")}` },
  });
  if (!metaRes.ok) throw new Error(`Media Meta ${metaRes.status}`);
  const meta = await metaRes.json();
  const fileRes = await fetch(meta.url, {
    headers: { Authorization: `Bearer ${env("WA_ACCESS_TOKEN")}` },
  });
  if (!fileRes.ok) throw new Error(`Unduh media ${fileRes.status}`);
  return {
    bytes: new Uint8Array(await fileRes.arrayBuffer()),
    mime: meta.mime_type || fileRes.headers.get("content-type") || "image/jpeg",
  };
}

async function uploadPhoto(
  eventId: string, txnId: string, kind: "struk" | "barang",
  bytes: Uint8Array, mime: string,
): Promise<string> {
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  const path = `${eventId}/${txnId}/${kind}-${Date.now()}.${ext}`;
  const res = await fetch(
    `${env("SUPABASE_URL")}/storage/v1/object/${BUCKET}/${path}`, {
      method: "POST",
      headers: sbHeaders({ "Content-Type": mime, "x-upsert": "true" }),
      body: bytes as BodyInit,
    });
  if (!res.ok) {
    throw new Error(`Upload foto ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  return path;
}

async function deletePhotos(paths: string[]): Promise<void> {
  if (!paths.length) return;
  await fetch(`${env("SUPABASE_URL")}/storage/v1/object/${BUCKET}`, {
    method: "DELETE",
    headers: sbHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: paths }),
  }).catch(() => {});
}

/* ---------------- Penanganan pesan ---------------- */

interface WaMessage {
  id: string;
  from: string;
  type: string;
  text?: { body?: string };
  image?: { id?: string; caption?: string; mime_type?: string };
}

async function activeEventName(link: { active_event_id: string | null }): Promise<string> {
  if (!link.active_event_id) return "";
  const ev = one(await db(
    `kegiatan_events?id=eq.${q(link.active_event_id)}&select=name`));
  return ev?.name || "";
}

/** Pastikan nomor terhubung & bendahara di kegiatan aktif. */
async function requireBendahara(phone: string) {
  const link = await getLink(phone);
  if (!link) return { error: UNLINKED_TEXT };
  if (!link.active_event_id) {
    return { error: "Belum ada kegiatan aktif. Ketik: kegiatan, lalu pakai <nomor>." };
  }
  const mine = await memberships(link.user_id);
  const m = mine.find((x: { event_id: string }) => x.event_id === link.active_event_id);
  if (!m) {
    return { error: "Kegiatan aktifmu sudah tidak bisa diakses. Ketik: kegiatan, lalu pakai <nomor>." };
  }
  if (m.role !== "bendahara") {
    return { error: `Di kegiatan "${m.kegiatan_events?.name}" kamu berperan ketua (lihat saja), jadi tidak bisa mencatat lewat bot.` };
  }
  return { link, eventName: m.kegiatan_events?.name || "" };
}

async function confirmText(
  link: { active_event_id: string }, eventName: string,
  type: "masuk" | "keluar", amount: number, description: string,
  extra = "",
): Promise<string> {
  const t = await eventTotals(link.active_event_id);
  return `Tercatat ${type === "keluar" ? "pengeluaran" : "pemasukan"} ` +
    `${formatRp(amount)} — ${description}\n` +
    `Kegiatan: ${eventName}\nSaldo sekarang: ${formatRp(t.saldo)}` +
    (extra ? `\n${extra}` : "");
}

async function handleHubung(phone: string, code: string): Promise<string> {
  const row = one(await db(
    `wa_link_codes?code_hash=eq.${await sha256Hex(code)}` +
    `&used_at=is.null&expires_at=gt.${q(new Date().toISOString())}&select=*`));
  if (!row) {
    return "Kode hubung tidak valid atau sudah kedaluwarsa (berlaku 15 menit).\n" +
      "Buat kode baru di aplikasi: menu Tim > Bot WhatsApp > Buat kode hubung.";
  }
  const mine = await memberships(row.user_id);
  const m = mine.find((x: { event_id: string }) => x.event_id === row.event_id);
  if (!m || m.role !== "bendahara") {
    return "Kode ini untuk kegiatan yang bukan kamu bendaharanya, jadi tidak bisa dihubungkan.";
  }
  await db("wa_links", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({
      phone, user_id: row.user_id, active_event_id: row.event_id,
      updated_at: new Date().toISOString(),
    }),
  });
  await db(`wa_link_codes?id=eq.${q(row.id)}`, {
    method: "PATCH",
    body: JSON.stringify({ used_at: new Date().toISOString(), used_phone: phone }),
  });
  return `Terhubung! Nomor ini sekarang mencatat untuk kegiatan "${m.kegiatan_events?.name}".\n\n` +
    HELP_TEXT;
}

async function handleText(phone: string, msg: WaMessage): Promise<void> {
  const cmd = parseCommand(msg.text?.body || "");
  if (cmd.kind === "hubung") {
    return sendText(phone, await handleHubung(phone, cmd.code));
  }
  const link = await getLink(phone);
  if (!link) {
    return sendText(phone, cmd.kind === "bantuan" ? HELP_TEXT + "\n\n" + UNLINKED_TEXT
      : UNLINKED_TEXT);
  }
  if (cmd.kind === "bantuan") return sendText(phone, HELP_TEXT);

  if (cmd.kind === "kegiatan") {
    const mine = await memberships(link.user_id);
    if (!mine.length) return sendText(phone, "Kamu belum tergabung di kegiatan apa pun.");
    const lines = mine.map((m: { event_id: string; role: string;
      kegiatan_events?: { name?: string } }, i: number) =>
      `${i + 1}. ${m.kegiatan_events?.name || "(tanpa nama)"}` +
      `${m.event_id === link.active_event_id ? " ← aktif" : ""}` +
      `${m.role !== "bendahara" ? " (ketua, lihat saja)" : ""}`);
    return sendText(phone,
      "Kegiatanmu:\n" + lines.join("\n") +
      "\n\nGanti kegiatan aktif: pakai <nomor>, contoh: pakai 2");
  }

  if (cmd.kind === "pakai") {
    const mine = await memberships(link.user_id);
    const target = cmd.target.toLowerCase();
    let chosen = null;
    if (/^\d+$/.test(target)) chosen = mine[Number(target) - 1] || null;
    if (!chosen) {
      const hits = mine.filter((m: { kegiatan_events?: { name?: string } }) =>
        (m.kegiatan_events?.name || "").toLowerCase().includes(target));
      if (hits.length === 1) chosen = hits[0];
      else if (hits.length > 1) {
        return sendText(phone,
          "Ada beberapa kegiatan yang cocok. Ketik kegiatan, lalu pakai <nomor>.");
      }
    }
    if (!chosen) {
      return sendText(phone, "Kegiatan tidak ditemukan. Ketik: kegiatan");
    }
    if (chosen.role !== "bendahara") {
      return sendText(phone,
        `Di "${chosen.kegiatan_events?.name}" kamu ketua (lihat saja), tidak bisa jadi kegiatan pencatatan.`);
    }
    await db(`wa_links?phone=eq.${q(phone)}`, {
      method: "PATCH",
      body: JSON.stringify({
        active_event_id: chosen.event_id,
        updated_at: new Date().toISOString(),
      }),
    });
    const t = await eventTotals(chosen.event_id);
    return sendText(phone,
      `Siap, kegiatan aktif sekarang "${chosen.kegiatan_events?.name}".\n` +
      `Saldo: ${formatRp(t.saldo)}`);
  }

  const req = await requireBendahara(phone);
  if ("error" in req) return sendText(phone, req.error as string);
  const { eventName } = req as { eventName: string };

  if (cmd.kind === "saldo") {
    const t = await eventTotals(link.active_event_id);
    return sendText(phone,
      `Saldo "${eventName}": ${formatRp(t.saldo)}\n` +
      `Masuk ${formatRp(t.masuk)} • Keluar ${formatRp(t.keluar)}`);
  }
  if (cmd.kind === "keluar" || cmd.kind === "masuk") {
    await insertTxn(link, cmd.kind, cmd.amount, cmd.description, phone, msg.id);
    return sendText(phone, await confirmText(
      link, eventName, cmd.kind, cmd.amount, cmd.description,
      cmd.kind === "keluar"
        ? "Foto struk/barang bisa menyusul: kirim foto caption struk atau barang."
        : ""));
  }
  if (cmd.kind === "batal") {
    const last = await lastBotTxn(phone);
    if (!last) return sendText(phone, "Tidak ada transaksi bot yang bisa dibatalkan.");
    await deletePhotos(
      [last.txn.receipt_path, last.txn.item_photo_path].filter(Boolean));
    await db(`kegiatan_transactions?id=eq.${q(last.txn.id)}`, { method: "DELETE" });
    await db(`wa_bot_transactions?id=eq.${q(last.log.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ undone_at: new Date().toISOString() }),
    });
    await db(`wa_pending_photos?phone=eq.${q(phone)}`, { method: "DELETE" });
    const t = await eventTotals(last.txn.event_id);
    return sendText(phone,
      `Dibatalkan: ${last.txn.type} ${formatRp(Number(last.txn.amount))} — ` +
      `${last.txn.description}\nSaldo "${eventName}": ${formatRp(t.saldo)}`);
  }
  if (cmd.kind === "barang" || cmd.kind === "struk") {
    return sendText(phone,
      `Kirim fotonya sekalian ya, dengan caption: ${cmd.kind}`);
  }
  return sendText(phone,
    "Maaf, saya belum paham. Contoh: keluar 177rb Konsumsi rapat\n\n" + HELP_TEXT);
}

async function attachPhoto(
  phone: string, msg: WaMessage, txnId: string, eventId: string,
  kind: "struk" | "barang",
): Promise<string> {
  const { bytes, mime } = await downloadMedia(msg.image!.id!);
  const path = await uploadPhoto(eventId, txnId, kind, bytes, mime);
  const col = kind === "struk" ? "receipt_path" : "item_photo_path";
  const old = one(await db(`kegiatan_transactions?id=eq.${q(txnId)}&select=${col}`));
  await db(`kegiatan_transactions?id=eq.${q(txnId)}`, {
    method: "PATCH",
    body: JSON.stringify({ [col]: path, updated_at: new Date().toISOString() }),
  });
  if (old?.[col] && old[col] !== path) await deletePhotos([old[col]]);
  return path;
}

async function getPending(phone: string) {
  return one(await db(
    `wa_pending_photos?phone=eq.${q(phone)}` +
    `&expires_at=gt.${q(new Date().toISOString())}&select=*`));
}

async function handleImage(phone: string, msg: WaMessage): Promise<void> {
  const caption = (msg.image?.caption || "").trim();
  const cmd = parseCommand(caption);
  if (cmd.kind === "hubung") {
    return sendText(phone, await handleHubung(phone, cmd.code));
  }
  const req = await requireBendahara(phone);
  if ("error" in req) return sendText(phone, req.error as string);
  const { link, eventName } = req as {
    link: { user_id: string; active_event_id: string }; eventName: string;
  };
  let pending = await getPending(phone);
  let action = decidePhotoAction(caption, !!pending);

  // Album: foto barang tanpa caption bisa tiba sebelum foto struk
  // selesai diproses. Tunggu sebentar penanda albumnya muncul.
  if (action === "tanya-format" && !caption) {
    for (let i = 0; i < 5 && !pending; i++) {
      await sleep(1000);
      pending = await getPending(phone);
    }
    action = decidePhotoAction(caption, !!pending);
  }

  if (action === "catat-keluar-struk" && cmd.kind === "keluar") {
    const txn = await insertTxn(
      link, "keluar", cmd.amount, cmd.description, phone, msg.id);
    await attachPhoto(phone, msg, txn.id, link.active_event_id, "struk");
    await db("wa_pending_photos", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({
        phone, user_id: link.user_id, event_id: link.active_event_id,
        txn_id: txn.id,
        expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
      }),
    });
    // Album 2 foto: beri kesempatan foto barang menempel dulu
    // agar konfirmasinya cukup satu pesan.
    let withItem = false;
    for (let i = 0; i < 6; i++) {
      await sleep(1000);
      const row = one(await db(
        `kegiatan_transactions?id=eq.${q(txn.id)}&select=item_photo_path`));
      if (row?.item_photo_path) { withItem = true; break; }
    }
    return sendText(phone, await confirmText(
      link, eventName, "keluar", cmd.amount, cmd.description,
      withItem
        ? "Foto struk + barang terlampir. 📎"
        : "Foto struk terlampir. Foto barang bisa menyusul dengan caption: barang"));
  }

  if (action === "catat-masuk-tanpa-foto" && cmd.kind === "masuk") {
    await insertTxn(link, "masuk", cmd.amount, cmd.description, phone, msg.id);
    return sendText(phone, await confirmText(
      link, eventName, "masuk", cmd.amount, cmd.description,
      "Foto tidak dilampirkan untuk uang masuk ya."));
  }

  if (action === "album-barang" && pending) {
    await attachPhoto(phone, msg, pending.txn_id, pending.event_id, "barang");
    await db(`wa_pending_photos?phone=eq.${q(phone)}`, { method: "DELETE" });
    return; // konfirmasi tunggal dikirim penangan foto struk
  }

  if (action === "tempel-barang" || action === "tempel-struk") {
    const kind = action === "tempel-barang" ? "barang" : "struk";
    const targetId = pending?.txn_id || (await lastBotTxn(phone))?.txn?.id;
    const last = await lastBotTxn(phone);
    if (!targetId || !last || last.txn.type !== "keluar") {
      return sendText(phone,
        "Belum ada pengeluaran dari bot yang bisa ditempeli foto. " +
        "Catat dulu, contoh kirim foto struk dengan caption: keluar 177rb Konsumsi rapat");
    }
    await attachPhoto(phone, msg, targetId, last.txn.event_id, kind);
    if (kind === "barang") {
      await db(`wa_pending_photos?phone=eq.${q(phone)}`, { method: "DELETE" });
    }
    const t = await eventTotals(last.txn.event_id);
    return sendText(phone,
      `Foto ${kind} terlampir ke: ${last.txn.description} ` +
      `${formatRp(Number(last.txn.amount))}\nSaldo "${eventName}": ${formatRp(t.saldo)}`);
  }

  return sendText(phone,
    "Foto diterima, tapi captionnya belum jelas. Kirim foto struk dengan " +
    "caption seperti: keluar 177rb Konsumsi rapat\n" +
    "Foto barang menyusul cukup caption: barang");
}

async function handleMessage(msg: WaMessage): Promise<void> {
  const phone = (msg.from || "").replace(/\D/g, "");
  if (!phone || !msg.id) return;
  // Anti-duplikat webhook Meta.
  try {
    await db("wa_processed_messages", {
      method: "POST",
      body: JSON.stringify({ message_id: msg.id, phone }),
    });
  } catch (e) {
    if (String(e).includes("409") || String(e).includes("duplicate")) return;
    throw e;
  }
  try {
    if (msg.type === "text") await handleText(phone, msg);
    else if (msg.type === "image" && msg.image?.id) await handleImage(phone, msg);
    else if (msg.type !== "reaction") {
      await sendText(phone,
        "Saya hanya bisa membaca teks dan foto ya.\n\n" + HELP_TEXT);
    }
  } catch (e) {
    console.error("Gagal memproses pesan", msg.id, e);
    await sendText(phone,
      "Maaf, ada kendala mencatat pesanmu. Coba lagi sebentar lagi ya, " +
      "atau catat lewat aplikasi Bendahara Kegiatan.").catch(() => {});
  }
}

/* ---------------- Webhook ---------------- */

export async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (req.method === "GET") {
    // Verifikasi webhook oleh Meta.
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge") || "";
    if (mode === "subscribe" && token && token === env("WA_VERIFY_TOKEN")) {
      return new Response(challenge, { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  const raw = await req.text();
  if (!(await validSignature(req, raw))) {
    return new Response("Bad signature", { status: 401 });
  }
  // deno-lint-ignore no-explicit-any
  let payload: any;
  try { payload = JSON.parse(raw); } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const messages: WaMessage[] = [];
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      // Hanya pesan masuk; status terkirim/dibaca diabaikan.
      for (const m of change.value?.messages || []) messages.push(m);
    }
  }
  // Proses berurutan agar album struk->barang tidak balapan,
  // tapi jangan menahan jawaban ke Meta terlalu lama.
  const work = (async () => {
    for (const m of messages) await handleMessage(m);
  })();
  // deno-lint-ignore no-explicit-any
  const edge = (globalThis as any).EdgeRuntime;
  if (edge?.waitUntil) edge.waitUntil(work);
  else await work;
  return new Response("OK", { status: 200 });
}

// deno-lint-ignore no-explicit-any
const D = (globalThis as any).Deno;
if (D?.serve && D?.env?.get("WA_VERIFY_TOKEN") !== undefined) {
  D.serve(handler);
}
