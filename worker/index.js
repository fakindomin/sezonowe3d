// API sklepu sezonowe3d.pl na Cloudflare Workers (baza D1, pliki R2).
// Zastępuje Supabase: tabele, funkcję place_order, maile o zamówieniach (EmailJS),
// zdjęcia produktów, spis Paczkomatów (cron) i sprawdzanie admina (Cloudflare Access).
//
// Zmienne (wrangler.toml / sekrety):
//   ADMIN_EMAIL         – jedyny e-mail z dostępem do panelu
//   ACCESS_TEAM         – nazwa zespołu Zero Trust (<team>.cloudflareaccess.com)
//   ACCESS_AUD          – „Application Audience (AUD) Tag” aplikacji Access chroniącej /admin
//   EMAILJS_PRIVATE_KEY – sekret: prywatny klucz EmailJS
//   EMAILJS_CUSTOMER_TEMPLATE_ID – opcjonalnie: inny szablon potwierdzenia dla klienta

const EMAILJS_SERVICE_ID = 'service_psuou7z';
const EMAILJS_TEMPLATE_ID = 'template_1mzt0sy';
const EMAILJS_PUBLIC_KEY = 'V4t-nC9pkZvdySwll';
const EMAILJS_CUSTOMER_TEMPLATE_ID = 'template_szv564o';
const SHOP_URL = 'https://sezonowe3d.pl';
const PRODUCT_BUCKET = 'product-images';

// ---------------------------------------------------------------- tabele
const TABLES = {
  products: {
    pk: 'id',
    cols: ['id', 'collection', 'kind', 'position', 'visible', 'title', 'description', 'note', 'price', 'stock_name', 'colors',
      'default_color', 'variants', 'set_count', 'set_piece', 'images', 'visual', 'updated_at', 'allow_mix'],
    json: ['colors', 'variants', 'images'], bool: ['visible', 'allow_mix'],
  },
  orders: {
    pk: 'id',
    cols: ['id', 'created_at', 'customer', 'contact', 'notes', 'status', 'items', 'notified_at', 'paid_at', 'urgent', 'email',
      'customer_notified_at', 'delivery', 'locker_code', 'locker_address', 'shipping_cost'],
    json: ['items'], bool: ['urgent'],
  },
  app_state: { pk: 'key', cols: ['key', 'value', 'updated_at'], json: ['value'], bool: [] },
  shop_settings: { pk: 'key', cols: ['key', 'value', 'updated_at'], json: ['value'], bool: [] },
  shop_shipping: { pk: 'id', cols: ['id', 'enabled', 'price', 'blik_phone', 'updated_at'], json: [], bool: ['id', 'enabled'] },
  filament_purchases: { pk: 'id', cols: ['id', 'bought_on', 'name', 'spools', 'unit_price', 'created_at'], json: [], bool: [] },
  filament_payments: { pk: 'id', cols: ['id', 'paid_on', 'amount', 'note', 'created_at'], json: [], bool: [] },
};
// Co wolno czytać bez logowania (reszta tylko dla admina)
const PUBLIC_READ = new Set(['products', 'shop_settings', 'shop_shipping', 'app_state']);
const PUBLIC_APP_STATE_KEYS = ['seasons'];

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

function nowIso() { return new Date().toISOString(); }

function encodeValue(t, col, v) {
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (t.json.includes(col)) return JSON.stringify(v);
  if (t.bool.includes(col)) return v ? 1 : 0;
  if (typeof v === 'object') throw new HttpError(400, `Nieprawidłowa wartość pola ${col}`);
  return v;
}

function decodeRow(t, row) {
  const out = { ...row };
  for (const c of t.json) if (typeof out[c] === 'string') { try { out[c] = JSON.parse(out[c]); } catch { /* zostaw tekst */ } }
  for (const c of t.bool) if (c in out && out[c] !== null) out[c] = !!out[c];
  return out;
}

function tableOf(name) {
  const t = TABLES[name];
  if (!t) throw new HttpError(400, `Nieznana tabela ${name}`);
  return t;
}

