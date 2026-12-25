'use strict';
/* RentWise core: database, rent schedule, balances, bills, profit. Money is stored in pesewas, dates as YYYY-MM-DD.
   Rent charges are never stored: they are worked out from the agreement terms, so they cannot drift from it. */
const NB = window.Native;
const chk = s => { const r = JSON.parse(s); if (r.error) throw new Error(r.error); return r; };
const DB = {
  ver: 0,
  q: (sql, ...p) => chk(NB.query(sql, JSON.stringify(p))).rows,
  one: (sql, ...p) => DB.q(sql, ...p)[0] || null,
  val: (sql, ...p) => { const r = DB.one(sql, ...p); return r ? Object.values(r)[0] : null; },
  run: (sql, ...p) => { DB.ver++; return chk(NB.run(sql, JSON.stringify(p))); },
  ins(t, o) { const k = Object.keys(o); return DB.run(`INSERT INTO ${t}(${k}) VALUES(${k.map(() => '?')})`, ...Object.values(o)).id; },
  upd(t, id, o) { const k = Object.keys(o); DB.run(`UPDATE ${t} SET ${k.map(x => x + '=?')} WHERE id=?`, ...Object.values(o), id); },
  depth: 0,
  tx(f) {
    if (DB.depth) return f();
    chk(NB.begin()); DB.depth = 1; let ok = false;
    try { const r = f(); ok = true; return r; } finally { DB.depth = 0; DB.ver++; chk(NB.end(ok)); }
  }
};
const SCHEMA_VERSION = 2;
const TABLES = ['settings', 'users', 'properties', 'units', 'tenants', 'leases', 'terms', 'charges', 'payments', 'deposits', 'bills', 'jobs', 'expenses', 'photos', 'enquiries', 'audit'];
// columns added after version 1.0.0; put in when an older app is updated
const ADDED = { units: [['empty_since', 'TEXT'], ['ready', 'INTEGER DEFAULT 1'], ['feats', 'TEXT'], ['ad', 'TEXT'], ['ask_deposit', 'INTEGER'], ['ask_adv', 'INTEGER']] };
const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, k TEXT UNIQUE, v TEXT);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, salt TEXT, hash TEXT, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS properties(id INTEGER PRIMARY KEY, name TEXT NOT NULL, address TEXT, gps TEXT, landlord TEXT, landlord_phone TEXT, landlord_address TEXT, fee INTEGER DEFAULT 0, value INTEGER, note TEXT, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS units(id INTEGER PRIMARY KEY, property_id INTEGER NOT NULL, name TEXT NOT NULL, kind TEXT, purpose TEXT DEFAULT 'res', rent INTEGER DEFAULT 0, power_meter TEXT, water_meter TEXT, note TEXT, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS tenants(id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT, phone2 TEXT, email TEXT, id_type TEXT, id_no TEXT, work TEXT, kin TEXT, kin_phone TEXT, note TEXT, created TEXT);
CREATE TABLE IF NOT EXISTS leases(id INTEGER PRIMARY KEY, unit_id INTEGER NOT NULL, tenant_id INTEGER NOT NULL, start TEXT NOT NULL, paid_to TEXT, people INTEGER DEFAULT 1, deposit INTEGER DEFAULT 0, notice INTEGER DEFAULT 1, extra TEXT, card_on TEXT, reg_no TEXT, signed_on TEXT, ended_on TEXT, charge_to TEXT, end_reason TEXT, created TEXT);
CREATE TABLE IF NOT EXISTS terms(id INTEGER PRIMARY KEY, lease_id INTEGER NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, rent INTEGER NOT NULL, freq INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS charges(id INTEGER PRIMARY KEY, lease_id INTEGER NOT NULL, date TEXT NOT NULL, ledger TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL, note TEXT, bill_id INTEGER, job_id INTEGER, reading REAL, void INTEGER DEFAULT 0, user_id INTEGER);
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, ts TEXT NOT NULL, lease_id INTEGER NOT NULL, date TEXT NOT NULL, amount INTEGER NOT NULL, bills INTEGER NOT NULL DEFAULT 0, method TEXT, ref TEXT, note TEXT, void INTEGER DEFAULT 0, void_reason TEXT, user_id INTEGER);
CREATE TABLE IF NOT EXISTS deposits(id INTEGER PRIMARY KEY, ts TEXT NOT NULL, lease_id INTEGER NOT NULL, date TEXT NOT NULL, type TEXT NOT NULL, amount INTEGER NOT NULL, method TEXT, note TEXT, payment_id INTEGER, void INTEGER DEFAULT 0, user_id INTEGER);
CREATE TABLE IF NOT EXISTS bills(id INTEGER PRIMARY KEY, property_id INTEGER NOT NULL, kind TEXT NOT NULL, from_d TEXT, to_d TEXT NOT NULL, amount INTEGER NOT NULL, due TEXT, paid_on TEXT, method TEXT, ref TEXT, split TEXT, note TEXT, void INTEGER DEFAULT 0, user_id INTEGER);
CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY, property_id INTEGER NOT NULL, unit_id INTEGER, lease_id INTEGER, title TEXT NOT NULL, detail TEXT, category TEXT, urgent INTEGER DEFAULT 0, status TEXT DEFAULT 'open', reported TEXT NOT NULL, done_on TEXT, worker TEXT, worker_phone TEXT, user_id INTEGER);
CREATE TABLE IF NOT EXISTS expenses(id INTEGER PRIMARY KEY, property_id INTEGER, unit_id INTEGER, job_id INTEGER, date TEXT NOT NULL, category TEXT NOT NULL, amount INTEGER NOT NULL, method TEXT, note TEXT, void INTEGER DEFAULT 0, user_id INTEGER);
CREATE TABLE IF NOT EXISTS photos(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, ref INTEGER NOT NULL, ts TEXT, data TEXT);
CREATE TABLE IF NOT EXISTS enquiries(id INTEGER PRIMARY KEY, unit_id INTEGER, name TEXT NOT NULL, phone TEXT, view_on TEXT, note TEXT, status TEXT DEFAULT 'open', created TEXT, user_id INTEGER);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, ts TEXT NOT NULL, user_id INTEGER, action TEXT, detail TEXT);
CREATE INDEX IF NOT EXISTS i1 ON terms(lease_id);
CREATE INDEX IF NOT EXISTS i2 ON payments(lease_id);
CREATE INDEX IF NOT EXISTS i3 ON charges(lease_id);
CREATE INDEX IF NOT EXISTS i4 ON expenses(date);
CREATE INDEX IF NOT EXISTS i5 ON photos(kind, ref)`;

// ---------- dates and money ----------
const pad = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => window.TODAY || dstr(new Date());
const now = () => { const d = new Date(); return `${today()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const ymd = s => s.split('-').map(Number);
const addDays = (s, n) => { const [y, m, d] = ymd(s); return dstr(new Date(y, m - 1, d + n)); };
// 31 January plus one month is the last day of February, counted from the original day so it never drifts
const addMonths = (s, n) => { const [y, m, d] = ymd(s), last = new Date(y, m + n, 0).getDate(); return dstr(new Date(y, m - 1 + n, Math.min(d, last))); };
const dayNo = s => { const [y, m, d] = ymd(s); return Date.UTC(y, m - 1, d) / 864e5; };
const between = (a, b) => dayNo(b) - dayNo(a);
const daysTo = s => between(today(), s);
const monthStart = s => s.slice(0, 8) + '01';
const monthEnd = s => { const [y, m] = ymd(s); return dstr(new Date(y, m, 0)); };
const minD = (a, b) => a < b ? a : b, maxD = (a, b) => a > b ? a : b;
const FAR = '9999-12-31';
const cedis = p => (p < 0 ? '-' : '') + (Math.abs(Math.round(p || 0)) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = p => (p < 0 ? '-' : '') + 'GH₵' + cedis(Math.abs(p || 0));
const toP = v => { const n = Number(String(v ?? '').replace(/[, ]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) : 0; };
const fail = m => { throw new Error(m); };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const okDate = (d, what) => { if (!/^\d{4}-\d\d-\d\d$/.test(d || '') || dstr(new Date(...((a) => [a[0], a[1] - 1, a[2]])(ymd(d)))) !== d) fail(`${what}: choose a date.`); if (d < '1970' || d > '2100') fail(`${what}: check the year.`); return d; };

const ROLES = {
  owner: { name: 'Owner', can: ['*'] },
  manager: { name: 'Manager', can: ['collect', 'tenancy', 'repairs', 'bills', 'spend', 'reports', 'void'] },
  caretaker: { name: 'Caretaker', can: ['collect', 'repairs'] }
};
const FREQ = { 1: 'Every month', 3: 'Every 3 months', 6: 'Every 6 months', 12: 'Every year' };
const PURPOSE = { res: 'Home', com: 'Shop, office or other business' };
const METHODS = [['momo', 'Mobile money'], ['cash', 'Cash'], ['bank', 'Bank transfer'], ['cheque', 'Cheque']];
const METHOD = { ...Object.fromEntries(METHODS), deposit: 'Taken from deposit', offset: 'Tenant paid for a repair' };
const CHARGE = { opening: 'Debt from before', waiver: 'Rent taken off', utility: 'Bill share', late: 'Late payment charge', damage: 'Damage', other: 'Other charge', repair: 'Repair charged to tenant' };

const Core = {
  user: null,
  can: p => !!Core.user && (ROLES[Core.user.role].can.includes('*') || ROLES[Core.user.role].can.includes(p)),
  need(p) { if (!Core.can(p)) fail('Your role does not allow this. Ask the owner.'); },
  init() {
    SCHEMA.split(';').forEach(s => s.trim() && DB.run(s.trim()));
    for (const [t, cols] of Object.entries(ADDED)) { const have = DB.q(`PRAGMA table_info(${t})`).map(c => c.name); cols.filter(c => !have.includes(c[0])).forEach(c => DB.run(`ALTER TABLE ${t} ADD COLUMN ${c[0]} ${c[1]}`)); }
  },
  get: (k, d = '') => { const r = DB.one('SELECT v FROM settings WHERE k=?', k); return r ? r.v : d; },
  set(k, v) { DB.run('DELETE FROM settings WHERE k=?', k); DB.ins('settings', { k, v: String(v) }); },
  log(action, detail = '') { DB.ins('audit', { ts: now(), user_id: Core.user ? Core.user.id : null, action, detail }); },
  uid: () => Core.user ? Core.user.id : null,

  // ---------- staff ----------
  async hash(pin, salt) {
    const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(pin), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode(salt), iterations: 60000 }, k, 256);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  },
  rnd: n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[x % 31]).join(''),
  async saveUser(id, { name, role, pin, active }) {
    if (Core.user) Core.need('*'); else if (DB.val('SELECT COUNT(*) FROM users')) fail('Sign in first.');
    if (!name) fail('Enter a name.');
    if (!id && !pin) fail('Choose a PIN.');
    if (pin && !/^\d{4,6}$/.test(pin)) fail('The PIN must be 4 to 6 digits.');
    const o = { name, role, active: active ? 1 : 0 };
    if (pin) { o.salt = Core.rnd(16); o.hash = await Core.hash(pin, o.salt); }
    return DB.tx(() => {
      if (id && !DB.val("SELECT COUNT(*) FROM users WHERE role='owner' AND active=1 AND id<>?", id) && (role !== 'owner' || !active)) fail('There must be at least one active owner.');
      if (id) DB.upd('users', id, o); else id = DB.ins('users', o);
      Core.log(pin && Core.user ? 'Staff saved, PIN set' : 'Staff saved', `${name}, ${ROLES[role].name}${active ? '' : ', switched off'}`);
      return id;
    });
  },
  // wrong tries are kept in the database, so closing the app does not reset the wait
  async login(id, pin) {
    const wait = +Core.get('wait_until', '0') - Date.now();
    if (wait > 0) fail(`Too many wrong PINs. Wait ${Math.ceil(Math.min(wait, 60000) / 1000)} seconds.`);
    const u = DB.one('SELECT * FROM users WHERE id=? AND active=1', id);
    if (!u || await Core.hash(pin, u.salt) !== u.hash) { Core.wrong(id); fail('That PIN is not right.'); }
    Core.set('tries', 0); Core.user = u; Core.log('Signed in');
  },
  wrong(id) {
    const n = +Core.get('tries', '0') + 1; Core.set('tries', n >= 5 ? 0 : n);
    if (n >= 5) { Core.set('wait_until', Date.now() + 60000); DB.ins('audit', { ts: now(), user_id: id, action: 'Five wrong tries to sign in', detail: '' }); }
  },

  // ---------- the rent schedule ----------
  // Rent for part of a period: whole months at the monthly rent, then odd days as a share of that month.
  prorate(from, to, rent) {
    let n = 0; while (addDays(addMonths(from, n + 1), -1) <= to) n++;
    const a = addMonths(from, n); if (a > to) return rent * n;
    return rent * n + Math.round(rent * (between(a, to) + 1) / between(a, addMonths(from, n + 1)));
  },
  // Every rent period in order. After the last agreement runs out rent goes on until the tenant leaves or it is renewed.
  *periods(l) {
    const last = l.ended_on ? l.charge_to : FAR;
    for (let i = 0; i < l.terms.length; i++) {
      const t = l.terms[i], stop = minD(l.terms[i + 1] ? addDays(l.terms[i + 1].start, -1) : FAR, last);
      for (let k = 0; k < 2400; k++) {
        const ps = addMonths(t.start, k * t.freq); if (ps > stop) break;
        const full = addDays(addMonths(t.start, (k + 1) * t.freq), -1), to = minD(full, stop);
        if (l.paid_to && to <= l.paid_to) continue;
        const from = l.paid_to && ps <= l.paid_to ? addDays(l.paid_to, 1) : ps;
        yield { from, to, due: from, rent: t.rent, month: n => from === ps ? addMonths(t.start, k * t.freq + n) : addMonths(from, n), amount: from === ps && to === full ? t.rent * t.freq : Core.prorate(from, to, t.rent) };
      }
    }
  },
  // Payments always settle the oldest rent first. What is left over is rent paid ahead.
  balance(l, on = today()) {
    const pays = l.payments.filter(p => p.date <= on), ch = l.charges.filter(c => c.date <= on);
    let pool = sum(pays, p => p.amount - p.bills) - sum(ch.filter(c => c.ledger === 'rent' && c.amount < 0), c => c.amount);
    const b = { rentCharged: 0, rentOwed: 0, items: [], paidTo: l.paid_to || null, part: 0, next: null, dueTo: null, oldest: null, credit: 0 };
    const take = (x, due) => {
      const paid = Math.max(0, Math.min(pool, x.amount)); pool -= paid;
      if (due) { b.rentCharged += x.amount; if (paid < x.amount) { b.rentOwed += x.amount - paid; b.items.push({ due: x.due, owed: x.amount - paid }); b.oldest = b.oldest || x.due; } }
      return paid;
    };
    ch.filter(c => c.ledger === 'rent' && c.amount > 0).forEach(c => take({ amount: c.amount, due: c.date }, true));
    let open = true; // still walking periods that are fully covered
    for (const p of Core.periods(l)) {
      const due = p.due <= on; if (!due && !open && b.next) break;
      const paid = take(p, due);
      if (due) b.dueTo = p.to; else b.credit += paid; // paid ahead
      if (open) {
        if (paid >= p.amount) b.paidTo = p.to;
        else { open = false; const m = Math.floor(paid / p.rent); if (m > 0) b.paidTo = addDays(p.month(m), -1); b.part = paid - m * p.rent; }
      }
      if (paid < p.amount && !due && !b.next) b.next = { due: p.due, amount: p.amount - paid };
    }
    b.ahead = pool; // money no period can use: only when the tenant has left
    const bc = ch.filter(c => c.ledger === 'bills'); let bp = sum(pays, p => p.bills);
    b.billsOwed = sum(bc, c => c.amount) - bp;
    [...bc].sort((x, y) => x.date < y.date ? -1 : 1).forEach(c => { const paid = Math.min(bp, c.amount); bp -= paid; if (paid < c.amount) { b.items.push({ due: c.date, owed: c.amount - paid }); if (!b.oldest || c.date < b.oldest) b.oldest = c.date; } });
    b.owed = b.rentOwed + Math.max(0, b.billsOwed);
    b.late = b.oldest ? between(b.oldest, on) : 0;
    b.held = sum(l.deposits.filter(d => d.date <= on), d => d.type === 'in' ? d.amount : -d.amount);
    return b;
  },
  *dueBy(l, on) { for (const p of Core.periods(l)) { if (p.due > on) return; yield p; } },

  // Everything about every tenancy, loaded once and reused until something changes.
  book() {
    const key = DB.ver + today(); if (Core._book && Core._key === key) return Core._book;
    const L = DB.q(`SELECT l.*, t.name, t.phone, u.name unit, u.kind, u.purpose, u.property_id, p.name property FROM leases l JOIN tenants t ON t.id=l.tenant_id JOIN units u ON u.id=l.unit_id JOIN properties p ON p.id=u.property_id ORDER BY t.name COLLATE NOCASE, l.id`);
    const by = new Map(L.map(l => [l.id, Object.assign(l, { terms: [], charges: [], payments: [], deposits: [] })])), d = today();
    const add = (k, sql) => DB.q(sql).forEach(r => by.get(r.lease_id)?.[k].push(r));
    add('terms', 'SELECT * FROM terms ORDER BY start, id'); add('charges', 'SELECT * FROM charges WHERE void=0 ORDER BY date, id');
    add('payments', 'SELECT * FROM payments WHERE void=0 ORDER BY date, id'); add('deposits', 'SELECT * FROM deposits WHERE void=0 ORDER BY date, id');
    for (const l of L) {
      l.term = l.terms.filter(t => t.start <= d).pop() || l.terms[0]; l.end = l.terms[l.terms.length - 1].end;
      l.state = l.ended_on && l.ended_on < d ? 'past' : l.start > d ? 'future' : 'live'; l.b = Core.balance(l);
    }
    Core._key = key; return Core._book = { list: L, by, live: L.filter(l => l.state !== 'past') };
  },
  lease: id => Core.book().by.get(+id) || fail('That tenancy was not found.'),

  // The last months of a tenancy as cells: paid, part, owed or still to come.
  strip(l, before, after) {
    const t = l.term, d = today(), k0 = d < t.start ? 0 : (() => { let k = 0; while (addMonths(t.start, k + 1) <= d) k++; return k; })(), out = [];
    for (let k = k0 - before; k <= k0 + after; k++) {
      const a = addMonths(t.start, k), z = addDays(addMonths(t.start, k + 1), -1), stop = l.ended_on ? l.charge_to : FAR;
      const s = z < l.start || a > stop ? 'none' : l.b.paidTo && l.b.paidTo >= minD(z, stop) ? 'paid' : l.b.dueTo && a <= l.b.dueTo ? (l.b.paidTo && l.b.paidTo >= a || l.b.part && a === addDays(l.b.paidTo || addDays(l.start, -1), 1) ? 'part' : 'owed') : l.b.part && l.b.paidTo && a === addDays(l.b.paidTo, 1) ? 'part' : 'next';
      out.push({ a, z, s, now: k === k0 });
    }
    return out;
  },

  // ---------- properties and units ----------
  properties: () => DB.q('SELECT * FROM properties WHERE active=1 ORDER BY name COLLATE NOCASE'),
  units: pid => {
    const live = Core.book().live;
    return DB.q(`SELECT u.*, p.name property FROM units u JOIN properties p ON p.id=u.property_id WHERE u.active=1 AND p.active=1 ${pid ? 'AND u.property_id=?' : ''} ORDER BY p.name COLLATE NOCASE, u.id`, ...(pid ? [pid] : []))
      .map(u => { const x = live.filter(l => l.unit_id === u.id); u.lease = x.find(l => l.state === 'live') || null; u.coming = x.find(l => l.state === 'future') || null; return u; });
  },
  saveProperty(id, o) {
    Core.need('*'); if (!o.name) fail('Enter the property name.'); if (o.fee > 100) fail('The management fee cannot be more than 100%.');
    if (DB.val('SELECT COUNT(*) FROM properties WHERE active=1 AND name=? COLLATE NOCASE AND id<>?', o.name, id || 0)) fail('You already have a property with that name.');
    return DB.tx(() => { if (id) DB.upd('properties', id, o); else id = DB.ins('properties', o); Core.log('Property saved', o.name); return id; });
  },
  saveUnit(id, o) {
    Core.need('*'); if (o.empty_since) { okDate(o.empty_since, 'Vacant since'); if (o.empty_since > today()) fail('The date it became vacant is in the future.'); } if (!o.name) fail('Enter a name or number for the unit.'); if (!(o.rent > 0)) fail('Enter the monthly rent.');
    if (DB.val('SELECT COUNT(*) FROM units WHERE active=1 AND property_id=? AND name=? COLLATE NOCASE AND id<>?', o.property_id, o.name, id || 0)) fail('This property already has a unit with that name.');
    return DB.tx(() => { if (id) DB.upd('units', id, o); else id = DB.ins('units', o); Core.log('Unit saved', `${o.name}, ${money(o.rent)} a month`); return id; });
  },
  // several rooms alike: Room 1, Room 2, Room 3
  addUnits({ prefix, first, count, ...o }) {
    Core.need('*'); if (!prefix) fail('Enter what to call the rooms, such as Room.'); if (!(count >= 1 && count <= 60)) fail('Enter how many rooms, from 1 to 60.');
    return DB.tx(() => Array.from({ length: count }, (_, i) => Core.saveUnit(0, { ...o, name: `${prefix} ${(first ?? 1) + i}` })));
  },

  // ---------- vacant rooms ----------
  // since: the day after the last tenant left, or the date the owner gave. missed: rent for the days it has stood empty.
  vacant() {
    const past = {}; Core.book().list.forEach(l => { if (l.state === 'past' && (!past[l.unit_id] || past[l.unit_id] < l.ended_on)) past[l.unit_id] = l.ended_on; });
    const n = Object.fromEntries(DB.q("SELECT unit_id, COUNT(*) n FROM enquiries WHERE status='open' AND unit_id IS NOT NULL GROUP BY unit_id").map(r => [r.unit_id, r.n]));
    const U = Core.units().filter(u => !u.coming && (!u.lease || u.lease.ended_on)).map(u => {
      u.asked = n[u.id] || 0; if (u.lease) { u.free_on = addDays(u.lease.ended_on, 1); return u; }
      const last = past[u.id] ? addDays(past[u.id], 1) : ''; u.since = [last, u.empty_since || ''].sort().pop() || null;
      u.days = u.since ? Math.max(0, between(u.since, today())) : null; u.missed = u.days ? Core.prorate(u.since, addDays(today(), -1), u.rent) : 0; return u;
    });
    return { now: U.filter(u => !u.lease).sort((a, b) => (b.days || 0) - (a.days || 0)), soon: U.filter(u => u.lease).sort((a, b) => a.free_on < b.free_on ? -1 : 1) };
  },
  saveAd(id, o) { Core.need('tenancy'); DB.tx(() => { DB.upd('units', id, { ...o, ready: o.ready ? 1 : 0 }); Core.log('Room details changed', DB.val('SELECT name FROM units WHERE id=?', id)); }); },
  enquiries: uid => DB.q(`SELECT e.*, u.name unit, p.name property FROM enquiries e LEFT JOIN units u ON u.id=e.unit_id LEFT JOIN properties p ON p.id=u.property_id WHERE e.status='open' ${uid ? 'AND e.unit_id=?' : ''} ORDER BY e.view_on IS NULL, e.view_on, e.id DESC`, ...(uid ? [uid] : [])),
  saveEnquiry(id, o) {
    Core.need('collect'); if (!o.name) fail('Enter the person\'s name.'); if (o.view_on) okDate(o.view_on, 'Viewing on');
    return DB.tx(() => { if (id) DB.upd('enquiries', id, o); else id = DB.ins('enquiries', { ...o, status: 'open', created: now(), user_id: Core.uid() }); Core.log('Interested person saved', o.name); return id; });
  },
  closeEnquiry(id) { Core.need('collect'); DB.tx(() => { DB.upd('enquiries', id, { status: 'lost' }); Core.log('No longer interested', DB.val('SELECT name FROM enquiries WHERE id=?', id)); }); },
  removeUnit(id) {
    Core.need('*'); if (Core.book().live.some(l => l.unit_id === id)) fail('This unit has a tenant. Record that they have left first.');
    DB.tx(() => { DB.upd('units', id, { active: 0 }); Core.log('Unit removed', DB.val('SELECT name FROM units WHERE id=?', id)); });
  },
  removeProperty(id) {
    Core.need('*'); if (Core.book().live.some(l => l.property_id === id)) fail('This property has tenants. Record that they have left first.');
    DB.tx(() => { DB.upd('properties', id, { active: 0 }); Core.log('Property removed', DB.val('SELECT name FROM properties WHERE id=?', id)); });
  },

  // ---------- tenancies ----------
  overLimit: freq => freq > +Core.get('adv_max', '6'),
  checkTerm(t) {
    okDate(t.start, 'Start date'); okDate(t.end, 'End date'); if (t.end < t.start) fail('The end date is before the start date.');
    if (!(t.rent > 0)) fail('Enter the monthly rent.'); if (!FREQ[t.freq]) fail('Choose how often rent is paid.');
  },
  addLease(o) { // {unit_id, tenant_id | tenant:{}, start, end, rent, freq, deposit, people, notice, paid_to, opening}
    Core.need('tenancy'); Core.checkTerm(o);
    const u = DB.one('SELECT * FROM units WHERE id=? AND active=1', o.unit_id) || fail('Choose a unit.');
    const clash = Core.book().list.find(l => l.unit_id === u.id && (!l.ended_on || l.ended_on >= o.start));
    if (clash) fail(`${u.name} is taken by ${clash.name}${clash.ended_on ? ` until ${clash.ended_on.split('-').reverse().join('/')}` : ''}. Record that they have left first.`);
    if (!o.tenant_id && !o.tenant?.name) fail('Enter the tenant\'s name.');
    if (o.paid_to) { okDate(o.paid_to, 'Rent paid up to'); if (o.paid_to < o.start) fail('The date rent is paid up to is before the start date.'); }
    return DB.tx(() => {
      const tid = o.tenant_id || DB.ins('tenants', { ...o.tenant, created: now() });
      const id = DB.ins('leases', { unit_id: u.id, tenant_id: tid, start: o.start, paid_to: o.paid_to || null, people: o.people || 1, deposit: o.deposit || 0, notice: o.notice || 1, extra: o.extra || '', created: now() });
      DB.ins('terms', { lease_id: id, start: o.start, end: o.end, rent: o.rent, freq: o.freq });
      if (o.opening > 0) DB.ins('charges', { lease_id: id, date: minD(o.paid_to || o.start, today()), ledger: 'rent', kind: 'opening', amount: o.opening, note: '', user_id: Core.uid() });
      if (o.enquiry_id) DB.upd('enquiries', o.enquiry_id, { status: 'moved' });
      DB.run("UPDATE enquiries SET status='lost' WHERE unit_id=? AND status='open'", u.id); // the room is taken
      Core.log('Tenancy started', `${DB.val('SELECT name FROM tenants WHERE id=?', tid)}, ${u.name}, ${money(o.rent)} a month from ${o.start}`);
      return id;
    });
  },
  renew(id, t) {
    Core.need('tenancy'); const l = Core.lease(id); Core.checkTerm(t); if (l.ended_on) fail('This tenant has left.');
    const last = l.terms[l.terms.length - 1]; if (t.start <= last.start) fail('The new start date must be after the current agreement started.');
    DB.tx(() => { DB.ins('terms', { lease_id: l.id, ...t }); Core.log('Agreement renewed', `${l.name}, ${l.unit}: ${money(last.rent)} to ${money(t.rent)} a month from ${t.start}`); });
  },
  fixTerm(id, t) { // correct a mistake in the latest agreement
    Core.need('*'); const l = Core.lease(id); Core.checkTerm(t); const x = l.terms[l.terms.length - 1], prev = l.terms[l.terms.length - 2];
    if (prev && t.start <= prev.start) fail('The start date must be after the earlier agreement started.');
    if (!prev && l.paid_to && l.paid_to < t.start) fail('Rent is marked as paid up to a date before that start.');
    if (!prev && Core.book().list.some(m => m.id !== l.id && m.unit_id === l.unit_id && m.start < l.start && (!m.ended_on || m.ended_on >= t.start))) fail('Another tenant was in this unit on that date.');
    DB.tx(() => { DB.upd('terms', x.id, t); if (!prev) DB.upd('leases', l.id, { start: t.start }); Core.log('Agreement corrected', `${l.name}: ${x.start} to ${x.end}, ${money(x.rent)}, ${FREQ[x.freq].toLowerCase()}. Now ${t.start} to ${t.end}, ${money(t.rent)}, ${FREQ[t.freq].toLowerCase()}`); });
  },
  endLease(id, { ended_on, charge_to, reason }) {
    Core.need('tenancy'); const l = Core.lease(id); okDate(ended_on, 'Leaving date'); okDate(charge_to, 'Charge rent up to');
    if (ended_on < l.start) fail('The leaving date is before the tenancy started.'); if (charge_to < addDays(l.start, -1)) fail('Rent cannot stop before the tenancy started.');
    const next = Core.book().list.find(m => m.id !== l.id && m.unit_id === l.unit_id && m.start > l.start && m.start <= ended_on); if (next) fail(`${next.name} starts in this unit on ${next.start.split('-').reverse().join('/')}.`);
    DB.tx(() => { DB.upd('leases', l.id, { ended_on, charge_to, end_reason: reason || '' }); Core.log('Tenant leaving', `${l.name}, ${l.unit}, on ${ended_on}${reason ? `. ${reason}` : ''}`); });
  },
  undoEnd(id) {
    Core.need('tenancy'); const l = Core.lease(id); if (Core.book().list.some(m => m.id !== l.id && m.unit_id === l.unit_id && m.start > l.start)) fail('Someone else now has this unit.');
    DB.tx(() => { DB.upd('leases', l.id, { ended_on: null, charge_to: null, end_reason: null }); Core.log('Leaving date removed', l.name); });
  },
  deleteLease(id) { // only one made by mistake, before any money was recorded
    Core.need('*'); const l = Core.lease(id);
    if (DB.val('SELECT (SELECT COUNT(*) FROM payments WHERE lease_id=?1)+(SELECT COUNT(*) FROM deposits WHERE lease_id=?1)+(SELECT COUNT(*) FROM charges WHERE lease_id=?1 AND bill_id IS NOT NULL)', l.id)) fail('Money has been recorded on this tenancy, so it cannot be deleted. Record that the tenant has left instead.');
    DB.tx(() => {
      for (const t of ['terms', 'charges']) DB.run(`DELETE FROM ${t} WHERE lease_id=?`, l.id);
      DB.run("DELETE FROM photos WHERE kind='lease' AND ref=?", l.id); DB.run('UPDATE jobs SET lease_id=NULL WHERE lease_id=?', l.id); DB.run('DELETE FROM leases WHERE id=?', l.id);
      if (!DB.val('SELECT COUNT(*) FROM leases WHERE tenant_id=?', l.tenant_id)) DB.run('DELETE FROM tenants WHERE id=?', l.tenant_id);
      Core.log('Tenancy deleted', `${l.name}, ${l.unit}`);
    });
  },

  // ---------- money in ----------
  splitPay: (b, amount) => Math.max(0, Math.min(Math.max(0, b.billsOwed), amount - b.rentOwed)), // rent is settled before bills
  pay(o) { // {lease_id, date, amount, bills, method, ref, note}
    Core.need('collect'); const l = Core.lease(o.lease_id), bills = o.bills || 0; okDate(o.date, 'Date');
    if (!(o.amount > 0)) fail('Enter the amount received.'); if (o.date > today()) fail('The date is in the future.');
    if (bills > o.amount) fail('The part for bills is more than the amount received.');
    if (bills > Math.max(0, l.b.billsOwed)) fail(l.b.billsOwed > 0 ? `Only ${money(l.b.billsOwed)} is owed for bills and other charges.` : 'Nothing is owed for bills. Put the whole amount to rent.');
    if (l.ended_on && l.state === 'past' && o.amount - bills > l.b.rentOwed) fail(`${l.name} has left and owes ${money(l.b.rentOwed)} in rent.`);
    return DB.tx(() => { const id = DB.ins('payments', { ts: now(), lease_id: l.id, date: o.date, amount: o.amount, bills, method: o.method, ref: o.ref || '', note: o.note || '', user_id: Core.uid() }); Core.log('Payment recorded', `${rno(id)}, ${l.name}, ${money(o.amount)}`); return id; });
  },
  refundRent(o) { // money given back to a tenant who paid ahead and left
    Core.need('tenancy'); const l = Core.lease(o.lease_id); okDate(o.date, 'Date'); if (!(o.amount > 0)) fail('Enter the amount.'); if (o.amount > l.b.ahead) fail(`Only ${money(l.b.ahead)} can be refunded.`);
    return DB.tx(() => { const id = DB.ins('payments', { ts: now(), lease_id: l.id, date: o.date, amount: -o.amount, bills: 0, method: o.method, ref: '', note: 'Rent refunded', user_id: Core.uid() }); Core.log('Rent refunded', `${l.name}, ${money(o.amount)}`); return id; });
  },
  voidPayment(id, reason) {
    Core.need('void'); if (!reason) fail('Give a reason.'); const p = DB.one('SELECT * FROM payments WHERE id=?', id); if (!p || p.void) fail('Already cancelled.');
    if (p.method === 'deposit') fail('This came from the deposit. Remove it under Deposit instead.'); if (p.method === 'offset') fail('This came from a repair. Remove the cost on the repair instead.');
    DB.tx(() => { DB.upd('payments', id, { void: 1, void_reason: reason }); Core.log('Payment cancelled', `${rno(id)}, ${money(p.amount)}. ${reason}`); });
  },
  addCharge(o) { // {lease_id, date, kind, amount, note}
    Core.need('tenancy'); const l = Core.lease(o.lease_id); okDate(o.date, 'Date'); if (!(o.amount > 0)) fail('Enter the amount.');
    const off = o.kind === 'waiver'; if (off && !o.note) fail('Say why rent is being taken off.');
    DB.tx(() => { DB.ins('charges', { lease_id: l.id, date: o.date, ledger: off || o.kind === 'opening' ? 'rent' : 'bills', kind: o.kind, amount: off ? -o.amount : o.amount, note: o.note || '', job_id: o.job_id || null, user_id: Core.uid() }); Core.log(CHARGE[o.kind], `${l.name}, ${money(o.amount)}${o.note ? `. ${o.note}` : ''}`); });
  },
  voidCharge(id) {
    Core.need('void'); const c = DB.one('SELECT * FROM charges WHERE id=?', id); if (!c || c.void) fail('Already removed.'); if (c.bill_id) fail('This is a share of a bill. Remove the bill instead.');
    DB.tx(() => { DB.upd('charges', id, { void: 1 }); Core.log('Charge removed', `${Core.lease(c.lease_id).name}, ${CHARGE[c.kind]}, ${money(c.amount)}`); });
  },
  deposit(o) { // {lease_id, date, type: in | refund | applied, amount, bills, method, note}
    Core.need(o.type === 'in' ? 'collect' : 'tenancy'); const l = Core.lease(o.lease_id); okDate(o.date, 'Date'); if (o.date > today()) fail('The date is in the future.'); if (!(o.amount > 0)) fail('Enter the amount.');
    if (o.type !== 'in' && o.amount > l.b.held) fail(`Only ${money(l.b.held)} of deposit is held.`);
    return DB.tx(() => {
      let pid = null;
      if (o.type === 'applied') {
        if (o.amount > l.b.owed) fail(`${l.name} owes ${money(l.b.owed)}. Do not take more than that.`);
        const bills = Core.splitPay(l.b, o.amount); pid = DB.ins('payments', { ts: now(), lease_id: l.id, date: o.date, amount: o.amount, bills, method: 'deposit', ref: '', note: o.note || '', user_id: Core.uid() });
      }
      const id = DB.ins('deposits', { ts: now(), lease_id: l.id, date: o.date, type: o.type, amount: o.amount, method: o.type === 'applied' ? '' : o.method, note: o.note || '', payment_id: pid, user_id: Core.uid() });
      Core.log({ in: 'Deposit received', refund: 'Deposit refunded', applied: 'Deposit used for money owed' }[o.type], `${l.name}, ${money(o.amount)}`); return id;
    });
  },
  voidDeposit(id) {
    Core.need('void'); const d = DB.one('SELECT * FROM deposits WHERE id=?', id); if (!d || d.void) fail('Already removed.');
    const l = Core.lease(d.lease_id); if (d.type === 'in' && l.b.held < d.amount) fail('Part of this deposit has already been used or refunded.');
    DB.tx(() => { DB.upd('deposits', id, { void: 1 }); if (d.payment_id) DB.upd('payments', d.payment_id, { void: 1, void_reason: 'Deposit entry removed' }); Core.log('Deposit entry removed', `${l.name}, ${money(d.amount)}`); });
  },
  // What one payment covered, as it stood when it was made.
  receipt(id) {
    const p = DB.one('SELECT p.*, u.name staff FROM payments p LEFT JOIN users u ON u.id=p.user_id WHERE p.id=?', id), l = Core.lease(p.lease_id);
    const upto = l.payments.filter(x => x.date < p.date || x.date === p.date && x.id < p.id), was = Core.balance({ ...l, payments: upto }, p.date), is = Core.balance({ ...l, payments: [...upto, p] }, p.date);
    const from = was.paidTo ? addDays(was.paidTo, 1) : l.start, rent = p.amount - p.bills;
    return { ...p, l, no: rno(p.id), rent, covers: !p.void && rent > 0 && is.paidTo && is.paidTo >= from && is.paidTo !== was.paidTo ? [from, is.paidTo] : null, paidTo: is.paidTo, owed: is.owed };
  },
  // Every charge and payment in order with a running balance.
  statement(l, to = today()) {
    const r = [];
    for (const p of Core.dueBy(l, to)) r.push({ d: p.due, o: 0, t: `Rent ${span(p.from, p.to)}`, c: p.amount, p: 0 });
    l.charges.filter(c => c.date <= to).forEach(c => r.push({ d: c.date, o: 1, t: `${CHARGE[c.kind]}${c.note ? `: ${c.note}` : ''}`, c: c.amount > 0 ? c.amount : 0, p: c.amount < 0 ? -c.amount : 0, charge: c }));
    l.payments.filter(p => p.date <= to).forEach(p => r.push({ d: p.date, o: 2, t: p.amount < 0 ? 'Rent refunded' : `${METHOD[p.method]}${p.ref ? ` ${p.ref}` : ''}`, c: p.amount < 0 ? -p.amount : 0, p: p.amount > 0 ? p.amount : 0, pay: p.id }));
    r.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.o - b.o); let bal = 0; r.forEach(x => { bal += x.c - x.p; x.bal = bal; }); return r;
  },

  // ---------- utility bills ----------
  // Splits an amount by weights to the exact pesewa.
  share(amount, weights) {
    const w = sum(weights, x => x); if (!(w > 0)) return weights.map(() => 0);
    const raw = weights.map(x => amount * x / w), out = raw.map(Math.floor); let left = amount - sum(out, x => x);
    raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, left).forEach(([, i]) => out[i]++); return out;
  },
  lastReading: (lid, kind) => DB.val("SELECT c.reading FROM charges c JOIN bills b ON b.id=c.bill_id WHERE c.lease_id=? AND b.kind=? AND c.void=0 AND c.reading IS NOT NULL ORDER BY b.to_d DESC, c.id DESC LIMIT 1", lid, kind),
  // tenants who were in the property during the bill's dates
  billTenants: (pid, from, to) => Core.book().list.filter(l => l.property_id === pid && l.start <= to && (!l.ended_on || l.ended_on >= (from || to))),
  addBill({ on = today(), ...o }, shares) { // shares: [{lease_id, amount, reading}]; tenants owe their share from the day it is entered
    Core.need('bills'); if (!DB.val('SELECT COUNT(*) FROM properties WHERE id=? AND active=1', o.property_id)) fail('Choose a property.'); if (!o.kind) fail('Choose the kind of bill.');
    if (o.from_d) okDate(o.from_d, 'From'); okDate(o.to_d, 'To'); if (o.from_d && o.from_d > o.to_d) fail('The bill\'s dates are the wrong way round.'); if (!(o.amount > 0)) fail('Enter the bill amount.');
    if (o.due) okDate(o.due, 'Pay by'); if (o.paid_on) { okDate(o.paid_on, 'Paid on'); if (o.paid_on > today()) fail('The paid date is in the future.'); }
    if (sum(shares, s => s.amount) > o.amount) fail('The tenants\' shares add up to more than the bill.');
    return DB.tx(() => {
      const id = DB.ins('bills', { ...o, user_id: Core.uid() });
      shares.filter(s => s.amount > 0 || s.reading != null).forEach(s => DB.ins('charges', { lease_id: s.lease_id, date: on, ledger: 'bills', kind: 'utility', amount: s.amount, note: `${o.kind} ${o.from_d ? span(o.from_d, o.to_d) : `to ${short(o.to_d)}`}`, bill_id: id, reading: s.reading ?? null, user_id: Core.uid() }));
      Core.log('Bill added', `${o.kind}, ${DB.val('SELECT name FROM properties WHERE id=?', o.property_id)}, ${money(o.amount)}`); return id;
    });
  },
  payBill(id, { paid_on, method, ref }) {
    Core.need('bills'); okDate(paid_on, 'Paid on'); if (paid_on > today()) fail('The date is in the future.');
    DB.tx(() => { DB.upd('bills', id, { paid_on, method, ref: ref || '' }); Core.log('Bill paid', `${DB.val('SELECT kind FROM bills WHERE id=?', id)}, ${money(DB.val('SELECT amount FROM bills WHERE id=?', id))}`); });
  },
  voidBill(id) { Core.need('void'); const b = DB.one('SELECT * FROM bills WHERE id=?', id); DB.tx(() => { DB.upd('bills', id, { void: 1 }); DB.run('UPDATE charges SET void=1 WHERE bill_id=?', id); Core.log('Bill removed', `${b.kind}, ${money(b.amount)}`); }); },
  bills: () => DB.q(`SELECT b.*, p.name property, COALESCE((SELECT SUM(amount) FROM charges c WHERE c.bill_id=b.id AND c.void=0),0) shared FROM bills b JOIN properties p ON p.id=b.property_id WHERE b.void=0 ORDER BY b.to_d DESC, b.id DESC`),

  // ---------- repairs and expenses ----------
  jobs: () => DB.q(`SELECT j.*, p.name property, u.name unit, COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.job_id=j.id AND e.void=0),0) cost, (SELECT t.name FROM leases l JOIN tenants t ON t.id=l.tenant_id WHERE l.id=j.lease_id) tenant FROM jobs j JOIN properties p ON p.id=j.property_id LEFT JOIN units u ON u.id=j.unit_id ORDER BY CASE j.status WHEN 'done' THEN 2 WHEN 'cancelled' THEN 3 ELSE 0 END, j.urgent DESC, j.reported DESC, j.id DESC`),
  saveJob(id, o) {
    Core.need('repairs'); if (!o.title) fail('Say what needs fixing.'); if (!o.property_id) fail('Choose where the repair is.'); okDate(o.reported, 'Reported on'); if (o.reported > today()) fail('The date is in the future.');
    return DB.tx(() => {
      if (!o.unit_id) o.lease_id = null; else if (!id) o.lease_id = Core.book().live.find(l => l.unit_id === o.unit_id && l.state === 'live')?.id || null;
      if (id) DB.upd('jobs', id, o); else id = DB.ins('jobs', { ...o, status: 'open', user_id: Core.uid() }); Core.log('Repair saved', o.title); return id;
    });
  },
  jobStatus(id, status, done_on) { Core.need('repairs'); if (status === 'done') { okDate(done_on, 'Finished on'); if (done_on > today()) fail('The date is in the future.'); } DB.tx(() => { DB.upd('jobs', id, { status, done_on: status === 'done' ? done_on : null }); Core.log({ open: 'Repair reopened', doing: 'Repair started', done: 'Repair finished', cancelled: 'Repair cancelled' }[status], DB.val('SELECT title FROM jobs WHERE id=?', id)); }); },
  // who: 'landlord' pays; 'recharge' landlord pays and the tenant owes it; 'tenant' paid it and it counts as rent
  jobCost(id, { date, amount, method, note, who }) {
    Core.need('spend'); const j = DB.one('SELECT * FROM jobs WHERE id=?', id); okDate(date, 'Date'); if (date > today()) fail('The date is in the future.'); if (!(amount > 0)) fail('Enter the cost.');
    if (who !== 'landlord' && !j.lease_id) fail('No tenant is linked to this repair.');
    DB.tx(() => {
      DB.ins('expenses', { property_id: j.property_id, unit_id: j.unit_id, job_id: id, date, category: 'Repairs', amount, method: who === 'tenant' ? 'offset' : method, note: note || j.title, user_id: Core.uid() });
      if (who === 'recharge') Core.chargeRepair(j, amount, date);
      if (who === 'tenant') DB.ins('payments', { ts: now(), lease_id: j.lease_id, date, amount, bills: 0, method: 'offset', ref: '', note: j.title, user_id: Core.uid() });
      Core.log('Repair cost', `${j.title}, ${money(amount)}`);
    });
  },
  chargeRepair: (j, amount, date) => DB.ins('charges', { lease_id: j.lease_id, date, ledger: 'bills', kind: 'repair', amount, note: j.title, job_id: j.id, user_id: Core.uid() }),
  addExpense(o) { Core.need('spend'); okDate(o.date, 'Date'); if (o.date > today()) fail('The date is in the future.'); if (!o.category) fail('Choose what it was for.'); if (!(o.amount > 0)) fail('Enter the amount.'); return DB.tx(() => { const id = DB.ins('expenses', { ...o, user_id: Core.uid() }); Core.log('Expense added', `${o.category}, ${money(o.amount)}`); return id; }); },
  voidExpense(id) { // anything the cost put on a tenant's account goes with it
    Core.need('void'); const e = DB.one('SELECT * FROM expenses WHERE id=?', id); if (!e || e.void) fail('Already removed.');
    const j = e.job_id && DB.one('SELECT * FROM jobs WHERE id=?', e.job_id);
    DB.tx(() => {
      DB.upd('expenses', id, { void: 1 });
      const c = j && DB.one("SELECT id FROM charges WHERE job_id=? AND kind='repair' AND amount=? AND date=? AND void=0 ORDER BY id DESC", j.id, e.amount, e.date); if (c) DB.upd('charges', c.id, { void: 1 });
      const p = j && e.method === 'offset' && DB.one("SELECT id FROM payments WHERE lease_id=? AND method='offset' AND amount=? AND date=? AND void=0 ORDER BY id DESC", j.lease_id, e.amount, e.date); if (p) DB.upd('payments', p.id, { void: 1, void_reason: 'Repair cost removed' });
      Core.log('Expense removed', `${e.category}, ${money(e.amount)}`);
    });
  },

  // ---------- profit ----------
  // cash: money received and paid out in the dates. earned: rent for the days in the dates, whether or not it was paid.
  profit(a, b, basis = 'cash') {
    const R = new Map(), blank = p => ({ id: p.id, name: p.name, fee_pct: p.fee || 0, rent: 0, bills: 0, res: 0, com: 0, income: 0, costs: {}, cost: 0, fee: 0, net: 0 });
    DB.q('SELECT * FROM properties ORDER BY name COLLATE NOCASE').forEach(p => R.set(p.id, blank(p)));
    const general = blank({ id: 0, name: 'Not tied to a property' }), at = id => R.get(id) || general, spend = (r, k, v) => { r.costs[k] = (r.costs[k] || 0) + v; r.cost += v; };
    for (const l of Core.book().list) {
      const r = at(l.property_id);
      if (basis === 'cash') l.payments.filter(p => p.date >= a && p.date <= b).forEach(p => { const x = p.amount - p.bills; r.rent += x; r[l.purpose === 'com' ? 'com' : 'res'] += x; r.bills += p.bills; });
      else {
        let x = 0;
        for (const p of Core.periods(l)) {
          if (p.from > b) break; if (p.to < a) continue;
          for (let k = 0; ; k++) { // one month at a time, then the days that fall inside the dates
            const s = p.month(k), full = addDays(p.month(k + 1), -1), e = minD(full, p.to); if (s > p.to) break;
            const lo = maxD(s, a), hi = minD(e, b); if (lo <= hi) x += p.rent * (between(lo, hi) + 1) / (between(s, full) + 1);
          }
        }
        r.rent += Math.round(x);
        l.charges.filter(c => c.date >= a && c.date <= b && c.kind !== 'opening').forEach(c => { if (c.ledger === 'rent') r.rent += c.amount; else r.bills += c.amount; });
      }
    }
    DB.q('SELECT * FROM expenses WHERE void=0 AND date>=? AND date<=?', a, b).forEach(e => spend(at(e.property_id), e.category, e.amount));
    DB.q(`SELECT * FROM bills WHERE void=0 AND ${basis === 'cash' ? 'paid_on' : 'to_d'}>=? AND ${basis === 'cash' ? 'paid_on' : 'to_d'}<=?`, a, b).forEach(x => spend(at(x.property_id), x.kind, x.amount));
    const out = [...R.values(), general]; out.forEach(r => { r.income = r.rent + r.bills; r.fee = Math.round(Math.max(0, r.rent) * r.fee_pct / 100); r.net = r.income - r.cost - r.fee; });
    return out.filter(r => r.income || r.cost || DB.val('SELECT COUNT(*) FROM properties WHERE id=? AND active=1', r.id));
  },
  // rent due inside the dates, for "collected against due"
  dueIn: (a, b) => sum(Core.book().list, l => { let x = 0; for (const p of Core.periods(l)) { if (p.due > b) break; if (p.due >= a) x += p.amount; } return x; }),
  collectedIn: (a, b, f = p => p.amount) => sum(Core.book().list, l => sum(l.payments.filter(p => p.date >= a && p.date <= b), f)),
  todo() {
    const B = Core.book(), warn = +Core.get('end_warn', '60'), late = +Core.get('grace', '7');
    return {
      owing: B.list.filter(l => l.b.owed > 0), overdue: B.list.filter(l => l.b.owed > 0 && l.b.late > late),
      ending: B.live.filter(l => l.state === 'live' && !l.ended_on && daysTo(l.end) <= warn), refund: B.list.filter(l => l.state === 'past' && (l.b.ahead > 0 || l.b.held > 0)),
      bills: Core.bills().filter(b => !b.paid_on), jobs: Core.jobs().filter(j => j.status === 'open' || j.status === 'doing'), vacant: Core.vacant(), viewings: Core.enquiries().filter(e => e.view_on && e.view_on <= today())
    };
  },

  // ---------- photos ----------
  photos: (kind, ref) => DB.q('SELECT id, ts FROM photos WHERE kind=? AND ref=? ORDER BY id', kind, ref),
  photo: id => DB.val('SELECT data FROM photos WHERE id=?', id),
  addPhoto(kind, ref, data) { if (DB.val('SELECT COUNT(*) FROM photos WHERE kind=? AND ref=?', kind, ref) >= 8) fail('Up to 8 photos can be kept here.'); return DB.ins('photos', { kind, ref, ts: now(), data }); },

  // ---------- backup ----------
  dump(withPhotos = true) {
    const o = { app: 'RentWise', version: SCHEMA_VERSION, made: now(), business: Core.get('business'), tables: {} };
    for (const t of TABLES) {
      if (t === 'photos' && !withPhotos) continue; const all = [], n = t === 'photos' ? 5 : 3000; let last = 0, r;
      while ((r = DB.q(`SELECT * FROM ${t} WHERE id>? ORDER BY id LIMIT ${n}`, last)).length) { for (const x of r) all.push(x); last = r[r.length - 1].id; } o.tables[t] = all;
    }
    return JSON.stringify(o);
  },
  restore(text) {
    let o; try { o = JSON.parse(text); } catch (e) { fail('This is not a RentWise backup file.'); }
    if (o.app !== 'RentWise' || !o.tables || !Array.isArray(o.tables.users) || !o.tables.users.length) fail('This is not a RentWise backup file.');
    if (o.version > SCHEMA_VERSION) fail('This backup is from a newer version. Update the app first.');
    DB.tx(() => { for (const t of TABLES) { if (t === 'photos' && !o.tables.photos) continue; DB.run(`DELETE FROM ${t}`); for (const r of o.tables[t] || []) { if (!Object.keys(r).every(k => /^[a-z_0-9]+$/.test(k))) fail('The backup file is damaged.'); DB.ins(t, r); } } });
  },
  clearRecords() { // leaves staff and settings
    Core.need('*'); DB.tx(() => { TABLES.filter(t => !['settings', 'users'].includes(t)).forEach(t => DB.run(`DELETE FROM ${t}`)); Core.set('practice', '0'); Core.log('Practice records cleared'); });
  }
};
const rno = id => 'RW-' + String(id).padStart(4, '0');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = s => { const [, m, d] = ymd(s); return `${d} ${MON[m - 1]}`; };
const niceDate = s => { if (!s) return ''; const [y, m, d] = ymd(s.slice(0, 10)); return `${d} ${MON[m - 1]} ${y}`; };
const span = (a, b) => { // whole calendar months read as months
  if (a.endsWith('-01') && b === monthEnd(b)) { const x = `${MON[+a.slice(5, 7) - 1]}`, y = `${MON[+b.slice(5, 7) - 1]} ${b.slice(0, 4)}`; return a.slice(0, 7) === b.slice(0, 7) ? y : `${x}${a.slice(0, 4) === b.slice(0, 4) ? '' : ' ' + a.slice(0, 4)} to ${y}`; }
  return `${a.slice(0, 4) === b.slice(0, 4) ? short(a) : niceDate(a)} to ${niceDate(b)}`;
};
