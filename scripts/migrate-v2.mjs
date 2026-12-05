#!/usr/bin/env node
/**
 * Legacy -> v2 data migration (idempotent-ish, additive).
 * - Preserves legacy tables/rows.
 * - Copies core entities into v2_* tables per icone_v2_schema.json.
 * - Does NOT copy raw OTP secrets/tickets.
 *
 * Usage:
 *   node scripts/migrate-v2.mjs --dry-run
 *   node scripts/migrate-v2.mjs
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { Client, Databases, ID, Query } from "node-appwrite";

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]]) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    process.env[m[1]] = v;
  }
}
loadEnvFile(path.resolve(".env"));
loadEnvFile(path.resolve(".env.local"));

const endpoint = process.env.APPWRITE_ENDPOINT;
const projectId = process.env.APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;
const databaseId = process.env.APPWRITE_DATABASE_ID || "database";
const dryRun = process.argv.includes("--dry-run");
if (!endpoint || !projectId || !apiKey) {
  console.error("Missing APPWRITE_ENDPOINT/APPWRITE_PROJECT_ID/APPWRITE_API_KEY");
  process.exit(1);
}

const db = new Databases(new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey));
const report = { dryRun, copied: {}, skipped: {}, notes: [] };

async function all(table, queries = []) {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const res = await db.listDocuments({ databaseId, collectionId: table, queries: [...queries, Query.limit(100), Query.offset(offset)] });
    out.push(...res.documents);
    if (res.documents.length < 100) break;
  }
  return out;
}
async function has(table, id) {
  try { await db.getDocument({ databaseId, collectionId: table, documentId: id }); return true; }
  catch (e) { if (e?.code === 404) return false; throw e; }
}
async function put(table, id, data) {
  if (dryRun) return { $id: id, dryRun: true };
  try { return await db.createDocument({ databaseId, collectionId: table, documentId: id, data }); }
  catch (e) {
    if (e?.code === 409) { await db.updateDocument({ databaseId, collectionId: table, documentId: id, data }); return { $id: id, updated: true }; }
    throw e;
  }
}
function str(v, d="") { return typeof v === "string" ? v : d; }
function num(v, d=0) { return typeof v === "number" && Number.isFinite(v) ? v : d; }
function bool(v, d=false) { return typeof v === "boolean" ? v : d; }
function json(v, d) { if (typeof v !== "string" || !v) return d; try { return JSON.parse(v); } catch { return d; } }
function slug(v) { return String(v||"barber").toLowerCase().trim().replace(/[^a-z0-9\s-]/g,"").replace(/\s+/g,"-").replace(/-+/g,"-").slice(0,64) || "barber"; }
const slugUsed = new Set();
function uniqueSlug(base, id) {
  let s = slug(base || id || "barber");
  if (!slugUsed.has(s)) { slugUsed.add(s); return s; }
  for (let i=2;i<500;i++){ const c=`${s}-${i}`; if(!slugUsed.has(c)){ slugUsed.add(c); return c; } }
  const f=`${s}-${String(id).slice(-4)}`; slugUsed.add(f); return f;
}

async function copyUsers() {
  const rows = await all("users");
  let n=0; for (const r of rows) {
    const prefs = {};
    for (const k of ["booking","reminder","business"]) if (typeof r[k] === "boolean") prefs[k]=r[k];
    prefs.state = str(r.state, "active") === "suspended" ? "suspended" : "active";
    await put("v2_users", r.$id, {
      role: ["client","barber","admin"].includes(str(r.role)) ? str(r.role) : "client",
      username: str(r.username).slice(0,48) || null,
      locale: ["uz","ru","en"].includes(str(r.locale)) ? str(r.locale) : "uz",
      preferences: JSON.stringify(prefs),
      name: str(r.name, "Member").slice(0,80),
      phone: str(r.phone).slice(0,24),
      telegram_username: str(r.telegram_username ?? r.username).slice(0,64),
      avatar_url: str(r.avatar_url).slice(0,512),
    }); n++;
  }
  report.copied.v2_users = n;
}

async function copyBarbers() {
  const rows = await all("barbers");
  const map = new Map(); // legacy barber id -> owner auth id (v2 barber id)
  let n=0;
  for (const r of rows) {
    const owner = str(r.user) || r.$id;
    map.set(r.$id, owner);
    const lat = num(r.lat), lng = num(r.lng);
    const state = str(r.state, "active");
    const status = state === "suspended" ? "suspended" : (r.active === false ? "pending" : "active");
    await put("v2_barbers", owner, {
      name: str(r.name, "Barber").slice(0,80),
      slug: uniqueSlug(str(r.slug) || str(r.name), owner),
      title: str(r.title).slice(0,80),
      bio: str(r.bio),
      photo_id: str(r.photo) || null,
      phone: str(r.phone).slice(0,24),
      telegram: str(r.telegram).slice(0,64),
      social_url: str(r.social).slice(0,255),
      address: str(r.address).slice(0,160),
      city: str(r.city, "Tashkent").slice(0,64),
      district: str(r.district).slice(0,64),
      location: (lat !== 0 || lng !== 0) ? [lng, lat] : null,
      skills: str(r.skills).split(",").map(s=>s.trim()).filter(Boolean).slice(0,20),
      policy: str(r.policy),
      entrance: str(r.entrance).slice(0,160),
      timezone: "Asia/Tashkent",
      status,
      featured: bool(r.featured),
      auto_confirm: !bool(r.confirm),
      slot_step_min: Math.min(60, Math.max(5, Math.round(num(r.step,15)||15))),
      buffer_min: Math.min(120, Math.max(0, Math.round(num(r.buffer,0)))),
      booking_cutoff_min: Math.min(1440, Math.max(0, Math.round(num(r.cutoff,120)))),
      show_phone: r.showPhone !== false,
      show_telegram: r.showTelegram !== false,
      verified: bool(r.verified),
    }); n++;
  }
  report.copied.v2_barbers = n;
  return map;
}

async function copyServices(map) {
  const rows = await all("services"); let n=0;
  for (const r of rows) {
    const barberId = map.get(str(r.barber)) || str(r.barber);
    if (!barberId) { report.skipped.services = (report.skipped.services||0)+1; continue; }
    await put("v2_services", r.$id, {
      barber_id: barberId,
      name: str(r.name, "Service").slice(0,64),
      description: str(r.note),
      category: str(r.category, "Hair").slice(0,32),
      price: Math.max(0, Math.round(num(r.price))),
      duration_min: Math.max(1, Math.round(num(r.time, 30))),
      buffer_min: Math.max(0, Math.round(num(r.buffer, 0))),
      image_id: str(r.image) || null,
      active: r.active !== false,
      featured: bool(r.featured),
      sort_order: Math.round(num(r.sort, 0)),
    }); n++;
  }
  report.copied.v2_services = n;
}

async function copySchedule(map) {
  const hours = await all("hours");
  const breaks = await all("breaks").catch(() => []);
  let n=0;
  const byKey = new Map();
  for (const h of hours) {
    const barberId = map.get(str(h.owner ?? h.barber)) || str(h.owner ?? h.barber);
    if (!barberId) continue;
    const day = Math.round(num(h.day));
    const key = barberId + ":" + day;
    const row = byKey.get(key) || { barber_id: barberId, weekday: day+1, is_open: true, start_minute: num(h.start,600), end_minute: num(h.end,1260), breaks: [] };
    row.start_minute = Math.min(row.start_minute, num(h.start, row.start_minute));
    row.end_minute = Math.max(row.end_minute, num(h.end, row.end_minute));
    byKey.set(key, row);
  }
  for (const b of breaks) {
    const barberId = map.get(str(b.owner ?? b.barber)) || str(b.owner ?? b.barber);
    const day = Math.round(num(b.day));
    const row = byKey.get(barberId + ":" + day);
    if (row) row.breaks.push({ start: Math.round(num(b.start)), end: Math.round(num(b.end)) });
  }
  for (const row of byKey.values()) {
    await put("v2_working_hours", ID.unique(), { ...row, breaks: JSON.stringify(row.breaks) }); n++;
  }
  const days = await all("days").catch(() => []);
  let dn=0;
  for (const d of days) {
    const barberId = map.get(str(d.owner ?? d.barber)) || str(d.owner ?? d.barber);
    if (!barberId || !str(d.date)) continue;
    const id = (barberId + "_" + str(d.date)).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0,36);
    await put("v2_day_overrides", id, {
      barber_id: barberId,
      date: str(d.date).slice(0,10),
      is_open: bool(d.open),
      start_minute: Math.max(0, Math.min(1439, Math.round(num(d.start)))),
      end_minute: Math.max(0, Math.min(1440, Math.round(num(d.end)))),
      breaks: "[]",
      note: str(d.note).slice(0,128),
    }); dn++;
  }
  report.copied.v2_working_hours = n;
  report.copied.v2_day_overrides = dn;
}

function mapStatus(v){ const s=str(v); if(s==='done'||s==='completed') return 'completed'; if(s==='noshow'||s==='no_show') return 'no_show'; if(s==='confirmed'||s==='booked'||s==='accepted') return 'confirmed'; if(s==='cancelled'||s==='cancel'||s==='rejected') return 'cancelled'; return 'pending'; }
function mapSource(v){ const s=str(v); if(s==='admin') return 'admin'; if(['staff','walkin','phone','manual'].includes(s)) return 'staff'; return 'online'; }

async function copyBookings(map) {
  const rows = await all("bookings");
  let n=0, items=0;
  for (const r of rows) {
    const barberId = map.get(str(r.barber)) || str(r.barber);
    const customerId = str(r.user) || null;
    await put("v2_bookings", r.$id, {
      customer_id: customerId,
      barber_id: barberId,
      contact_id: str(r.contact || r.client || r.customer) || null,
      customer_name: str(r.customer_name || r.name || "Customer").slice(0,80),
      customer_phone: str(r.customer_phone || r.phone).slice(0,24),
      date: str(r.date).slice(0,10),
      start_minute: Math.round(num(r.start)),
      end_minute: Math.round(num(r.end)),
      total_price: Math.max(0, Math.round(num(r.price))),
      status: mapStatus(r.status),
      source: mapSource(r.source),
      created_by: str(r.createdby) || str(r.user) || barberId,
      note: str(r.note),
      private_note: str(r.private || r.innote),
    }); n++;
    const rawItems = json(r.items, []);
    const arr = Array.isArray(rawItems) ? rawItems : (str(r.items) ? str(r.items).split(',').filter(Boolean) : []);
    for (let i=0;i<arr.length;i++){
      const it = arr[i];
      const obj = (it && typeof it === 'object') ? it : { service: String(it), name: String(it), price: 0, time: 30 };
      const itemId = (r.$id + '_' + i).slice(0,36);
      await put('v2_booking_items', itemId, {
        booking_id: r.$id,
        service_id: str(obj.service || obj.id) || null,
        name_snapshot: str(obj.name || obj.service || 'Service').slice(0,64),
        price_snapshot: Math.max(0, Math.round(num(obj.price))),
        duration_min_snapshot: Math.max(1, Math.round(num(obj.time, 30))),
        buffer_min_snapshot: 0,
        sort_order: i,
      }); items++;
    }
  }
  report.copied.v2_bookings = n;
  report.copied.v2_booking_items = items;
}

async function copySimple() {
  // reviews
  for (const r of await all('reviews')) {
    await put('v2_reviews', r.$id, {
      booking_id: str(r.booking_id || r.booking),
      customer_id: str(r.customer_id || r.user),
      barber_id: str(r.barber_id || r.barber),
      rating: Math.min(5, Math.max(1, Math.round(num(r.rating ?? r.rate, 5)))),
      comment: str(r.comment || r.note),
      status: str(r.status || r.state) === 'hidden' ? 'hidden' : 'published',
      reply: str(r.reply),
      replied_at: 0,
    });
  }
  report.copied.v2_reviews = 'ok';

  for (const r of await all('notifications')) {
    const readAt = num(r.read_at);
    await put('v2_notifications', r.$id, {
      user_id: str(r.user_id || r.user),
      title: str(r.title).slice(0,96) || 'Notification',
      body: str(r.body),
      kind: str(r.kind || 'info').slice(0,24) || 'info',
      route: str(r.route || r.link).slice(0,256),
      target_id: str(r.target_id || r.target).slice(0,36),
      read_at: readAt > 0 ? readAt : (str(r.state) === 'read' ? Date.now() : 0),
    });
  }
  report.copied.v2_notifications = 'ok';

  for (const r of await all('portfolio')) {
    await put('v2_portfolio', r.$id, {
      barber_id: str(r.barber_id || r.barber),
      file_id: str(r.file_id || r.url),
      caption: str(r.caption || r.note).slice(0,128),
      category: str(r.category || r.group).slice(0,32),
      sort_order: Math.round(num(r.sort_order ?? r.sort, 0)),
      featured: bool(r.featured),
      visible: r.visible !== false && r.public !== false,
    });
  }
  report.copied.v2_portfolio = 'ok';

  for (const r of await all('support')) {
    await put('v2_support', r.$id, {
      sender_id: str(r.sender_id || r.user) || null,
      sender_name: str(r.sender_name || r.name).slice(0,80),
      sender_phone: str(r.sender_phone || r.phone).slice(0,24),
      kind: str(r.kind || 'support').slice(0,24),
      target_id: str(r.target_id || '').slice(0,36),
      topic: str(r.topic || 'general').slice(0,64),
      message: str(r.message || r.body) || '(empty)',
      status: ['open','in_progress','closed'].includes(str(r.status)) ? str(r.status) : (str(r.state)==='closed'?'closed':'open'),
      assigned_to: str(r.assigned_to) || null,
      reply: str(r.reply),
      internal_note: str(r.internal_note || r.note),
      replied_at: num(r.replied_at),
    });
  }
  report.copied.v2_support = 'ok';
}

async function main() {
  console.log('Migrating legacy -> v2', { databaseId, dryRun });
  const map = await copyBarbers();
  await copyUsers();
  await copyServices(map);
  await copySchedule(map);
  await copyBookings(map);
  await copySimple();
  console.log(JSON.stringify(report, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