function checkCol(t, col) {
  if (!t.cols.includes(col)) throw new HttpError(400, `Nieznana kolumna ${col}`);
  return col;
}

function whereSql(t, filters, params) {
  const parts = [];
  for (const f of filters || []) {
    const [col, op, val] = f;
    checkCol(t, col);
    if (op === 'eq') {
      if (val === null) parts.push(`${col} IS NULL`);
      else { params.push(encodeValue(t, col, val)); parts.push(`${col} = ?`); }
    } else if (op === 'is') {
      if (val !== null) throw new HttpError(400, 'is() obsługuje tylko null');
      parts.push(`${col} IS NULL`);
    } else if (op === 'in') {
      if (!Array.isArray(val) || !val.length) { parts.push('0'); continue; }
      parts.push(`${col} IN (${val.map(() => '?').join(', ')})`);
      val.forEach(v => params.push(encodeValue(t, col, v)));
    } else throw new HttpError(400, `Nieobsługiwany filtr ${op}`);
  }
  return parts.length ? ` WHERE ${parts.join(' AND ')}` : '';
}

async function bump(env, tbl, lastId) {
  await env.DB.prepare(
    `INSERT INTO changes (tbl, v, last_id) VALUES (?1, 1, ?2)
     ON CONFLICT(tbl) DO UPDATE SET v = v + 1, last_id = COALESCE(?2, last_id)`
  ).bind(tbl, lastId ?? null).run();
}

// Zapytanie w stylu Supabase: { table, action, columns, filters, order, values, single }
async function handleDb(req, env) {
  const q = await req.json();
  const t = tableOf(q.table);
  const admin = await isAdmin(req, env);
  const action = q.action || 'select';
  const filters = Array.isArray(q.filters) ? q.filters.slice() : [];

  if (action === 'select') {
    if (!admin && !PUBLIC_READ.has(q.table)) throw new HttpError(401, 'Brak dostępu');
    if (!admin && q.table === 'products') filters.push(['visible', 'eq', true]);
    if (!admin && q.table === 'app_state') filters.push(['key', 'in', PUBLIC_APP_STATE_KEYS]);
    const cols = !q.columns || q.columns.trim() === '*'
      ? '*'
      : q.columns.split(',').map(c => checkCol(t, c.trim())).join(', ');
    const params = [];
    let sql = `SELECT ${cols} FROM ${q.table}${whereSql(t, filters, params)}`;
    const order = (q.order || []).map(([col, asc]) => `${checkCol(t, col)} ${asc === false ? 'DESC' : 'ASC'}`);
    if (order.length) sql += ` ORDER BY ${order.join(', ')}`;
    const { results } = await env.DB.prepare(sql).bind(...params).all();
    const rows = results.map(r => decodeRow(t, r));
    if (q.single) return { data: rows[0] ?? null };
    return { data: rows };
  }

  if (!admin) throw new HttpError(401, 'Brak dostępu – zaloguj się do panelu');

  if (action === 'insert' || action === 'upsert') {
    const rows = Array.isArray(q.values) ? q.values : [q.values];
    const stmts = [];
    let lastId = null;
    for (const row of rows) {
      if (!row || typeof row !== 'object') throw new HttpError(400, 'Brak danych');
      const cols = Object.keys(row).filter(c => row[c] !== undefined).map(c => checkCol(t, c));
      const vals = cols.map(c => encodeValue(t, c, row[c]));
      let sql = `INSERT INTO ${q.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
      if (action === 'upsert') {
        const upd = cols.filter(c => c !== t.pk);
        sql += upd.length
          ? ` ON CONFLICT(${t.pk}) DO UPDATE SET ${upd.map(c => `${c} = excluded.${c}`).join(', ')}`
          : ` ON CONFLICT(${t.pk}) DO NOTHING`;
      }
      stmts.push(env.DB.prepare(sql).bind(...vals));
      if (q.table === 'orders' && row.id) lastId = String(row.id);
    }
    if (stmts.length) await env.DB.batch(stmts);
    await bump(env, q.table, lastId);
    return { data: null };
  }

  if (action === 'update') {
    if (!filters.length) throw new HttpError(400, 'Zmiana bez warunku jest zablokowana');
    const v = q.values || {};
    const cols = Object.keys(v).filter(c => v[c] !== undefined).map(c => checkCol(t, c));
    if (!cols.length) return { data: null };
    const params = cols.map(c => encodeValue(t, c, v[c]));
    const sql = `UPDATE ${q.table} SET ${cols.map(c => `${c} = ?`).join(', ')}${whereSql(t, filters, params)}`;
    await env.DB.prepare(sql).bind(...params).run();
    await bump(env, q.table);
    return { data: null };
  }

  if (action === 'delete') {
    if (!filters.length) throw new HttpError(400, 'Usuwanie bez warunku jest zablokowane');
    const params = [];
    await env.DB.prepare(`DELETE FROM ${q.table}${whereSql(t, filters, params)}`).bind(...params).run();
    await bump(env, q.table);
    return { data: null };
  }

  throw new HttpError(400, `Nieznana operacja ${action}`);
}

// ---------------------------------------------------------------- zamówienia
function validItems(items) {
  return Array.isArray(items) && items.length > 0 && items.every(e =>
    e && typeof e === 'object' && !Array.isArray(e)
    && typeof e.title === 'string' && e.title.length >= 1 && e.title.length <= 100
    && (!('color' in e) || e.color === null || typeof e.color === 'string')
    && String(e.color ?? '').length <= 50
    && typeof e.qty === 'number' && Number.isInteger(e.qty) && e.qty >= 1 && e.qty <= 999
    && (!('unitPrice' in e) || (typeof e.unitPrice === 'number' && e.unitPrice >= 0 && e.unitPrice <= 10000)));
}

function trimOrNull(v) {
  const s = String(v ?? '').trim();
  return s ? s : null;
}

async function nextOrderId(env) {
  const row = await env.DB.prepare(`UPDATE counters SET value = value + 1 WHERE name = 'order' RETURNING value`).first();
  return String(row.value);
}

async function placeOrder(req, env, ctx) {
  const p = await req.json();
  const admin = await isAdmin(req, env);
  if (!validItems(p.p_items)) throw new HttpError(400, 'Nieprawidłowe pozycje zamówienia');
  const customer = String(p.p_customer ?? '').trim().slice(0, 200);
  const contact = String(p.p_contact ?? '').trim().slice(0, 200);
  if (!customer) throw new HttpError(400, 'Podaj imię i nazwisko');
  const notes = trimOrNull(p.p_notes)?.slice(0, 2000) ?? null;

  // Zamówienie ręczne z panelu (bez danych dostawy): tylko admin, bez maili
  if (!('p_delivery' in p)) {
    if (!admin) throw new HttpError(401, 'Brak dostępu');
    const id = await nextOrderId(env);
    await env.DB.prepare(
      `INSERT INTO orders (id, customer, contact, notes, status, items, notified_at) VALUES (?, ?, ?, ?, 'W kolejce', ?, ?)`
    ).bind(id, customer, contact, notes, JSON.stringify(p.p_items), nowIso()).run();
    await bump(env, 'orders', id);
    return { data: id };
  }

  const email = trimOrNull(p.p_email)?.toLowerCase() ?? null;
  if (!email) throw new HttpError(400, 'Podaj adres e-mail');
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Nieprawidłowy adres e-mail');
  const delivery = trimOrNull(p.p_delivery) || 'pickup';
  if (!['pickup', 'inpost'].includes(delivery)) throw new HttpError(400, 'Nieprawidłowy sposób dostawy');
  let code = trimOrNull(p.p_locker_code)?.toUpperCase() ?? null;
  let address = trimOrNull(p.p_locker_address);
  let cost = 0;
  if (delivery === 'inpost') {
    const ship = await env.DB.prepare('SELECT enabled, price FROM shop_shipping WHERE id = 1').first();
    if (!ship || !ship.enabled) throw new HttpError(400, 'Wysyłka do Paczkomatu jest teraz niedostępna');
    cost = Number(ship.price) || 0;
    if (!code || !/^[A-Z0-9-]{3,16}$/.test(code)) throw new HttpError(400, 'Wybierz Paczkomat');
    const phone = contact.replace(/[^0-9]/g, '');
    if (!(/^[0-9]{9}$/.test(phone) || /^48[0-9]{9}$/.test(phone))) {
      throw new HttpError(400, 'Do wysyłki potrzebny jest numer telefonu komórkowego (9 cyfr)');
    }
  } else {
    code = null;
    address = null;
  }

  const id = await nextOrderId(env);
  await env.DB.prepare(
    `INSERT INTO orders (id, customer, contact, email, notes, status, items, delivery, locker_code, locker_address, shipping_cost)
     VALUES (?, ?, ?, ?, ?, 'W kolejce', ?, ?, ?, ?, ?)`
  ).bind(id, customer, contact, email, notes, JSON.stringify(p.p_items), delivery, code, address ? address.slice(0, 200) : null, cost).run();
  await bump(env, 'orders', id);
  ctx.waitUntil(notifyOrder(env, id).catch(err => console.error('Powiadomienie:', err)));
  return { data: id };
}

// ---------------------------------------------------------------- maile (EmailJS)
function escapeHtml(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function pln(n) { return `${n.toFixed(2).replace('.', ',')} zł`; }
function formatItemName(item) {
  return item.color && item.color !== 'Multikolor' ? `${item.title} (${item.color})` : `${item.title}`;
}

async function sendEmailJs(templateId, privateKey, templateParams) {
  return fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: EMAILJS_SERVICE_ID, template_id: templateId, user_id: EMAILJS_PUBLIC_KEY,
      accessToken: privateKey, template_params: templateParams,
    }),
  });
}

function customerEmail(order, items, total, blikPhone) {
  const inpost = order.delivery === 'inpost';
  const shipping = Number(order.shipping_cost) || 0;
  const date = new Date(order.created_at).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw', dateStyle: 'long', timeStyle: 'short' });
  const hasCustom = items.some(i => i.custom);
  const rows = items.map(i => {
    const price = typeof i.unitPrice === 'number' ? pln(i.unitPrice * (i.qty ?? 0)) : '';
    return `<tr><td style="padding:6px 0;border-bottom:1px solid #e7e5e4">${escapeHtml(i.qty)} × ${escapeHtml(formatItemName(i))}</td>` +
      `<td style="padding:6px 0;border-bottom:1px solid #e7e5e4;text-align:right;white-space:nowrap">${price}</td></tr>`;
  }).join('');
  const totalText = total === null ? '—' : pln(total + shipping);
  const shippingRow = inpost
    ? `<tr><td style="padding:6px 0;border-bottom:1px solid #e7e5e4">Wysyłka do Paczkomatu InPost</td><td style="padding:6px 0;border-bottom:1px solid #e7e5e4;text-align:right;white-space:nowrap">${pln(shipping)}</td></tr>`
    : '';
  const deliveryHtml = inpost
    ? `<p><strong>Dostawa:</strong> Paczkomat InPost <strong>${escapeHtml(order.locker_code)}</strong>${order.locker_address ? `, ${escapeHtml(order.locker_address)}` : ''}.
  Paczkę wyślemy w ciągu 5 dni roboczych od zaksięgowania wpłaty. Kod odbioru przyjdzie od InPost SMS-em i e-mailem.</p>
  <div style="margin:12px 0;padding:12px;border:2px solid #b91c1c;border-radius:10px;background:#fef2f2">
    <p style="margin:0 0 6px"><strong>Płatność BLIK na telefon – w ciągu 3 dni</strong></p>
    <p style="margin:0">Kwota: <strong>${totalText}</strong><br>
    Numer telefonu: <strong>${escapeHtml(blikPhone || 'prześlemy SMS-em')}</strong><br>
    Tytuł: <strong>ZAM-${escapeHtml(order.id)}</strong></p>
    <p style="margin:6px 0 0;font-size:12px;color:#57534e">Zamówienia nieopłacone w ciągu 3 dni są anulowane.</p>
  </div>`
    : `<p><strong>Odbiór:</strong> osobisty w Kruszewni, ul. Husarska 1D/5. Skontaktujemy się z Tobą
  (${escapeHtml(order.contact)}), żeby potwierdzić zamówienie i ustalić termin odbioru – zwykle do 14 dni.</p>
  <p><strong>Płatność:</strong> przy odbiorze – gotówką, BLIKiem lub przelewem.</p>`;
  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#1c1917;max-width:560px">
  <p>Dzień dobry ${escapeHtml(order.customer)},</p>
  <p>dziękujemy za zamówienie w pracowni <strong>sezonowe3d.pl</strong>! Poniżej jego podsumowanie.</p>
  <p style="margin:16px 0 4px"><strong>Zamówienie #ZAM-${escapeHtml(order.id)}</strong><br><span style="color:#78716c">złożone ${escapeHtml(date)}</span></p>
  <table style="width:100%;border-collapse:collapse">${rows}${shippingRow}
    <tr><td style="padding:8px 0;font-weight:bold">Razem do zapłaty</td><td style="padding:8px 0;text-align:right;font-weight:bold;white-space:nowrap">${totalText}</td></tr>
  </table>
  ${order.notes ? `<p><strong>Twoje uwagi:</strong> ${escapeHtml(order.notes)}</p>` : ''}
  ${deliveryHtml}
  <p style="font-size:12px;color:#57534e">Możesz odstąpić od umowy bez podania przyczyny w ciągu 14 dni od otrzymania produktów
  (<a href="${SHOP_URL}/formularz-odstapienia.html">formularz odstąpienia</a>)${hasCustom ? '; nie dotyczy to produktów wykonanych na wymiar' : ''}.
  Szczegóły w <a href="${SHOP_URL}/regulamin.html">regulaminie sklepu</a>.</p>
  <p style="font-size:12px;color:#57534e">Sprzedawca: Natalia Chróścik, ul. Husarska 1D/5, Kruszewnia ·
  tel. 665 532 647 · sezonowe3d@gmail.com. Masz pytania? Po prostu odpowiedz na tę wiadomość.</p>
</div>`;
  const text =
    `Dzień dobry ${order.customer},\n\ndziękujemy za zamówienie #ZAM-${order.id} (${date}).\n\n` +
    items.map(i => `• ${i.qty}x ${formatItemName(i)}`).join('\n') +
    (inpost ? `\nWysyłka do Paczkomatu: ${pln(shipping)}` : '') +
    `\n\nRazem do zapłaty: ${totalText}\n` +
    (inpost
      ? `Paczkomat: ${order.locker_code}${order.locker_address ? `, ${order.locker_address}` : ''}\nPłatność BLIK na telefon ${blikPhone || '(numer prześlemy SMS-em)'}, tytuł ZAM-${order.id}, w ciągu 3 dni. Wysyłka do 5 dni roboczych od wpłaty.\n`
      : `Odbiór osobisty w Kruszewni, ul. Husarska 1D/5 – skontaktujemy się, żeby ustalić termin. Płatność przy odbiorze.\n`) +
    `Regulamin: ${SHOP_URL}/regulamin.html\n\nsezonowe3d.pl · tel. 665 532 647`;
  return { html, text };
}

// Maile o nowym zamówieniu: do pracowni i potwierdzenie dla klienta; każdy najwyżej raz
async function notifyOrder(env, orderId) {
  const privateKey = env.EMAILJS_PRIVATE_KEY;
  if (!privateKey) { console.error('Brak sekretu EMAILJS_PRIVATE_KEY'); return; }

  const order = await env.DB.prepare(
    `UPDATE orders SET notified_at = ? WHERE id = ? AND notified_at IS NULL
     RETURNING id, customer, contact, email, notes, items, created_at, delivery, locker_code, locker_address, shipping_cost`
  ).bind(nowIso(), orderId).first();
  if (!order) return;

  let items = [];
  try { items = JSON.parse(order.items) || []; } catch { items = []; }
  const itemsText = items.map(i => `• ${i.qty}x ${formatItemName(i)}`).join('\n');
  const hasPrices = items.length > 0 && items.every(i => typeof i.unitPrice === 'number');
  const total = hasPrices ? items.reduce((sum, i) => sum + i.unitPrice * (i.qty ?? 0), 0).toFixed(2) : '—';
  const notes = order.notes || '';
  const inpost = order.delivery === 'inpost';
  const shipping = Number(order.shipping_cost) || 0;
  const grandTotal = hasPrices ? (Number(total) + shipping).toFixed(2) : '—';
  const deliveryText = inpost
    ? `Dostawa: Paczkomat ${order.locker_code}${order.locker_address ? ` (${order.locker_address})` : ''}, wysyłka ${shipping.toFixed(2)} zł – płatność BLIK z góry`
    : 'Dostawa: odbiór osobisty';

  const res = await sendEmailJs(EMAILJS_TEMPLATE_ID, privateKey, {
    order_id: order.id,
    customer_name: order.customer,
    customer_contact: order.email ? `${order.contact}, ${order.email}` : order.contact,
    order_items: itemsText,
    customer_notes: notes || '(brak uwag)',
    order_total: grandTotal,
    to_name: 'Pracownia',
    name: `${order.customer} (${order.contact})`,
    message:
      `Wpadło nowe zamówienie #ZAM-${order.id}!\n\nKlient: ${order.customer}\nKontakt: ${order.contact}${order.email ? `, ${order.email}` : ''}\n` +
      `Do zapłaty: ${grandTotal} zł\n${deliveryText}\n\nZamówione pozycje:\n${itemsText}\n\nUwagi:\n${notes || 'Brak'}`,
  });
  if (!res.ok) {
    console.error(`EmailJS ${res.status}: ${await res.text()}`);
    await env.DB.prepare('UPDATE orders SET notified_at = NULL WHERE id = ?').bind(orderId).run();
    return;
  }

  const customerTemplate = env.EMAILJS_CUSTOMER_TEMPLATE_ID || EMAILJS_CUSTOMER_TEMPLATE_ID;
  if (!order.email || !customerTemplate) return;
  const claimed = await env.DB.prepare(
    'UPDATE orders SET customer_notified_at = ? WHERE id = ? AND customer_notified_at IS NULL RETURNING id'
  ).bind(nowIso(), orderId).first();
  if (!claimed) return;
  const ship = await env.DB.prepare('SELECT blik_phone FROM shop_shipping WHERE id = 1').first();
  const { html, text } = customerEmail(order, items, hasPrices ? Number(total) : null, ship?.blik_phone ?? null);
  const r = await sendEmailJs(customerTemplate, privateKey, {
    to_email: order.email,
    to_name: order.customer,
    reply_to: 'sezonowe3d@gmail.com',
    subject: inpost
      ? `Zamówienie #ZAM-${order.id} – dane do płatności BLIK – sezonowe3d.pl`
      : `Potwierdzenie zamówienia #ZAM-${order.id} – sezonowe3d.pl`,
    order_id: order.id,
    message_html: html,
    message: text,
  });
  if (!r.ok) {
    console.error(`EmailJS (klient) ${r.status}: ${await r.text()}`);
    await env.DB.prepare('UPDATE orders SET customer_notified_at = NULL WHERE id = ?').bind(orderId).run();
  }
}

// ---------------------------------------------------------------- admin (Cloudflare Access)
let certsCache = { at: 0, keys: null };

function b64urlToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}

async function accessKeys(env) {
  if (certsCache.keys && Date.now() - certsCache.at < 3600_000) return certsCache.keys;
  const res = await fetch(`https://${env.ACCESS_TEAM}.cloudflareaccess.com/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`Access certs ${res.status}`);
  const { keys } = await res.json();
  certsCache = { at: Date.now(), keys };
  return keys;
}

function cookie(req, name) {
  const m = (req.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? m[1] : null;
}

// Zwraca e-mail admina, gdy żądanie ma ważny token Access dla ADMIN_EMAIL; inaczej null
async function adminEmail(req, env) {
  if (req._admin !== undefined) return req._admin;
  req._admin = null;
  const host = new URL(req.url).hostname;
  if (env.DEV_ADMIN === '1' && (host === 'localhost' || host === '127.0.0.1')) return (req._admin = env.ADMIN_EMAIL || 'dev');
  const token = req.headers.get('Cf-Access-Jwt-Assertion') || cookie(req, 'CF_Authorization');
  if (!token || !env.ACCESS_TEAM || !env.ACCESS_AUD || !env.ADMIN_EMAIL) return null;
  try {
    const [h, p, s] = token.split('.');
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
    if (header.alg !== 'RS256') return null;
    const jwk = (await accessKeys(env)).find(k => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(s), new TextEncoder().encode(`${h}.${p}`));
    if (!ok) return null;
    const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!aud.includes(env.ACCESS_AUD)) return null;
    if (payload.iss !== `https://${env.ACCESS_TEAM}.cloudflareaccess.com`) return null;
    const now = Date.now() / 1000;
    if (!(payload.exp > now) || (payload.nbf && payload.nbf > now + 60)) return null;
    const email = String(payload.email || '').toLowerCase();
    if (email !== String(env.ADMIN_EMAIL).toLowerCase()) return null;
    return (req._admin = email);
  } catch (err) {
    console.error('Access JWT:', err);
    return null;
  }
}
async function isAdmin(req, env) { return !!(await adminEmail(req, env)); }

// ---------------------------------------------------------------- pliki (R2)
function safeKey(key) {
  if (!key || key.length > 300 || key.includes('..') || key.startsWith('/') || !/^[A-Za-z0-9._\-/]+$/.test(key)) {
    throw new HttpError(400, 'Nieprawidłowa ścieżka pliku');
  }
  return key;
}

async function serveFile(env, key, req) {
  const obj = await env.FILES.get(safeKey(key));
  if (!obj) return new Response('Nie znaleziono', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('ETag', obj.httpEtag);
  if (!headers.has('Cache-Control')) {
    headers.set('Cache-Control', key.startsWith(`${PRODUCT_BUCKET}/`) ? 'public, max-age=31536000, immutable' : 'public, max-age=86400');
  }
  if (req.headers.get('If-None-Match') === obj.httpEtag) return new Response(null, { status: 304, headers });
  return new Response(obj.body, { headers });
}

// ---------------------------------------------------------------- spis Paczkomatów (cron)
const INPOST_API = 'https://api-pl-points.easypack24.net/v1/points';
const INPOST_KEY = 'public-data/inpost/index.json';

async function inpostPage(n) {
  const url = `${INPOST_API}?type=parcel_locker&per_page=500&page=${n}&fields=name,status,address_details`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
  }
  throw new Error(`InPost: strona ${n} nie odpowiada`);
}

async function buildInpostIndex(env, force = false) {
  const current = await env.FILES.head(INPOST_KEY);
  if (current && !force && Date.now() - current.uploaded.getTime() < 6 * 24 * 3600 * 1000) return { skipped: true };
  const first = await inpostPage(1);
  const pages = [first];
  const total = Math.min(first.total_pages || 1, 200);
  for (let n = 2; n <= total; n += 4) {
    pages.push(...await Promise.all([n, n + 1, n + 2, n + 3].filter(k => k <= total).map(inpostPage)));
  }
  const cityIndex = new Map();
  const cities = [];
  const lockers = [];
  for (const p of pages.flatMap(pg => pg.items || [])) {
    if (!p.name || (p.status && p.status !== 'Operating')) continue;
    const city = (p.address_details?.city || '').trim();
    if (!city) continue;
    let idx = cityIndex.get(city);
    if (idx === undefined) { idx = cities.length; cityIndex.set(city, idx); cities.push([city, 0]); }
    cities[idx][1]++;
    lockers.push([p.name, idx]);
  }
  if (lockers.length < 1000) throw new Error(`Za mało Paczkomatów (${lockers.length}) – nie nadpisuję spisu`);
  const body = JSON.stringify({ updated: nowIso(), cities, lockers });
  await env.FILES.put(INPOST_KEY, body, { httpMetadata: { contentType: 'application/json', cacheControl: 'public, max-age=86400' } });
  return { updated: true, cities: cities.length, lockers: lockers.length };
}

// ---------------------------------------------------------------- routing
async function route(req, env, ctx) {
  const url = new URL(req.url);
  const path = url.pathname;

  if (url.hostname === 'www.sezonowe3d.pl') return Response.redirect(`https://sezonowe3d.pl${path}${url.search}`, 301);

  // Wejście do panelu: tę ścieżkę chroni Cloudflare Access (logowanie kodem na e-mail)
  if (path === '/admin' || path === '/admin/') return Response.redirect(`${url.origin}/#admin`, 302);

  if (path.startsWith('/files/') && (req.method === 'GET' || req.method === 'HEAD')) {
    return serveFile(env, decodeURIComponent(path.slice('/files/'.length)), req);
  }

  if (path === '/api/me') {
    const email = await adminEmail(req, env);
    return email ? json({ data: { email } }) : json({ error: { message: 'Niezalogowany' } }, 401);
  }

  if (path === '/api/db' && req.method === 'POST') return json(await handleDb(req, env));

  if (path === '/api/rpc/place_order' && req.method === 'POST') return json(await placeOrder(req, env, ctx));

  if (!(await isAdmin(req, env))) {
    if (path.startsWith('/api/')) throw new HttpError(401, 'Brak dostępu – zaloguj się do panelu');
    return env.ASSETS.fetch(req);
  }

  // ---- dalej tylko admin
  if (path === '/api/changes' && req.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT tbl, v, last_id FROM changes').all();
    return json({ data: Object.fromEntries(results.map(r => [r.tbl, { v: r.v, last_id: r.last_id }])) });
  }

  if (path.startsWith('/api/files/') && req.method === 'PUT') {
    const key = safeKey(decodeURIComponent(path.slice('/api/files/'.length)));
    if (!key.startsWith(`${PRODUCT_BUCKET}/`)) throw new HttpError(403, 'Tu nie można zapisywać');
    const type = req.headers.get('Content-Type') || 'application/octet-stream';
    if (!/^image\/(webp|jpeg|png)$/.test(type)) throw new HttpError(400, 'Dozwolone są tylko zdjęcia');
    const size = Number(req.headers.get('Content-Length') || 0);
    if (size > 10 * 1024 * 1024) throw new HttpError(413, 'Zdjęcie jest za duże');
    if (await env.FILES.head(key)) throw new HttpError(409, 'Plik już istnieje');
    await env.FILES.put(key, req.body, { httpMetadata: { contentType: type } });
    return json({ data: { path: key } });
  }

  if (path === '/api/files-delete' && req.method === 'POST') {
    const { paths } = await req.json();
    const keys = (paths || []).map(safeKey).filter(k => k.startsWith(`${PRODUCT_BUCKET}/`));
    if (keys.length) await env.FILES.delete(keys);
    return json({ data: null });
  }

  if (path === '/api/files-list' && req.method === 'GET') {
    const prefix = safeKey(url.searchParams.get('prefix') || '');
    if (!prefix.startsWith(`${PRODUCT_BUCKET}/`)) throw new HttpError(403, 'Tu nie można przeglądać');
    const listed = await env.FILES.list({ prefix: prefix.endsWith('/') ? prefix : `${prefix}/`, limit: 1000 });
    return json({ data: listed.objects.map(o => ({ name: o.key.slice(o.key.lastIndexOf('/') + 1) })) });
  }

  if (path === '/api/inpost-refresh' && req.method === 'POST') return json({ data: await buildInpostIndex(env, true) });

  if (path.startsWith('/api/')) throw new HttpError(404, 'Nie ma takiego adresu');
  return env.ASSETS.fetch(req);
}

export default {
  async fetch(req, env, ctx) {
    try {
      return await route(req, env, ctx);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      return json({ error: { message: status === 500 ? 'Błąd serwera' : err.message } }, status);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(buildInpostIndex(env).then(r => console.log('InPost:', JSON.stringify(r))));
  },
};
