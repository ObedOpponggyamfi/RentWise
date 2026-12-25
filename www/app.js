'use strict';
/* Screens. Each view returns HTML; buttons carry data-a (action) and data-v (value). */
const VERSION = '1.1.0', WEBAPP = !!window.WEB, HERE = WEBAPP ? 'in this browser' : 'on this phone';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z', tenants: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.3 3.3 0 0 1 0 6.3M18 14.4c2.200.8 3.500 2.900 3.500 5.600', props: 'M4 21V5l8-2v18M12 8l8 2v11M2 21h20M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2',
  repairs: 'M14.500 6.500a4 4 0 0 1 5-1l-2.700 2.700 1 2 2 .3 1.200-2.200a4 4 0 0 1-5.500 4.700L8 20.500a2.100 2.100 0 0 1-3-3l7.500-7.500a4 4 0 0 1 2-3.500z', more: 'M4 7h16M4 12h16M4 17h16', back: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14',
  door: 'M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18M14.500 12v.5', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', next: 'M9 5l7 7-7 7', edit: 'M4 20l1-4L16 5l3 3L8 19z', alert: 'M12 5v8M12 18v.5', phone: 'M6 3h3l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const btn = (a, t, { v = '', c = '', icon = '' } = {}) => `<button class="btn ${c}" data-a="${a}" data-v="${h(v)}">${icon ? ic(icon) : ''}${h(t)}</button>`;
const item = (a, v, t, s = '', right = '') => `<button data-a="${a}" data-v="${h(v)}"><div class="g"><div class="b">${t}</div>${s ? `<div>${s}</div>` : ''}</div>${right ? `<div class="r">${right}</div>` : ''}</button>`;
const link = (v, t, s) => item('go', v, t, s, ic('next')), tool = (a, t, v = '', i = 'plus') => `<button class="ib" data-a="${a}" data-v="${h(v)}" aria-label="${t}">${ic(i)}</button>`;
const empty = (t, s, b = '') => `<div class="empty"><b>${t}</b>${s}${b}</div>`, kv = (k, v, c = '') => v === '' || v == null ? '' : `<div class="kv ${c}"><span>${k}</span><b>${v}</b></div>`;
const chips = (a, opts, on) => `<div class="chips">${opts.map(([v, t]) => `<button class="chip ${String(v) === String(on) ? 'on' : ''}" data-a="${a}" data-v="${h(v)}">${h(t)}</button>`).join('')}</div>`;
const tag = (t, c = '') => `<span class="tag ${c}">${t}</span>`, cap = s => s[0].toUpperCase() + s.slice(1);
const mini = l => `<div class="mini" aria-hidden="true">${Core.strip(l, 4, 1).map(c => `<i class="cellb ${c.s}"></i>`).join('')}</div>`;
const card = l => `<div class="card" role="img" aria-label="Rent for the last 9 months and the next 2">${Core.strip(l, 8, 3).map(c => `<div class="${c.now ? 'now' : ''}"><i class="cellb ${c.s}"></i>${MON[+c.a.slice(5, 7) - 1]}</div>`).join('')}</div>`;
const endTag = l => { if (l.ended_on) return l.state === 'past' ? tag('Left') : tag(`Leaving ${short(l.ended_on)}`, 'amber'); if (l.state === 'future') return tag(`Starts ${short(l.start)}`); const n = daysTo(l.end); return n < 0 ? tag('Agreement ended', 'red') : n <= +Core.get('end_warn', '60') ? tag(n ? `Ends in ${plural(n, 'day')}` : 'Ends today', 'amber') : ''; };
const owedText = l => l.b.owed > 0 ? `<div class="b red">${money(l.b.owed)}</div>${l.b.late ? `<div>${plural(l.b.late, 'day')}</div>` : '<div>due today</div>'}` : l.b.credit ? `<div class="b">Paid up</div><div>to ${short(l.b.paidTo || today())}</div>` : l.state === 'future' ? '' : '<div class="b">Paid up</div>';
const PCH = [['month', 'This month'], ['last', 'Last month'], ['year', 'This year'], ['lasty', 'Last year'], ['12', 'Last 12 months'], ['pick', 'Choose dates']];
const period = c => { const t = today(), m = monthStart(t), y = t.slice(0, 4); switch (c.k) { case 'last': return [addMonths(m, -1), addDays(m, -1)]; case 'year': return [`${y}-01-01`, `${y}-12-31`]; case 'lasty': return [`${y - 1}-01-01`, `${y - 1}-12-31`]; case '12': return [addMonths(m, -11), monthEnd(t)]; case 'pick': return [c.from || m, c.to || t]; default: return [m, monthEnd(t)]; } };
const EXP = ['Repairs', 'Cleaning', 'Security', 'Caretaker', 'Property rate', 'Ground rent', 'Rent tax', 'Insurance', 'Legal and agent fees', 'Loan or mortgage', 'Transport', 'Other'];
const BILLS = ['Electricity', 'Water', 'Waste collection', 'Security', 'Internet', 'Generator fuel'], CATS = ['Plumbing', 'Electrical', 'Roof', 'Doors and locks', 'Painting', 'Drainage', 'Appliance', 'Other'];
const KINDS = ['Single room', 'Chamber and hall', 'One bedroom', 'Two bedrooms', 'Three bedrooms', 'Whole house', 'Shop', 'Office', 'Store room'];
const JOB = { open: 'Not started', doing: 'In progress', done: 'Finished', cancelled: 'Cancelled' };
const fname = (t, x) => `${t} ${today()}.${x}`.replace(/[^\w .-]/g, '');

const App = {
  stack: [{ v: 'home' }], sheets: [], locked: true, pin: '',
  get cur() { return App.stack[App.stack.length - 1]; },
  toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(App.tt); App.tt = setTimeout(() => e.classList.remove('on'), 3400); },
  go(v, p) { App.stack.push({ v, p }); App.render(); },
  tab(v, x = {}) { App.stack = v === 'home' ? [{ v }] : [{ v: 'home' }, { v, ...x }]; App.render(); },
  back() { // also called by the Android back button
    if (App.sheets.length) { App.close(); return true; }
    if (App.locked || App.stack.length < 2) return false;
    App.stack.pop(); App.render(true); return true;
  },
  render(keep) {
    const c = App.cur, m0 = $('main'), y = keep && m0 ? (c.y || 0) : 0; let r;
    try { r = Views[c.v].f(c); } catch (e) { if (App.stack.length > 1) { App.stack.pop(); App.toast(e.message); return App.render(); } throw e; }
    const tabs = [['home', 'Home'], ['tenants', 'Tenants'], ['props', 'Properties'], ['repairs', 'Repairs'], ['more', 'More']], under = (App.stack[1] || App.stack[0]).v, root = tabs.some(t => t[0] === under) ? under : 'home';
    $('#app').innerHTML = `<header>${tabs.some(t => t[0] === c.v) ? '' : App.stack.length > 1 ? `<button class="ib" data-a="back" aria-label="Back">${ic('back')}</button>` : ''}<h1>${h(r.title)}</h1>${r.tools || ''}${App.stack.length === 1 ? tool('lock', 'Lock', '', 'lock') : ''}</header><main>${r.body}</main>
      <nav>${tabs.map(([v, t]) => `<button data-a="tab" data-v="${v}" class="${root === v ? 'on' : ''}" ${root === v ? 'aria-current="page"' : ''}>${ic(v)}${t}</button>`).join('')}</nav>`;
    const m = $('main'); m.scrollTop = y; $$('.chips', m).forEach(x => { const o = $('.chip.on', x); if (o) x.scrollLeft = o.offsetLeft - x.offsetLeft - 60; }); m.onscroll = () => { c.y = m.scrollTop; }; App.pics();
  },
  refresh() { App.render(true); },
  pics() { $$('img[data-pic]').forEach(i => { if (!i.src) i.src = Core.photo(+i.dataset.pic) || ''; }); },
  // ---- sheets ----
  open(s) { document.activeElement?.blur?.(); const e = document.createElement('div'); e.className = 'sheet'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', s.title); s.el = e; App.sheets.push(s); $('#sheets').append(e); App.paint(s); return s; },
  paint(s) { const y = $('main', s.el)?.scrollTop || 0; s.el.innerHTML = `<header><button class="ib" data-a="close" aria-label="Close">${ic('x')}</button><h1>${h(s.title)}</h1>${s.tools || ''}</header><main><div class="er"></div>${s.body()}</main>${s.foot ? `<footer>${s.foot()}</footer>` : ''}`; $('main', s.el).scrollTop = y; s.live?.(s.el); App.pics(); },
  get sheet() { return App.sheets[App.sheets.length - 1]; },
  drop(s) { const i = App.sheets.indexOf(s); if (i >= 0) { App.sheets.splice(i, 1); s.el.remove(); } },
  close() { const s = App.sheets.pop(); if (s) { s.onclose?.(); s.el.remove(); } },
  closeAll() { while (App.sheets.length) App.close(); },
  error(m) { const s = App.sheet, e = s && $('.er', s.el); if (e) { e.innerHTML = `<div class="err" role="alert">${h(m)}</div>`; $('main', s.el).scrollTop = 0; } else App.toast(m); },
  // fields: [name, label, type, {v, opts, hint, half}]
  field([n, l, t = 'text', o = {}]) {
    const at = `name="${n}"`, v = o.v ?? '';
    if (t === 'html') return l;
    if (t === 'check') return `<label class="ck"><input type="checkbox" ${at} ${v ? 'checked' : ''}><span>${h(l)}</span></label>`;
    if (t === 'combo') { const os = [...o.opts]; if (v && !os.includes(v)) os.unshift(v); return `<label class="f"><span>${h(l)}</span><select ${at} data-i="combo"><option value="">Choose</option>${os.map(x => `<option ${x === v ? 'selected' : ''}>${h(x)}</option>`).join('')}<option value="__other">Something else (type it)</option></select><input name="${n}__o" aria-label="${h(l)}, something else" placeholder="Type it here" autocomplete="off" hidden style="margin-top:8px"></label>`; }
    const inp = t === 'select' ? `<select ${at}>${o.opts.map(([a, b]) => `<option value="${h(a)}" ${String(a) === String(v) ? 'selected' : ''}>${h(b)}</option>`).join('')}</select>`
      : t === 'area' ? `<textarea ${at} rows="${o.rows || 3}">${h(v)}</textarea>`
        : `<input ${at} value="${h(t === 'money' && v !== '' ? (v / 100).toFixed(2) : v)}" type="${{ date: 'date', pin: 'password', tel: 'tel' }[t] || 'text'}" ${t === 'money' || t === 'num' ? 'inputmode="decimal"' : t === 'int' || t === 'pin' ? 'inputmode="numeric"' : ''} ${t === 'pin' ? 'maxlength="6"' : ''} autocomplete="off" placeholder="${h(o.ph || '')}">`;
    return `<label class="f" data-f="${n}"><span>${h(l)}</span>${inp}${o.hint ? `<small>${h(o.hint)}</small>` : ''}</label>`;
  },
  fields(fs) { let o = '', two = false; for (const f of fs) { const half = f[3]?.half; if (half && !two) { o += '<div class="two">'; two = true; } if (!half && two) { o += '</div>'; two = false; } o += App.field(f); } return o + (two ? '</div>' : ''); },
  read(el, fs) {
    const o = {};
    for (const [n, l, t = 'text'] of fs) {
      if (t === 'html') continue; const i = $(`[name="${n}"]`, el); if (!i) continue; const v = i.type === 'checkbox' ? i.checked : i.value === '__other' ? $(`[name="${n}__o"]`, el).value.trim() : i.value.trim();
      if (t === 'money') { if (v !== '' && !/^\d[\d, ]*(\.\d{0,2})?$/.test(v)) fail(`${l}: enter an amount such as 1200 or 1200.50.`); o[n] = v === '' ? null : toP(v); }
      else if (t === 'num') { if (v !== '' && !/^\d+(\.\d+)?$/.test(v)) fail(`${l}: enter a number.`); o[n] = v === '' ? null : +v; }
      else if (t === 'int') { if (v !== '' && !/^\d+$/.test(v)) fail(`${l}: enter a whole number.`); o[n] = v === '' ? null : parseInt(v, 10); }
      else o[n] = v;
    }
    return o;
  },
  form(title, fs, save, { ok = 'Save', pre = '', extra = '', tools, live } = {}) {
    return App.open({ title, tools, live, body: () => pre + App.fields(fs) + extra, foot: () => btn('submit', ok, { c: 'full' }), submit: async s => { const r = await save(App.read(s.el, fs), s); if (r === false) return; App.drop(s); if (typeof r === 'string') App.toast(r); if (!App.locked) App.refresh(); } });
  },
  confirm: (t, m, ok, f, danger) => App.open({ title: t, body: () => `<p>${m}</p>`, foot: () => btn('submit', ok, { c: 'full ' + (danger ? 'danger' : '') }), submit: async s => { const r = await f(); App.drop(s); if (typeof r === 'string') App.toast(r); if (!App.locked) App.refresh(); } }),
  onSaved(ok) { if (ok && App.saving) App.saving(); App.toast(ok ? 'File saved' : 'File not saved'); App.saving = null; },

  // ---- start ----
  start() {
    try { Core.init(); } catch (e) { $('#app').innerHTML = `<div class="wizard"><h1>The records could not be opened</h1><p>${h(e.message)}</p></div>`; return; }
    if (!DB.val('SELECT COUNT(*) FROM users')) return App.welcome(); App.lock();
  },
  welcome() { App.locked = true; $('#app').innerHTML = `<div class="wizard"><h1>Set up RentWise</h1><p>These details appear on receipts and reports. You can change them later.</p><div class="er"></div>${App.fields(App.W)}${btn('setup', 'Start', { c: 'full' })}<div style="height:12px"></div>${btn('restoreFile', 'Restore from a backup', { c: 'alt full' })}</div>`; },
  W: [['business', 'Name on receipts', 'text', { hint: 'Your business name, or your own name' }], ['phone', 'Phone', 'tel', { half: 1 }], ['address', 'Location', 'text', { half: 1 }], ['name', 'Your name'], ['pin', 'Choose a PIN', 'pin', { half: 1, hint: '4 to 6 digits' }], ['pin2', 'Repeat the PIN', 'pin', { half: 1 }]],
  lock() {
    App.locked = true; Core.user = null; App.closeAll(); App.pin = '';
    const us = DB.q("SELECT id, name FROM users WHERE active=1 ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'manager' THEN 1 ELSE 2 END, name"); if (!us.some(u => u.id === App.uid)) App.uid = us[0].id;
    $('#app').innerHTML = `<div class="lock"><h1>${h(Core.get('business'))}</h1>${chips('who', us.map(u => [u.id, u.name]), App.uid)}<div class="dots" aria-hidden="true"></div><div class="pin" role="alert"></div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-a="key" data-v="${n}">${n}</button>`).join('')}<button class="t" data-a="key" data-v="del">Delete</button><button data-a="key" data-v="0">0</button><button class="t go" data-a="key" data-v="ok">Sign in</button></div><button data-a="forgot" style="margin:16px auto 0;padding:12px;color:#C3D8D1">Forgot the owner PIN?</button></div>`; App.dots();
  },
  dots(m = '') { $('.dots').innerHTML = Array.from({ length: Math.max(4, App.pin.length) }, (_, i) => `<i class="${i < App.pin.length ? 'on' : ''}"></i>`).join(''); $('.pin').textContent = m; },
  enter() {
    App.locked = false; App.stack = [{ v: 'home' }]; App.render(); const n = `auto-${today()}.json`;
    setTimeout(() => { try { if (!JSON.parse(NB.backupList()).includes(n)) chk(NB.backupWrite(n, Core.dump(false))); } catch (e) { App.toast('The daily copy failed: ' + e.message); } }, 800);
  },
  // shrink a photo so records stay small
  async shrink(file, max = 1400) {
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => fail('That file is not a picture.')), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); let q = .75, d; do { d = c.toDataURL('image/jpeg', q); q -= .15; } while (d.length > 9e5 && q > .2); return d;
  }
};

// ---------- pieces ----------
const street = () => {
  const P = Core.properties(), U = Core.units(), n = { paid: 0, owed: 0, none: 0 };
  const blocks = P.map(p => { const u = U.filter(x => x.property_id === p.id), c = Math.max(2, Math.min(6, Math.ceil(Math.sqrt(u.length * 1.3)))); return `<div class="block"><div class="roof"></div><div class="wall" style="--c:${c}">${u.map((x, i) => { const s = !x.lease ? 'none' : x.lease.b.owed > 0 ? 'owed' : 'paid'; n[s]++; return `<button class="win ${s}" data-a="unit" data-v="${x.id}" aria-label="${h(x.name)}, ${s === 'none' ? 'vacant' : h(x.lease.name) + (s === 'owed' ? ', owes ' + money(x.lease.b.owed) : ', paid up')}">${s === 'owed' ? ic('alert') : h((x.name.match(/\d+\w?$/) || [x.name.slice(0, 2)])[0])}</button>`; }).join('')}</div><div class="wall door"></div><button class="names" data-a="go" data-v="prop|${p.id}">${h(p.name)}</button></div>`; }).join('');
  return { html: `<div class="blocks">${blocks}</div><div class="key"><span><i style="background:var(--sun)"></i>${n.paid} paid up</span><span><i style="background:#F47A5E"></i>${n.owed} owing</span><span><i style="background:var(--g3);border:1.5px solid #4A8476"></i>${n.none} vacant</span></div>`, n };
};
const leaseRow = l => item('go', 'lease|' + l.id, h(l.name), `${h(l.unit)}, ${h(l.property)}</div>${l.state === 'past' ? '' : mini(l)}${endTag(l) ? `<div style="margin-top:6px">${endTag(l)}</div>` : ''}<div hidden>`, owedText(l));
const jobRow = j => item('go', 'job|' + j.id, h(j.title), `${h([j.unit, j.property].filter(Boolean).join(', '))}. ${j.status === 'done' ? `Finished ${niceDate(j.done_on)}` : `Reported ${niceDate(j.reported)}`}`, j.urgent && (j.status === 'open' || j.status === 'doing') ? tag('Urgent', 'red') : j.cost ? money(j.cost) : j.status === 'doing' ? tag('In progress') : '');
const pics = (kind, ref) => `${(() => { const p = Core.photos(kind, ref); return p.length ? `<div class="pics">${p.map(x => `<button data-a="pic" data-v="${x.id}" aria-label="Photo from ${niceDate(x.ts)}"><img data-pic="${x.id}" alt=""></button>`).join('')}</div>` : ''; })()}<div class="btns">${btn('shoot', 'Take photo', { v: `${kind}|${ref}`, c: 'alt' })}${btn('choose', 'Choose picture', { v: `${kind}|${ref}`, c: 'alt' })}</div>`;
const months12 = () => [addMonths(monthStart(today()), -11), monthEnd(today())];

const FEATS = ['Own toilet and bath', 'Shared toilet and bath', 'Own kitchen', 'Water', 'Own electricity meter', 'Tiled floor', 'Wardrobe', 'Parking', 'Fence wall', 'Security', 'Air conditioner', 'Furnished'];
const roomRow = u => { const ph = Core.photos('unit', u.id)[0]; return item('go', 'unitv|' + u.id, h(u.name), `${h([u.kind, u.property].filter(Boolean).join(', '))}</div><div>${u.free_on ? `Free from ${niceDate(u.free_on)}` : u.since ? (u.days ? `Vacant ${plural(u.days, 'day')}` : 'Vacant from today') : 'Vacant'}${u.asked ? `, ${u.asked} interested` : ''}</div>${u.ready === 0 ? `<div style="margin-top:4px">${tag('Not ready', 'amber')}</div>` : ''}<div hidden>`, `<div class="b">${money(u.rent)}</div><div>a month</div>`).replace('><div class="g">', `>${ph ? `<img class="th" data-pic="${ph.id}" alt="">` : `<span class="th">${ic('door')}</span>`}<div class="g">`); };
const enqRow = (e, withUnit) => item('enquiry', e.id, h(e.name), [withUnit ? (e.unit ? `${h(e.unit)}, ${h(e.property)}` : 'Any room') : '', h(e.note)].filter(Boolean).join('. '), e.view_on ? `<div class="${e.view_on < today() ? 'red' : 'b'}">${e.view_on === today() ? 'Today' : short(e.view_on)}</div><div>viewing</div>` : '');

// ---------- views ----------
const Views = {
  home: { f() {
    const P = Core.properties(), own = Core.can('*');
    if (!P.length) return { title: Core.get('business'), body: empty('Add your first property', 'Then add its rooms, flats or shops, and the tenants in them.', own ? btn('editProp', 'Add a property') + btn('practice', 'Try it with made-up records', { c: 'alt' }) : '') };
    const [a, b] = period({ k: 'month' }), t = Core.todo(), s = street(), got = Core.collectedIn(a, b), due = Core.dueIn(a, b), owed = sum(t.owing, l => l.b.owed), lb = Core.get('last_backup');
    const N = [];
    if (t.overdue.length) N.push(['tab', 'tenants', `${plural(t.overdue.length, 'tenant')} overdue`, `${money(sum(t.overdue, l => l.b.owed))}, more than ${plural(+Core.get('grace', '7'), 'day')} late`, 'bad']);
    if (t.jobs.length) N.push(['tab', 'repairs', `${plural(t.jobs.length, 'repair')} to finish`, t.jobs.some(j => j.urgent) ? `${t.jobs.filter(j => j.urgent).length} urgent` : `Oldest reported ${niceDate(t.jobs.map(j => j.reported).sort()[0])}`]);
    if (t.ending.length) N.push(['go', 'agreements', `${plural(t.ending.length, 'agreement')} to renew`, t.ending.some(l => daysTo(l.end) < 0) ? `${t.ending.filter(l => daysTo(l.end) < 0).length} already ended` : `Next ends ${niceDate(t.ending.map(l => l.end).sort()[0])}`]);
    if (t.viewings.length) N.push(['go', 'vacant', `${plural(t.viewings.length, 'viewing')} ${t.viewings.some(e => e.view_on < today()) ? 'to follow up' : 'today'}`, h(t.viewings.map(e => e.name).slice(0, 3).join(', '))]);
    if (t.vacant.now.length) N.push(['go', 'vacant', plural(t.vacant.now.length, 'vacant room'), `${money(sum(t.vacant.now, u => u.rent))} a month not coming in`]);
    if (Core.can('bills') && t.bills.length) N.push(['go', 'bills', `${plural(t.bills.length, 'bill')} to pay`, money(sum(t.bills, x => x.amount))]);
    if (Core.can('tenancy') && t.refund.length) N.push(['go', 'lease|' + t.refund[0].id, `${h(t.refund[0].name)} is owed money back`, money(t.refund[0].b.ahead + t.refund[0].b.held)]);
    if (own && Core.get('practice') !== '1' && (!lb || daysTo(lb) < -7)) N.push(['go', 'backup', 'Save a backup', lb ? `Last saved ${niceDate(lb)}` : WEBAPP ? 'If the browser data is cleared, the records go with it' : 'If this phone is lost, the records go with it']);
    return { title: Core.get('business'), body: `<div class="street">${s.html}<div class="got"><div><div class="s">Received in ${MON[+a.slice(5, 7) - 1]}</div><div class="n">${money(got)}</div></div><div class="r"><div class="s">Rent due in ${MON[+a.slice(5, 7) - 1]}</div><div class="b">${money(due)}</div></div></div></div>
      ${Core.get('practice') === '1' ? `<div class="notice warn" style="margin-top:14px"><div class="g">These are made-up records for trying the app.</div>${own ? `<button class="b" data-a="clearPractice" style="min-height:44px;text-decoration:underline">Clear them</button>` : ''}</div>` : ''}
      <div class="btns">${btn('pickPay', 'Receive payment', { c: 'sun full' })}${btn('addJob', 'Report repair', { c: 'alt' })}${Core.can('bills') ? btn('addBill', 'Add bill', { c: 'alt' }) : btn('tab', 'See tenants', { c: 'alt', v: 'tenants' })}</div>
      ${N.length ? `<h2>To do</h2><div class="list">${N.map(n => item(n[0], n[1], n[4] ? `<span class="red">${n[2]}</span>` : n[2], n[3], ic('next'))).join('')}</div>` : ''}
      ${t.owing.length ? `<h2>Owing now, ${money(owed)}</h2><div class="list">${t.owing.sort((x, y) => y.b.owed - x.b.owed).slice(0, 5).map(leaseRow).join('')}</div>${t.owing.length > 5 ? btn('tab', `See all ${t.owing.length}`, { v: 'tenants', c: 'alt full' }) : ''}` : s.n.paid ? '<h2>Nobody owes you anything</h2>' : ''}` };
  } },
  tenants: { f(c) {
    c.k = c.k || (Core.todo().owing.length ? 'owing' : 'live');
    return { title: 'Tenants', tools: Core.can('tenancy') ? tool('newLease', 'New tenancy') : '', body: `<div class="search"><input data-i="tq" value="${h(c.q || '')}" placeholder="Search name, unit or phone" aria-label="Search tenants" autocomplete="off"></div>${chips('tk', [['owing', 'Owing'], ['live', 'All tenants'], ['ending', 'Ending soon'], ['past', 'Left']], c.k)}<div id="res">${Views.tenants.res(c)}</div>` };
  }, res(c) {
    const B = Core.book(), q = (c.q || '').toLowerCase().trim(); let L = q ? B.list : c.k === 'owing' ? Core.todo().owing.sort((x, y) => y.b.owed - x.b.owed) : c.k === 'ending' ? Core.todo().ending.sort((x, y) => x.end < y.end ? -1 : 1) : c.k === 'past' ? B.list.filter(l => l.state === 'past') : B.live;
    if (q) L = L.filter(l => q.split(/\s+/).every(w => `${l.name} ${l.unit} ${l.property} ${l.phone}`.toLowerCase().includes(w)));
    if (!L.length) return q ? empty('No match', 'Try part of the name, or the room number.') : c.k === 'owing' ? empty('Nobody owes you anything', '') : c.k === 'ending' ? empty('No agreements end soon', `This list shows those with ${plural(+Core.get('end_warn', '60'), 'day')} or less to run.`) : c.k === 'past' ? empty('No past tenants', '') : empty('No tenants yet', 'Add a tenancy to start keeping their rent.', Core.can('tenancy') ? btn('newLease', 'New tenancy') : '');
    return `${c.k === 'owing' && !q ? `<div class="kv big" style="border:0"><span>Total owed</span><span>${money(sum(L, l => l.b.owed))}</span></div>` : ''}<div class="list">${L.map(leaseRow).join('')}</div>`;
  } },
  lease: { f(c) {
    const l = Core.lease(c.p), b = l.b, t = l.term, last = l.terms[l.terms.length - 1], ten = DB.one('SELECT * FROM tenants WHERE id=?', l.tenant_id), can = Core.can('tenancy'), st = Core.statement(l).reverse(), n = c.n || 8, jobs = Core.jobs().filter(j => j.lease_id === l.id);
    const top = b.owed > 0 ? `<div class="muted">Owes${b.late ? `, ${plural(b.late, 'day')} late` : ''}</div><div class="n red">${money(b.owed)}</div>${b.rentOwed && b.billsOwed > 0 ? `<div class="muted">${money(b.rentOwed)} rent, ${money(b.billsOwed)} bills</div>` : b.billsOwed > 0 ? '<div class="muted">For bills and charges</div>' : ''}` : `<div class="muted">${l.state === 'future' ? 'Starts' : 'Rent'}</div><div class="n">${l.state === 'future' ? niceDate(l.start) : 'Paid up'}</div>`;
    return { title: l.name, tools: ten.phone ? tool('call', 'Call ' + h(l.name), l.id, 'phone') : '', body: `<div class="muted" style="margin-bottom:12px">${h(l.unit)}, ${h(l.property)} ${endTag(l)}</div>
      <div class="sum"><div>${top}</div><div class="r">${b.paidTo ? `<div class="muted small">Rent paid to</div><div class="b">${niceDate(b.paidTo)}</div>` : '<div class="muted small">No rent paid yet</div>'}${b.credit ? `<div class="small muted">${money(b.credit)} ahead</div>` : ''}</div></div>
      ${l.state === 'past' ? '' : card(l)}
      ${l.state === 'past' && b.ahead > 0 ? `<div class="notice warn"><div class="g">Rent was paid past the leaving date. ${money(b.ahead)} is owed back to ${h(l.name)}.</div></div>` : ''}${l.state === 'live' && !l.ended_on && l.end < today() ? `<div class="notice warn"><div class="g">The agreement ended on ${niceDate(l.end)}. Rent is still being charged until you renew it or record that the tenant has left.</div></div>` : ''}
      <div class="btns">${l.state !== 'past' || b.owed > 0 ? btn('pay', 'Receive payment', { v: l.id, c: 'sun full' }) : ''}${b.owed > 0 ? btn('remind', 'Send reminder', { v: l.id, c: 'alt' }) : ''}${l.state === 'past' && b.ahead > 0 && can ? btn('refund', 'Refund rent', { v: l.id, c: 'alt' }) : ''}${can && !l.ended_on ? btn('renew', 'Renew or change rent', { v: l.id, c: 'alt' }) : ''}</div>
      <h2>Account</h2>${st.length ? `<div class="list">${st.slice(0, n).map(x => { const amt = `<div class="b">${x.p ? '-' + cedis(x.p) : cedis(x.c)}</div><div>Balance ${cedis(x.bal)}</div>`, inner = [h(x.t), `${niceDate(x.d)}${x.pay ? `, ${rno(x.pay)}` : ''}`, amt]; return x.pay ? item('payment', x.pay, ...inner) : x.charge && !x.charge.bill_id && Core.can('void') ? item('chargeRow', x.charge.id, ...inner) : `<div><div class="g"><div class="b" style="font-weight:500">${inner[0]}</div><div>${inner[1]}</div></div><div class="r">${amt}</div></div>`; }).join('')}</div>${st.length > n ? btn('moreRows', 'Show older', { c: 'alt full' }) : ''}` : '<p class="muted">Nothing charged or paid yet.</p>'}
      <div class="btns">${can ? btn('addCharge', 'Add a charge', { v: l.id, c: 'alt' }) : ''}${btn('statement', 'Share statement', { v: l.id, c: 'alt' })}</div>
      <h2>Agreement</h2>${kv('Started', niceDate(l.start))}${kv('Current agreement', `${niceDate(t.start)} to ${niceDate(t.end)}`)}${last !== t ? kv('Next agreement', `${niceDate(last.start)} to ${niceDate(last.end)}, ${money(last.rent)} a month`) : ''}${kv('Rent', `${money(t.rent)} a month`)}${kv('Paid', FREQ[t.freq] + (t.freq > 1 ? `, ${money(t.rent * t.freq)}` : ''))}${l.terms.length > 1 ? kv('Rent before', l.terms.slice(0, l.terms.indexOf(t)).map(x => `${money(x.rent)} from ${niceDate(x.start)}`).join('<br>')) : ''}${kv('Rent card given', l.card_on ? niceDate(l.card_on) : 'Not recorded')}${kv('Rent Control number', h(l.reg_no) || 'Not recorded')}${kv('Leaving', l.ended_on ? `${niceDate(l.ended_on)}${l.end_reason ? `, ${h(l.end_reason)}` : ''}` : '')}
      <div class="btns">${btn('agreement', 'Agreement to sign', { v: l.id, c: 'alt' })}${can ? btn('papers', 'Rent card and papers', { v: l.id, c: 'alt' }) : ''}</div>
      <h2>Signed papers and photos</h2>${pics('lease', l.id)}
      <h2>Deposit</h2>${kv('Agreed', money(l.deposit))}${kv('Held now', money(b.held))}${DB.q('SELECT * FROM deposits WHERE lease_id=? AND void=0 ORDER BY id', l.id).map(d => { const w = { in: 'Received', refund: 'Refunded', applied: 'Used for money owed' }[d.type]; return Core.can('void') ? `<div class="list top">${item('depRow', d.id, w, niceDate(d.date) + (d.note ? `, ${h(d.note)}` : ''), money(d.amount))}</div>` : kv(`${w} ${niceDate(d.date)}`, money(d.amount)); }).join('')}<div class="btns">${l.state !== 'past' && b.held < l.deposit ? btn('depIn', 'Receive deposit', { v: l.id, c: 'alt' }) : ''}${b.held > 0 && can ? btn('depOut', 'Use or refund', { v: l.id, c: 'alt' }) : ''}</div>
      ${jobs.length ? `<h2>Repairs</h2><div class="list">${jobs.map(jobRow).join('')}</div>` : ''}
      <h2>Tenant</h2>${kv('Phone', h([ten.phone, ten.phone2].filter(Boolean).join(', ')))}${kv('Email', h(ten.email))}${kv(h(ten.id_type || 'ID number'), h(ten.id_no))}${kv('Work', h(ten.work))}${kv('Emergency contact', h([ten.kin, ten.kin_phone].filter(Boolean).join(', ')))}${kv('People living there', l.people)}${kv('Note', h(ten.note))}
      ${can ? `<div class="btns">${btn('editTenant', 'Edit details', { v: l.id, c: 'alt' })}</div><h2>Changes</h2><div class="list">${l.ended_on ? item('undoEnd', l.id, 'Undo leaving', 'The tenant is staying') : item('endLease', l.id, 'Tenant is leaving', 'Set the date and settle the account')}${Core.can('*') ? item('fixTerm', l.id, 'Correct the agreement', 'Fix a wrong date or rent') + item('delLease', l.id, '<span class="red">Delete this tenancy</span>', 'Only if it was added by mistake') : ''}</div>` : ''}` };
  } },
  props: { f() {
    const P = Core.properties(), U = Core.units(), [a, b] = period({ k: 'month' });
    return { title: 'Properties', tools: Core.can('*') ? tool('editProp', 'Add property') : '', body: P.length ? `<div class="list top">${(() => { const v = Core.vacant().now; return item('go', 'vacant', 'Vacant rooms', v.length ? `${money(sum(v, u => u.rent))} a month not coming in` : 'Every room is let', v.length ? `<div class="b">${v.length}</div>` : ic('next')); })()}${P.map(p => { const u = U.filter(x => x.property_id === p.id), o = u.filter(x => x.lease), owed = sum(Core.book().list.filter(l => l.property_id === p.id), l => l.b.owed); return item('go', 'prop|' + p.id, h(p.name), `${h(p.address)}${p.address ? '</div><div>' : ''}${u.length ? `${o.length} of ${u.length} occupied` : 'No units yet'}, ${money(sum(o, x => x.lease.term.rent))} rent a month`, owed ? `<div class="b red">${money(owed)}</div><div>owed</div>` : ic('next')); }).join('')}</div>` : empty('No properties yet', '', Core.can('*') ? btn('editProp', 'Add a property') : '') };
  } },
  prop: { f(c) {
    const p = DB.one('SELECT * FROM properties WHERE id=? AND active=1', c.p) || fail('That property was removed.'), U = Core.units(p.id), own = Core.can('*'), [a, b] = months12(), r = own && Core.profit(a, b, 'earned').find(x => x.id === p.id), m = own && Core.profit(...period({ k: 'month' })).find(x => x.id === p.id), jobs = Core.jobs().filter(j => j.property_id === p.id && (j.status === 'open' || j.status === 'doing'));
    return { title: p.name, tools: own ? tool('editProp', 'Edit property', p.id, 'edit') : '', body: `${p.address || p.gps ? `<p class="muted" style="margin-bottom:14px">${h([p.address, p.gps].filter(Boolean).join(', '))}</p>` : ''}
      <h2>Units</h2>${U.length ? `<div class="list">${U.map(u => item('unit', u.id, h(u.name), u.lease ? `${h(u.lease.name)}, ${money(u.lease.term.rent)} a month</div>${mini(u.lease)}<div hidden>` : `${u.coming ? `${h(u.coming.name)} from ${niceDate(u.coming.start)}` : 'Vacant'}, ${money(u.rent)} a month`, u.lease ? owedText(u.lease) : tag('Vacant'))).join('')}</div>` : '<p class="muted">Add each room, flat or shop that is rented separately. For a whole house, add one unit.</p>'}${own ? `<div class="btns">${btn('editUnit', 'Add a unit', { v: `0|${p.id}`, c: U.length ? 'alt' : '' })}${btn('addRooms', 'Add several', { v: p.id, c: 'alt' })}</div>` : ''}
      ${m ? `<h2>This month</h2>${kv('Received', money(m.income))}${kv('Paid out', money(m.cost + m.fee))}${kv('Left over', money(m.net), 'big')}` : ''}
      ${r ? `<h2>Last 12 months</h2>${kv('Rent earned', money(r.rent))}${kv('Bills recovered', money(r.bills))}${Object.entries(r.costs).map(([k, v]) => kv(h(k), '-' + money(v))).join('')}${kv(`Management fee, ${p.fee}%`, r.fee ? '-' + money(r.fee) : '')}${kv('Profit', money(r.net), 'big')}${p.value ? kv('Return on value', `${(r.net / p.value * 100).toFixed(1)}% of ${money(p.value)}`) : ''}<p class="muted small" style="margin-top:8px">Rent earned counts each day a unit was let, whether or not it has been paid.</p>` : ''}
      ${jobs.length ? `<h2>Repairs to finish</h2><div class="list">${jobs.map(jobRow).join('')}</div>` : ''}
      <div class="btns">${Core.can('bills') ? btn('addBill', 'Add bill', { v: p.id, c: 'alt' }) : ''}${Core.can('spend') ? btn('addExpense', 'Add expense', { v: p.id, c: 'alt' }) : ''}${own ? btn('go', 'Landlord statement', { v: 'report|landlord|' + p.id, c: 'alt' }) : ''}</div>
      ${p.landlord ? `<h2>Landlord</h2>${kv('Name', h(p.landlord))}${kv('Phone', h(p.landlord_phone))}` : ''}${p.note ? `<h2>Note</h2><p>${h(p.note)}</p>` : ''}` };
  } },
  unitv: { f(c) {
    const u0 = Core.units().find(x => x.id === c.p) || fail('That unit was removed.'), V = Core.vacant(), u = [...V.now, ...V.soon].find(x => x.id === c.p) || u0, open = u !== u0, H = Core.book().list.filter(l => l.unit_id === u.id).sort((a, b) => a.start < b.start ? 1 : -1), own = Core.can('*'), can = Core.can('tenancy'), E = Core.enquiries(u.id), fe = (u.feats || '').split('|').filter(Boolean);
    return { title: u.name, tools: own ? tool('editUnit', 'Edit unit', u.id, 'edit') : '', body: `<p class="muted" style="margin-bottom:12px">${h(u.property)} ${u.ready === 0 && open ? tag('Not ready', 'amber') : ''}</p>
      ${open ? `<div class="sum"><div><div class="muted">${u.free_on ? 'Free from' : 'Vacant'}</div><div class="n">${u.free_on ? niceDate(u.free_on) : u.since ? plural(u.days, 'day') : 'Now'}</div></div><div class="r">${u.missed ? `<div class="muted small">Rent missed so far</div><div class="b">${money(u.missed)}</div>` : ''}</div></div><div class="btns">${can ? btn('newLease', 'Add a tenant', { v: u.id, c: 'sun full' }) : ''}${btn('advert', 'Share advert', { v: u.id, c: 'alt' })}${btn('addEnq', 'Add interested person', { v: u.id, c: 'alt' })}</div>` : ''}
      ${E.length ? `<h2>Interested</h2><div class="list">${E.map(e => enqRow(e)).join('')}</div>` : ''}
      <h2>Room</h2>${kv('Asking rent', `${money(u.rent)} a month`)}${kv('Type', h(u.kind))}${kv('Use', PURPOSE[u.purpose])}${kv('Vacant since', u.since && !u.lease ? niceDate(u.since) : '')}${kv('Has', h(fe.join(', ')))}${kv('Deposit asked', u.ask_deposit ? money(u.ask_deposit) : '')}${kv('Advance asked', u.ask_adv ? plural(u.ask_adv, 'month') : '')}${kv('About', h(u.ad))}${kv('Electricity meter', h(u.power_meter))}${kv('Water meter', h(u.water_meter))}${kv('Note', h(u.note))}
      <div class="btns">${can ? btn('roomInfo', 'Room details', { v: u.id, c: 'alt' }) : ''}${btn('addJob', 'Report repair', { v: `${u.property_id}|${u.id}`, c: 'alt' })}</div><h2>Photos</h2>${pics('unit', u.id)}
      ${H.length ? `<h2>Tenants</h2><div class="list">${H.map(leaseRow).join('')}</div>` : ''}${own && !u.lease ? `<div class="btns">${btn('delUnit', 'Remove this unit', { v: u.id, c: 'danger' })}</div>` : ''}` };
  } },
  vacant: { f(c) {
    c.k = c.k || 'now'; const V = Core.vacant(), E = Core.enquiries(), own = Core.can('*'), L = V[c.k] || [], any = Core.units().length;
    return { title: 'Vacant rooms', tools: own ? tool('addRooms', 'Add vacant rooms') : '', body: chips('tk', [['now', `Vacant (${V.now.length})`], ['soon', `Free soon (${V.soon.length})`], ['ask', `Interested (${E.length})`]], c.k) + (c.k === 'ask'
      ? (E.length ? `<div class="list">${E.map(e => enqRow(e, true)).join('')}</div>` : empty('Nobody on the list', 'Write down people who ask about a room, so you can call them when one is free.')) + `<div class="btns">${btn('addEnq', 'Add interested person', { c: E.length ? 'alt full' : 'full' })}</div>`
      : L.length ? `${c.k === 'now' ? `${kv('Not coming in each month', money(sum(L, u => u.rent)))}${kv('Rent missed so far', sum(L, u => u.missed) ? money(sum(L, u => u.missed)) : '')}` : ''}<div class="list top">${L.map(roomRow).join('')}</div>${own && c.k === 'now' ? `<div class="btns">${btn('addRooms', 'Add vacant rooms', { c: 'alt full' })}</div>` : ''}`
        : c.k === 'soon' ? empty('No rooms coming free', 'When you record that a tenant is leaving, their room shows here.') : any ? empty('Every room is let', '', own ? btn('addRooms', 'Add vacant rooms') : '') : empty('No rooms yet', '', own ? (Core.properties().length ? btn('addRooms', 'Add vacant rooms') : btn('editProp', 'Add a property first')) : '')) };
  } },
  repairs: { f(c) {
    c.k = c.k || 'open'; const J = Core.jobs().filter(j => c.k === 'open' ? j.status === 'open' || j.status === 'doing' : j.status === c.k);
    return { title: 'Repairs', tools: tool('addJob', 'Report repair'), body: chips('tk', [['open', 'To finish'], ['done', 'Finished'], ['cancelled', 'Cancelled']], c.k) + (J.length ? `<div class="list">${J.map(jobRow).join('')}</div>` : empty(c.k === 'open' ? 'Nothing needs fixing' : 'Nothing here', c.k === 'open' ? 'Report a repair when a tenant tells you about one.' : '', c.k === 'open' ? btn('addJob', 'Report repair') : '')) };
  } },
  job: { f(c) {
    const j = Core.jobs().find(x => x.id === c.p) || fail('That repair was not found.'), E = Core.can('spend') ? DB.q('SELECT * FROM expenses WHERE job_id=? AND void=0 ORDER BY date, id', j.id) : [], live = j.status === 'open' || j.status === 'doing';
    return { title: j.title, tools: tool('editJob', 'Edit repair', j.id, 'edit'), body: `<div style="margin-bottom:12px">${tag(JOB[j.status], j.status === 'open' ? 'amber' : '')} ${j.urgent && live ? tag('Urgent', 'red') : ''}</div>${j.detail ? `<p style="margin-bottom:10px">${h(j.detail)}</p>` : ''}${kv('Where', h([j.unit, j.property].filter(Boolean).join(', ')))}${kv('Tenant', h(j.tenant))}${kv('Type', h(j.category))}${kv('Reported', niceDate(j.reported))}${kv('Finished', niceDate(j.done_on))}${kv('Worker', h([j.worker, j.worker_phone].filter(Boolean).join(', ')))}
      <div class="btns">${live ? btn('jobDone', 'Mark as finished', { v: j.id, c: 'full' }) : btn('jobSet', 'Open it again', { v: `${j.id}|open`, c: 'alt' })}${j.status === 'open' ? btn('jobSet', 'Work has started', { v: `${j.id}|doing`, c: 'alt' }) : ''}${j.worker_phone ? btn('callNo', 'Call worker', { v: j.worker_phone, c: 'alt' }) : ''}</div>
      ${Core.can('spend') ? `<h2>Cost${E.length ? `, ${money(j.cost)}` : ''}</h2>${E.length ? `<div class="list">${E.map(e => item('expense', e.id, h(e.note || e.category), `${niceDate(e.date)}, ${(METHOD[e.method] || '').toLowerCase()}`, money(e.amount))).join('')}</div>` : ''}<div class="btns">${btn('jobCost', 'Add a cost', { v: j.id, c: 'alt' })}</div>` : ''}<h2>Photos</h2>${pics('job', j.id)}${live ? `<div class="btns">${btn('jobSet', 'Cancel this repair', { v: `${j.id}|cancelled`, c: 'danger' })}</div>` : ''}` };
  } },
  more: { f() {
    const own = Core.can('*'), L = [...(Core.can('reports') ? [['reports', 'Reports', own ? 'Profit, arrears, rent tax, statements' : 'Arrears, rent roll, payments']] : []), ['payments', 'Payments', 'Receipts, newest first'], ['agreements', 'Agreements', 'What ends next'], ['vacant', 'Vacant rooms', 'Adverts, viewings and people looking'], ...(Core.can('bills') ? [['bills', 'Utility bills', 'Electricity, water, waste']] : []), ...(Core.can('spend') ? [['expenses', 'Expenses', 'Security, property rate, cleaning']] : []), ...(own ? [['staff', 'Staff', 'PINs and what each person can do'], ['settings', 'Settings', 'Receipt details, payment details, limits'], ['backup', 'Backup', 'Save or restore all records'], ['auditlog', 'Activity log', 'Who did what, and when']] : [])];
    return { title: 'More', body: `<div class="list top">${L.map(x => link(...x)).join('')}</div><p class="muted small" style="margin-top:18px">Signed in as ${h(Core.user.name)}, ${ROLES[Core.user.role].name.toLowerCase()}.</p><div class="btns">${btn('lock', 'Lock the app', { c: 'alt' })}</div>` };
  } },
  payments: { f(c) {
    c.n = c.n || 60; const r = DB.q('SELECT p.*, t.name FROM payments p JOIN leases l ON l.id=p.lease_id JOIN tenants t ON t.id=l.tenant_id ORDER BY p.date DESC, p.id DESC LIMIT ?', c.n);
    return { title: 'Payments', tools: tool('pickPay', 'Receive payment'), body: r.length ? `<div class="list top">${r.map(p => item('payment', p.id, h(p.name), `${rno(p.id)}, ${niceDate(p.date)}, ${METHOD[p.method].toLowerCase()}`, p.void ? `<div class="muted"><s>${money(p.amount)}</s></div><div>Cancelled</div>` : `<div class="b">${money(p.amount)}</div>`)).join('')}</div>${r.length === c.n ? btn('moreRows', 'Show older', { c: 'alt full' }) : ''}` : empty('No payments yet', '', btn('pickPay', 'Receive payment')) };
  } },
  agreements: { f() { const L = Core.book().live.sort((x, y) => x.end < y.end ? -1 : 1); return { title: 'Agreements', body: L.length ? `<div class="list top">${L.map(l => item('go', 'lease|' + l.id, h(l.name), `${h(l.unit)}, ${h(l.property)}</div><div>${niceDate(l.terms[l.terms.length - 1].start)} to ${niceDate(l.end)}`, endTag(l) || `${money(l.term.rent)}`)).join('')}</div>` : empty('No agreements yet', '') }; } },
  bills: { f(c) {
    c.k = c.k || 'due'; const B = Core.bills(), L = B.filter(b => c.k === 'due' ? !b.paid_on : b.paid_on);
    return { title: 'Utility bills', tools: tool('addBill', 'Add bill'), body: chips('tk', [['due', 'To pay'], ['paid', 'Paid']], c.k) + (L.length ? `<div class="list">${L.map(b => item('go', 'bill|' + b.id, h(b.kind), `${h(b.property)}, ${b.from_d ? span(b.from_d, b.to_d) : `to ${niceDate(b.to_d)}`}${!b.paid_on && b.due ? `</div><div class="${b.due < today() ? 'red' : ''}">Pay by ${niceDate(b.due)}` : ''}`, money(b.amount))).join('')}</div>` : empty(c.k === 'due' ? 'No bills to pay' : 'No paid bills', '', btn('addBill', 'Add bill'))) };
  } },
  bill: { f(c) {
    const b = Core.bills().find(x => x.id === c.p) || fail('That bill was removed.'), S = DB.q('SELECT c.*, t.name, u.name unit FROM charges c JOIN leases l ON l.id=c.lease_id JOIN tenants t ON t.id=l.tenant_id JOIN units u ON u.id=l.unit_id WHERE c.bill_id=? AND c.void=0 ORDER BY u.id', b.id);
    return { title: `${b.kind} bill`, body: `<div class="sum"><div><div class="muted">${h(b.property)}</div><div class="n">${money(b.amount)}</div></div>${b.paid_on ? tag('Paid') : tag('Not paid', 'amber')}</div>${kv('For', b.from_d ? span(b.from_d, b.to_d) : `Up to ${niceDate(b.to_d)}`)}${kv('Pay by', niceDate(b.due))}${kv('Paid', b.paid_on ? `${niceDate(b.paid_on)}, ${METHOD[b.method].toLowerCase()}${b.ref ? `, ${h(b.ref)}` : ''}` : '')}${kv('Note', h(b.note))}
      ${!b.paid_on ? `<div class="btns">${btn('payBill', 'Record that you paid it', { v: b.id, c: 'full' })}</div>` : ''}<h2>Who pays</h2><div class="list">${S.map(s => item('go', 'lease|' + s.lease_id, h(s.name), `${h(s.unit)}${s.reading != null ? `, meter ${s.reading}` : ''}`, money(s.amount))).join('')}<div><div class="g"><div class="b">You</div></div><div class="r">${money(b.amount - b.shared)}</div></div></div>${Core.can('void') ? `<div class="btns">${btn('delBill', 'Remove this bill', { v: b.id, c: 'danger' })}</div>` : ''}` };
  } },
  expenses: { f(c) {
    c.k = c.k || 'month'; const [a, b] = period(c), r = DB.q('SELECT e.*, p.name property FROM expenses e LEFT JOIN properties p ON p.id=e.property_id WHERE e.void=0 AND e.date>=? AND e.date<=? ORDER BY e.date DESC, e.id DESC', a, b);
    return { title: 'Expenses', tools: tool('addExpense', 'Add expense'), body: chips('per', PCH, c.k) + (r.length ? `<div class="kv big" style="border:0"><span>Total</span><span>${money(sum(r, e => e.amount))}</span></div><div class="list">${r.map(e => item('expense', e.id, h(e.category), `${niceDate(e.date)}, ${h(e.property || 'General')}${e.note ? `. ${h(e.note)}` : ''}`, money(e.amount))).join('')}</div>` : empty('No expenses in these dates', '', btn('addExpense', 'Add expense'))) };
  } },
  reports: { f() { return { title: 'Reports', body: `<div class="list top">${Object.entries(Reports).filter(([, r]) => !r.hidden && (!r.owner || Core.can('*'))).map(([k, r]) => link('report|' + k, r.name, r.about)).join('')}</div>` }; } },
  report: { f(c) {
    if (typeof c.p === 'string' && c.p.includes('|')) { const [k, id] = c.p.split('|'); c.p = k; c.pid = +id; }
    const d = Reports[c.p], P = Core.properties(); if (d.owner && !Core.can('*')) fail('Only owners can see this report.'); c.k = c.k || 'month'; c.basis = c.basis || 'cash'; if (d.one && !c.pid) c.pid = P[0]?.id;
    const [a, b] = d.range ? period(c) : [], r = c.r = d.f(a, b, c.pid || 0, c.basis), pn = c.pid && P.find(p => p.id === c.pid)?.name; c.title = d.name;
    c.sub = [d.range ? (a === b ? niceDate(a) : `${niceDate(a)} to ${niceDate(b)}`) : `As at ${niceDate(today())}`, pn, d.basis ? (c.basis === 'cash' ? 'Money received' : 'Rent earned') : ''].filter(Boolean).join('. ');
    const t = sums(r), num = i => 'mip'.includes(r.cols[i][1]) ? 'n' : r.cols[i][1] === 'd' ? 'd' : 't', mx = r.chart && Math.max(1, ...r.chart.flatMap(x => [x[1], x[2]]));
    return { title: d.name, body: `${d.range ? chips('per', PCH, c.k) : ''}${P.length > 1 && c.p !== 'statement' ? `<div style="margin-bottom:12px"><select data-i="rprop" aria-label="Property">${d.one ? '' : '<option value="0">All properties</option>'}${P.map(p => `<option value="${p.id}" ${p.id === c.pid ? 'selected' : ''}>${h(p.name)}</option>`).join('')}</select></div>` : ''}${d.basis ? `<div class="seg">${[['cash', 'Money received'], ['earned', 'Rent earned']].map(([v, x]) => `<button data-a="basis" data-v="${v}" class="${v === c.basis ? 'on' : ''}" aria-pressed="${v === c.basis}">${x}</button>`).join('')}</div>` : ''}<p class="muted small" style="margin-bottom:12px">${h(c.sub)}${r.cols.some(x => x[1] === 'm') ? ', in GH₵' : ''}</p>
      ${r.rows.length ? `${r.chart && r.chart.length ? `<div class="lg"><span><i style="background:var(--inc)"></i>Income</span><span><i style="background:var(--cost)"></i>Costs</span></div>${r.chart.map(x => `<div class="hb"><div class="kv"><span class="b" style="color:var(--ink)">${h(x[0])}</span><b class="${x[3] < 0 ? 'red' : ''}">${x[3] < 0 ? 'Loss ' : 'Profit '}${cedis(Math.abs(x[3]))}</b></div><i class="inc" style="width:${Math.max(0, x[1]) / mx * 100}%"></i><i class="cost" style="width:${x[2] / mx * 100}%"></i></div>`).join('')}` : ''}<div class="tbl"><table><tr>${r.cols.map((x, i) => `<th class="${num(i)}">${x[0]}</th>`).join('')}</tr>${r.rows.map((w, k) => `<tr class="${(r.strong || []).includes(k) ? 's' : ''}">${w.map((v, i) => `<td class="${num(i)}">${h(cell(v, r.cols[i][1]))}</td>`).join('')}</tr>`).join('')}${t ? `<tr class="s">${t.map((v, i) => `<td class="${num(i)}">${i ? h(cell(v, r.cols[i][1])) : v}</td>`).join('')}</tr>` : ''}</table></div>${r.note ? `<p class="muted small" style="margin-top:12px">${r.note}</p>` : ''}<div class="btns">${btn('repPdf', 'Share PDF')}${btn('repXls', 'Share Excel', { c: 'alt' })}${btn('repPrint', 'Print', { c: 'alt' })}</div>` : empty('Nothing to report', d.range ? 'Try other dates.' : '')}` };
  } },
  staff: { f() { return { title: 'Staff', tools: tool('editUser', 'Add staff'), body: `<div class="list top">${DB.q('SELECT * FROM users ORDER BY active DESC, name').map(u => item('editUser', u.id, h(u.name), ROLES[u.role].name, u.active ? ic('next') : tag('Off'))).join('')}</div><p class="muted small" style="margin-top:14px">Caretakers can receive payments and report repairs. Managers can also run tenancies, bills, expenses and most reports. Only owners see profit, rent tax, staff and backups.</p>` }; } },
  settings: { f() { return { title: 'Settings', body: `<div class="list top">${[['setBusiness', 'Receipt details', h([Core.get('business'), Core.get('phone')].filter(Boolean).join(', '))], ['setPay', 'How tenants pay you', h(Core.get('pay_to')) || 'Add your mobile money or bank details to reminders'], ['setRules', 'House rules', Core.get('rules') ? 'Added to every agreement' : 'Extra terms for every agreement'], ['setLimits', 'Limits and rent tax', `${Core.get('grace', '7')} days before rent is overdue, ${Core.get('tax_res', '8')}% and ${Core.get('tax_com', '15')}% tax`], ['recovery', 'New recovery code', 'Resets a forgotten owner PIN']].map(x => item(x[0], '', x[1], x[2], ic('next'))).join('')}</div><p class="muted small" style="margin-top:18px">RentWise ${VERSION}. Works without internet, and your records stay ${HERE} unless you share them.</p>` }; } },
  backup: { f() { const a = JSON.parse(NB.backupList()), lb = Core.get('last_backup'); return { title: 'Backup', body: `<p>All records are kept only ${HERE}.${WEBAPP ? ' Clearing the browser data deletes them. To move them to the Android app, save a backup here and restore it there.' : ''} Save a copy to Google Drive, a computer or a memory card at least once a week.</p><div style="margin-top:12px">${kv('Last saved copy', lb ? niceDate(lb) : 'Never')}</div><div class="btns">${btn('backupSave', 'Save a backup')}${btn('backupShare', 'Send to another app', { c: 'alt' })}</div><p class="muted small">The file holds your tenants' personal details. Keep it private.</p><h2>Restore</h2><p class="muted">Replaces everything in the app with the records in the backup.</p><div class="btns">${btn('restoreFile', 'Choose a backup file', { c: 'alt' })}</div>${a.length ? `<h2>Daily copies ${HERE}</h2><p class="muted small">Made at the first sign-in of the day. Photos are not in these copies.</p><div class="list" style="margin-top:8px">${a.map(n => item('restoreAuto', n, niceDate(n.slice(5, 15)), n.includes('before') ? 'Made before a restore' : '', 'Restore')).join('')}</div>` : ''}` }; } },
  auditlog: { f(c) { c.n = c.n || 100; const r = DB.q('SELECT a.*, u.name FROM audit a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT ?', c.n); return { title: 'Activity log', body: `<div class="list top">${r.map(a => `<div><div class="g"><div class="b">${h(a.action)}</div>${a.detail ? `<div>${h(a.detail)}</div>` : ''}<div>${niceDate(a.ts)} ${a.ts.slice(11, 16)}, ${h(a.name || 'Not signed in')}</div></div></div>`).join('')}</div>${r.length === c.n ? btn('moreRows', 'Show older', { c: 'alt full' }) : ''}` }; } }
};

// ---------- forms ----------
const overNote = f => Core.overLimit(+f) ? `<div class="notice warn"><div class="g">Ghana's Rent Act limits the rent a landlord may demand in advance to ${plural(+Core.get('adv_max', '6'), 'month')} on tenancies longer than six months. Shorter tenancies have a lower limit. Check with the Rent Control Department before asking for this much.</div></div>` : '';
const LEN = [['6', '6 months'], ['12', '1 year'], ['24', '2 years'], ['36', '3 years'], ['0', 'Choose the end date']];
const termFields = o => [['start', 'Starts on', 'date', { v: o.start, half: 1 }], ['len', 'Length', 'select', { v: o.len || '12', opts: LEN, half: 1 }], ['end', 'Ends on', 'date', { v: o.end || '' }], ['rent', 'Rent a month (GH₵)', 'money', { v: o.rent ?? '', half: 1 }], ['freq', 'Rent is paid', 'select', { v: o.freq || 1, opts: Object.entries(FREQ), half: 1 }], ['', '<div id="over"></div>', 'html']];
const termLive = el => { const g = n => $(`[name="${n}"]`, el); $('[data-f="end"]', el).hidden = g('len').value !== '0'; $('#over', el).innerHTML = overNote(g('freq').value); };
const termRead = o => { const { len, start, end, rent, freq } = o; okDate(start, 'Starts on'); return { start, end: len === '0' ? end : addDays(addMonths(start, +len), -1), rent, freq: +freq }; };
const unitPick = (sel, list = Core.units()) => list.map(u => [u.id, `${u.name}, ${u.property}`]);
const propPick = general => [...(general ? [['', 'General, not one property']] : []), ...Core.properties().map(p => [p.id, p.name])];
const share = async (name, b) => chk(NB.shareFile(name, b));
function askFile(f, accept, capture) { const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; if (capture) i.capture = 'environment'; i.onchange = async () => { if (!i.files[0]) return; try { await f(i.files[0]); } catch (e) { App.error(e.message); } }; i.click(); }

const A = {
  back: () => App.back(), close: () => App.close(), tab: v => App.tab(v), lock: () => App.lock(), submit: () => App.sheet.submit(App.sheet),
  go(v) { const i = v.indexOf('|'), n = i < 0 ? v : v.slice(0, i), p = i < 0 ? undefined : v.slice(i + 1); App.go(n, p === undefined ? undefined : /^\d+$/.test(p) ? +p : p); },
  tk(v) { App.cur.k = v; App.cur.q = ''; App.render(); }, basis(v) { App.cur.basis = v; App.refresh(); }, moreRows() { App.cur.n = (App.cur.n || 8) + 60; App.refresh(); },
  per(v) { const c = App.cur; if (v !== 'pick') { c.k = v; return App.render(); } const [a, b] = period(c); App.form('Choose dates', [['from', 'From', 'date', { v: a, half: 1 }], ['to', 'To', 'date', { v: b, half: 1 }]], o => { okDate(o.from, 'From'); okDate(o.to, 'To'); if (o.to < o.from) fail('The end date is before the start date.'); Object.assign(c, { k: 'pick', from: o.from, to: o.to }); return true; }, { ok: 'Show' }); },
  who(v) { App.uid = +v; App.lock(); },
  async key(v) { if (App.busy) return; if (v === 'del') App.pin = App.pin.slice(0, -1); else if (v !== 'ok') { if (App.pin.length < 6) App.pin += v; } else { App.busy = true; try { await Core.login(App.uid, App.pin); App.enter(); } catch (e) { App.pin = ''; App.dots(e.message); } finally { App.busy = false; } return; } App.dots(); },
  async setup() {
    const o = App.read($('.wizard'), App.W);
    try {
      if (!o.business) fail('Enter the name to show on receipts.'); if (o.pin !== o.pin2) fail('The two PINs are different.');
      const id = await Core.saveUser(0, { name: o.name, role: 'owner', pin: o.pin, active: true }); ['business', 'phone', 'address'].forEach(k => Core.set(k, o[k])); Core.set('owner_name', o.name); Core.set('footer', 'Thank you.');
      await Core.login(id, o.pin); await A.code(() => App.enter());
    } catch (e) { $('.wizard .er').innerHTML = `<div class="err" role="alert">${h(e.message)}</div>`; $('.wizard').scrollTop = 0; }
  },
  async code(done) {
    const c = Core.rnd(4) + '-' + Core.rnd(4) + '-' + Core.rnd(4), salt = Core.rnd(16); Core.set('rec_salt', salt); Core.set('rec_hash', await Core.hash(c, salt)); Core.log('New recovery code');
    App.open({ title: 'Recovery code', body: () => `<p>Write this down and keep it somewhere safe, away from the phone. It is the only way to reset a forgotten owner PIN.</p><div class="code">${c}</div>`, foot: () => btn('submit', 'I have written it down', { c: 'full' }), submit: () => App.close(), onclose: () => done && done() });
  },
  recovery: () => App.confirm('New recovery code', 'The old code will stop working.', 'Make a new code', async () => { setTimeout(() => A.code(), 0); }),
  forgot: () => App.form('Reset owner PIN', [['code', 'Recovery code', 'text', { ph: 'XXXX-XXXX-XXXX' }], ['pin', 'New PIN', 'pin', { hint: '4 to 6 digits' }]], async o => {
    if (+Core.get('wait_until', '0') - Date.now() > 0) fail('Too many wrong tries. Wait a minute.'); if (!/^\d{4,6}$/.test(o.pin)) fail('The PIN must be 4 to 6 digits.');
    if (await Core.hash(o.code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{4})(?=.)/g, '$1-'), Core.get('rec_salt')) !== Core.get('rec_hash')) { Core.wrong(null); fail('That recovery code is not right.'); }
    const u = DB.one("SELECT * FROM users WHERE role='owner' AND active=1 ORDER BY id LIMIT 1"); Core.user = u; try { await Core.saveUser(u.id, { ...u, pin: o.pin, active: true }); } finally { Core.user = null; }
    Core.set('tries', 0); App.uid = u.id; setTimeout(() => App.lock(), 0); return `PIN changed for ${u.name}`;
  }, { ok: 'Reset PIN' }),
  practice() { Practice.load(); App.render(); App.toast('Made-up records loaded'); },
  clearPractice: () => App.confirm('Clear the made-up records?', 'All properties, tenants and payments now in the app will be deleted, including any you added while trying it. Your PIN and settings stay.', 'Clear them', () => { if (Core.get('practice') !== '1') fail('These are not practice records.'); Core.clearRecords(); App.stack = [{ v: 'home' }]; return 'Ready for your own records'; }, true),

  // properties and units
  editProp(v) {
    Core.need('*'); const p = v ? DB.one('SELECT * FROM properties WHERE id=?', +v) : {};
    App.form(v ? 'Edit property' : 'Add property', [['name', 'Name', 'text', { v: p.name, ph: 'For example, Adom Court' }], ['address', 'Location', 'text', { v: p.address }], ['gps', 'Digital address', 'text', { v: p.gps, ph: 'GhanaPost GPS, if you have it' }], ['value', 'What the property is worth (GH₵)', 'money', { v: p.value ?? '', hint: 'Optional. Used to work out your return.' }], ['', '<h2>If you manage it for someone else</h2>', 'html'], ['landlord', 'Landlord\'s name', 'text', { v: p.landlord, hint: 'Leave empty if the property is yours.' }], ['landlord_phone', 'Landlord\'s phone', 'tel', { v: p.landlord_phone, half: 1 }], ['fee', 'Your fee, % of rent', 'int', { v: p.fee || '', half: 1 }], ['landlord_address', 'Landlord\'s address', 'text', { v: p.landlord_address }], ['note', 'Note', 'area', { v: p.note }]],
      o => { const id = Core.saveProperty(+v || 0, { ...o, fee: o.fee || 0 }); if (!v) setTimeout(() => { App.tab('props'); App.go('prop', id); }, 0); return 'Property saved'; }, { extra: v ? `<div class="btns">${btn('delProp', 'Remove this property', { v, c: 'danger' })}</div>` : '' });
  },
  delProp: v => App.confirm('Remove this property?', 'Its past payments and costs stay in your reports.', 'Remove', () => { Core.removeProperty(+v); App.closeAll(); App.tab('props'); return 'Property removed'; }, true),
  unit(v) { const u = Core.units().find(x => x.id === +v); App.go(u?.lease ? 'lease' : 'unitv', u?.lease ? u.lease.id : +v); },
  editUnit(v) {
    Core.need('*'); const [id, pid] = String(v).split('|').map(Number), u = id ? DB.one('SELECT * FROM units WHERE id=?', id) : { property_id: pid };
    App.form(id ? 'Edit unit' : 'Add unit', [['name', 'Name or number', 'text', { v: u.name, ph: 'For example, Room 1' }], ['kind', 'Type', 'combo', { v: u.kind || '', opts: KINDS }], ['purpose', 'Used as', 'select', { v: u.purpose || 'res', opts: Object.entries(PURPOSE), hint: 'Rent tax is different for homes and businesses.' }], ['rent', 'Rent a month (GH₵)', 'money', { v: u.rent ?? '', hint: id ? 'The asking rent. It does not change the rent of the tenant living there now.' : '' }], ['power_meter', 'Electricity meter no.', 'text', { v: u.power_meter, half: 1 }], ['water_meter', 'Water meter no.', 'text', { v: u.water_meter, half: 1 }], ...(id && Core.book().live.some(l => l.unit_id === id && l.state === 'live') ? [] : [['empty_since', 'Vacant since', 'date', { v: u.empty_since, hint: 'If nobody lives there now. Used to work out the rent you are missing.' }]]), ['note', 'Note', 'area', { v: u.note }]],
      o => { if ('empty_since' in o) o.empty_since = o.empty_since || null; Core.saveUnit(id || 0, { ...o, property_id: u.property_id }); return 'Unit saved'; });
  },
  delUnit: v => App.confirm('Remove this unit?', 'Its past payments stay in your reports.', 'Remove', () => { Core.removeUnit(+v); App.stack.pop(); return 'Unit removed'; }, true),

  // vacant rooms
  addRooms(v) {
    Core.need('*'); if (!Core.properties().length) return App.toast('Add a property first');
    App.form('Add vacant rooms', [['property_id', 'Property', 'select', { v, opts: propPick() }], ['prefix', 'Call them', 'text', { v: 'Room' }], ['first', 'Starting at number', 'int', { v: 1, half: 1 }], ['count', 'How many', 'int', { v: 1, half: 1 }], ['', '<div id="names"></div>', 'html'], ['kind', 'Type', 'combo', { v: 'Single room', opts: KINDS }], ['purpose', 'Used as', 'select', { v: 'res', opts: Object.entries(PURPOSE) }], ['rent', 'Rent a month for each (GH₵)', 'money'], ['empty_since', 'Vacant since', 'date', { hint: 'Leave empty if you are not sure.' }]],
      o => { Core.addUnits({ ...o, property_id: +o.property_id, empty_since: o.empty_since || null }); setTimeout(() => { App.tab('home'); App.go('vacant'); }, 0); return `${plural(o.count, 'room')} added`; },
      { ok: 'Add rooms', live: (el, e) => { const g = n => $(`[name="${n}"]`, el); if (!e || e.target.name === 'property_id' || e.target.name === 'prefix') { const pre = g('prefix').value.trim().toLowerCase() + ' ', used = Core.units(+g('property_id').value).map(u => u.name.toLowerCase()).filter(n => n.startsWith(pre)).map(n => parseInt(n.slice(pre.length), 10) || 0); g('first').value = Math.max(0, ...used) + 1; } const a = +g('first').value, n = +g('count').value, p = h(g('prefix').value.trim()); $('#names', el).innerHTML = n >= 1 && n <= 60 && p ? `<p class="muted small" style="margin:-4px 0 14px">${n === 1 ? `Adds ${p} ${a}` : `Adds ${p} ${a} to ${p} ${a + n - 1}`}</p>` : ''; } });
  },
  roomInfo(v) {
    const u = DB.one('SELECT * FROM units WHERE id=?', +v), on = (u.feats || '').split('|');
    App.form('Room details', [['ready', 'Ready to move into', 'check', { v: u.ready !== 0 }], ['', '<h2>What it has</h2>', 'html'], ...FEATS.map((f, i) => [`f${i}`, f, 'check', { v: on.includes(f) }]), ['', '<h2>What you are asking</h2>', 'html'], ['ask_deposit', 'Deposit (GH₵)', 'money', { v: u.ask_deposit ?? '', half: 1 }], ['ask_adv', 'Months in advance', 'int', { v: u.ask_adv ?? '', half: 1 }], ['', '<div id="over"></div>', 'html'], ['ad', 'Anything else to say', 'area', { v: u.ad, ph: 'For example, close to the main road' }]],
      o => { Core.saveAd(u.id, { ready: o.ready, feats: FEATS.filter((_, i) => o['f' + i]).join('|'), ask_deposit: o.ask_deposit, ask_adv: o.ask_adv, ad: o.ad }); return 'Room details saved'; }, { live: el => { $('#over', el).innerHTML = overNote($('[name="ask_adv"]', el).value); } });
  },
  room: id => { const v = Core.vacant(); return [...v.now, ...v.soon].find(u => u.id === +id) || fail('That room is no longer vacant.'); },
  advert(v) {
    const u = A.room(v), n = Core.photos('unit', u.id).length;
    App.open({ title: 'Share advert', body: () => `${n ? '' : '<div class="notice warn"><div class="g">Add photos of the room first if you can. The picture advert uses the first one.</div></div>'}<img class="full" id="poster" alt="Advert for this room" style="background:var(--tint);aspect-ratio:4/5;width:100%;max-width:300px;margin:0 auto">${`<div class="btns">${btn('adPic', 'Share picture', { v, c: 'full' })}</div>`}<h2>Words to go with it</h2>${App.fields([['msg', 'Message', 'area', { v: Files.advertText(u), rows: 11, hint: 'You can change it. The building and room names are left out so strangers cannot tell which room is empty.' }]])}<div class="btns">${n ? btn('adAll', `Share ${plural(n, 'photo')} and message`, { v, c: 'alt' }) : ''}${btn('adText', 'Share message only', { v, c: 'alt' })}</div>` });
    Files.poster(u).then(b => { App.poster = b; const i = $('#poster'); if (i) i.src = 'data:image/jpeg;base64,' + b; }).catch(e => App.error(e.message));
  },
  async adPic(v) { const t = $('[name="msg"]', App.sheet.el).value; chk(NB.shareMany(JSON.stringify([['Room to let.jpg', await Files.poster(A.room(v))]]), t)); Core.log('Advert shared', A.room(v).name); },
  adAll(v) { const t = $('[name="msg"]', App.sheet.el).value; chk(NB.shareMany(JSON.stringify(Core.photos('unit', +v).map((p, i) => [`Room ${i + 1}.jpg`, Core.photo(p.id).split(',')[1]])), t)); Core.log('Advert shared', A.room(v).name); },
  adText(v) { NB.shareText($('[name="msg"]', App.sheet.el).value); Core.log('Advert shared', A.room(v).name); },
  addEnq(v) { A.enqForm(0, v); }, editEnq(v) { App.close(); A.enqForm(+v); },
  enqForm(id, uid) {
    const e = id ? DB.one('SELECT * FROM enquiries WHERE id=?', id) : { unit_id: +uid || '' }, V = Core.vacant(), L = [...V.now, ...V.soon]; if (e.unit_id && !L.some(u => u.id === e.unit_id)) L.push(...Core.units().filter(u => u.id === e.unit_id));
    App.form(id ? 'Edit interested person' : 'Add interested person', [['name', 'Name', 'text', { v: e.name }], ['phone', 'Phone', 'tel', { v: e.phone }], ['unit_id', 'Interested in', 'select', { v: e.unit_id ?? '', opts: [['', 'Any room'], ...unitPick(0, L)] }], ['view_on', 'Viewing on', 'date', { v: e.view_on, hint: 'Optional. It shows on the Home screen that day.' }], ['note', 'Note', 'area', { v: e.note, ph: 'For example, can pay GH₵400 a month' }]], o => { Core.saveEnquiry(id, { ...o, unit_id: +o.unit_id || null, view_on: o.view_on || null }); return 'Saved'; });
  },
  enquiry(v) {
    const e = Core.enquiries().find(x => x.id === +v) || fail('That person was not found.');
    App.open({ title: e.name, tools: tool('editEnq', 'Edit', v, 'edit'), body: () => `${kv('Phone', h(e.phone))}${kv('Interested in', e.unit ? `${h(e.unit)}, ${h(e.property)}` : 'Any room')}${kv('Viewing on', niceDate(e.view_on))}${kv('Note', h(e.note))}${kv('Added', niceDate(e.created))}<div class="btns">${Core.can('tenancy') ? btn('moveIn', 'Make them a tenant', { v, c: 'full' }) : ''}${e.phone ? btn('callNo', 'Call', { v: e.phone, c: 'alt' }) + btn('enqMsg', 'Send message', { v, c: 'alt' }) : ''}</div><div class="btns">${btn('closeEnq', 'No longer interested', { v, c: 'danger' })}</div>` });
  },
  moveIn(v) { const e = DB.one('SELECT * FROM enquiries WHERE id=?', +v); App.close(); A.newLease(`${e.unit_id || ''}|${v}`); },
  closeEnq: v => { Core.closeEnquiry(+v); App.closeAll(); App.refresh(); App.toast('Taken off the list'); },
  enqMsg(v) { const e = Core.enquiries().find(x => x.id === +v), u = e.unit_id && DB.one('SELECT * FROM units WHERE id=?', e.unit_id), p = u && DB.one('SELECT * FROM properties WHERE id=?', u.property_id); App.open({ title: `Message to ${e.name}`, body: () => App.fields([['msg', 'Message', 'area', { rows: 7, v: `Hello ${e.name}, this is ${Core.get('business')} about ${u ? `the ${(u.kind || 'room').toLowerCase()}${p.address ? ` at ${p.address}` : ''}` : 'the room you asked for'}.${e.view_on && e.view_on >= today() ? ` You can come and see it on ${niceDate(e.view_on)}.` : ' Are you still interested?'}${Core.get('phone') ? ` ${Core.get('phone')}` : ''}`, hint: 'You can change it before sending.' }]]) + `<div class="btns">${btn('sendNo', 'WhatsApp', { v: 'wa|' + e.phone })}${btn('sendNo', 'SMS', { v: 'sms|' + e.phone, c: 'alt' })}</div>` }); },
  sendNo(v) { const [k, p] = v.split('|'); chk(NB.message(k, p, $('[name="msg"]', App.sheet.el).value)); },

  // tenancies
  newLease(v) {
    Core.need('tenancy'); const [uid, eid] = String(v ?? '').split('|'), who = eid ? DB.one('SELECT * FROM enquiries WHERE id=?', +eid) : {}; v = uid; const free = Core.units().filter(u => !u.lease || u.lease.ended_on); if (!free.length) return App.toast(Core.units().length ? 'Every unit has a tenant' : 'Add a property and its units first');
    const u0 = free.find(u => u.id === +v) || free[0], past = DB.q('SELECT id, name, phone FROM tenants ORDER BY name COLLATE NOCASE');
    const fs = [['unit_id', 'Unit', 'select', { v: u0.id, opts: unitPick(0, free) }], ...(past.length ? [['tenant_id', 'Tenant', 'select', { v: '', opts: [['', 'New tenant'], ...past.map(t => [t.id, `${t.name}${t.phone ? `, ${t.phone}` : ''}`])] }]] : []), ['', '<div id="newt">', 'html'], ['name', 'Tenant\'s name', 'text', { v: who.name }], ['phone', 'Phone', 'tel', { v: who.phone, half: 1 }], ['people', 'People living there', 'int', { v: 1, half: 1 }], ['id_type', 'ID', 'select', { v: 'Ghana Card', opts: ['Ghana Card', 'Passport', 'Driver\'s licence', 'Voter ID', 'Business registration'].map(x => [x, x]), half: 1 }], ['id_no', 'ID number', 'text', { half: 1 }], ['', '</div><h2>Agreement</h2>', 'html'], ...termFields({ start: u0.lease ? addDays(u0.lease.ended_on, 1) : today(), rent: u0.rent }), ['deposit', 'Security deposit (GH₵)', 'money', { v: u0.ask_deposit ?? '', half: 1 }], ['notice', 'Notice to leave, months', 'int', { v: 1, half: 1 }], ['extra', 'Extra terms for this tenant', 'area'], ['', '<h2>Already living there?</h2><p class="muted small" style="margin-bottom:12px">Put the real start date above. Then say where the rent stands today, so you do not have to enter old payments.</p>', 'html'], ['paid_to', 'Rent is paid up to', 'date', { half: 1 }], ['opening', 'Older debt (GH₵)', 'money', { half: 1 }]];
    App.form('New tenancy', fs, o => {
      if (o.opening && !o.paid_to) fail('To enter an older debt, also enter the date rent is paid up to.');
      const id = Core.addLease({ enquiry_id: +eid || 0, unit_id: +o.unit_id, tenant_id: +o.tenant_id || 0, tenant: { name: o.name, phone: o.phone, id_type: o.id_type, id_no: o.id_no }, ...termRead(o), people: o.people, deposit: o.deposit, notice: o.notice, extra: o.extra, paid_to: o.paid_to, opening: o.opening });
      setTimeout(() => { App.tab('tenants', { k: 'live' }); App.go('lease', id); }, 0); return 'Tenancy started';
    }, { ok: 'Start tenancy', live: (el, e) => { termLive(el); const t = $('[name="tenant_id"]', el); $$('label', $('#newt', el)).forEach(x => { x.hidden = !!(t && t.value) && $('input,select', x).name !== 'people'; }); if (e?.target?.name === 'unit_id') $('[name="rent"]', el).value = (free.find(u => u.id === +e.target.value).rent / 100).toFixed(2); } });
  },
  editTenant(v) {
    const l = Core.lease(v), t = DB.one('SELECT * FROM tenants WHERE id=?', l.tenant_id);
    App.form('Tenant details', [['name', 'Name', 'text', { v: t.name }], ['phone', 'Phone', 'tel', { v: t.phone, half: 1 }], ['phone2', 'Other phone', 'tel', { v: t.phone2, half: 1 }], ['email', 'Email', 'text', { v: t.email }], ['id_type', 'ID', 'text', { v: t.id_type, half: 1 }], ['id_no', 'ID number', 'text', { v: t.id_no, half: 1 }], ['work', 'Work', 'text', { v: t.work }], ['kin', 'Emergency contact', 'text', { v: t.kin, half: 1 }], ['kin_phone', 'Their phone', 'tel', { v: t.kin_phone, half: 1 }], ['people', 'People living there', 'int', { v: l.people }], ['note', 'Note', 'area', { v: t.note }]],
      ({ people, ...o }) => { Core.need('tenancy'); if (!o.name) fail('Enter a name.'); DB.tx(() => { DB.upd('tenants', t.id, o); DB.upd('leases', l.id, { people: people || 1 }); Core.log('Tenant details changed', o.name); }); return 'Details saved'; });
  },
  renew(v) {
    const l = Core.lease(v), t = l.terms[l.terms.length - 1];
    App.form('Renew or change rent', termFields({ start: addDays(t.end, 1), rent: t.rent, freq: t.freq }), o => { Core.renew(l.id, termRead(o)); return 'New agreement saved'; }, { pre: `<p class="muted" style="margin-bottom:14px">${h(l.name)} now pays ${money(t.rent)} a month until ${niceDate(t.end)}. The new rent applies from the start date below.</p>`, live: termLive, ok: 'Save new agreement' });
  },
  fixTerm(v) {
    const l = Core.lease(v), t = l.terms[l.terms.length - 1];
    App.form('Correct the agreement', termFields({ start: t.start, end: t.end, len: '0', rent: t.rent, freq: t.freq }), o => { Core.fixTerm(l.id, termRead(o)); return 'Agreement corrected'; }, { pre: '<div class="notice warn"><div class="g">This recalculates the rent charged since the start date. To raise the rent from a certain date, use Renew or change rent instead.</div></div>', live: termLive });
  },
  endLease(v) {
    const l = Core.lease(v);
    App.form('Tenant is leaving', [['ended_on', 'Leaving date', 'date', { v: today(), half: 1 }], ['charge_to', 'Charge rent up to', 'date', { v: today(), half: 1 }], ['reason', 'Reason', 'text', { ph: 'Optional' }], ['', '<div id="fin"></div>', 'html']], o => { Core.endLease(l.id, o); return 'Leaving date saved'; },
      { live: (el, e) => { const g = n => $(`[name="${n}"]`, el); if (e?.target?.name === 'ended_on') g('charge_to').value = g('ended_on').value; let t = ''; try { const c = okDate(g('charge_to').value, 'x'), b = Core.balance({ ...l, ended_on: okDate(g('ended_on').value, 'x'), charge_to: c }, maxD(c, today())); t = kv('Will still owe', b.owed > 0 ? money(b.owed) : 'Nothing') + kv('Rent to give back', b.ahead > 0 ? money(b.ahead) : 'None') + kv('Deposit held', money(b.held)); } catch (x) { } $('#fin', el).innerHTML = t; } });
  },
  undoEnd: v => App.confirm('Undo leaving?', 'Rent will be charged again as before.', 'The tenant is staying', () => { Core.undoEnd(+v); return 'Leaving date removed'; }),
  delLease: v => App.confirm('Delete this tenancy?', 'This cannot be undone. It only works if no money has been recorded.', 'Delete', () => { Core.deleteLease(+v); App.tab('tenants'); return 'Tenancy deleted'; }, true),
  papers(v) { const l = Core.lease(v); App.form('Rent card and papers', [['signed_on', 'Agreement signed on', 'date', { v: l.signed_on }], ['card_on', 'Rent card given on', 'date', { v: l.card_on, hint: 'The Rent Act asks landlords to give a rent card within 7 days when rent is monthly or shorter.' }], ['reg_no', 'Rent Control registration number', 'text', { v: l.reg_no }], ['extra', 'Extra terms for this tenant', 'area', { v: l.extra }], ['deposit', 'Security deposit agreed (GH₵)', 'money', { v: l.deposit }], ['notice', 'Notice to leave, months', 'int', { v: l.notice }]], o => { DB.tx(() => { DB.upd('leases', l.id, { ...o, signed_on: o.signed_on || null, card_on: o.card_on || null, deposit: o.deposit || 0, notice: o.notice || 1 }); Core.log('Papers updated', l.name); }); return 'Saved'; }); },
  agreement(v) {
    const l = Core.lease(v), a = Files.agreementParts(l);
    App.open({ title: 'Agreement to sign', body: () => `<div class="notice warn"><div class="g">This is a general agreement. Have a lawyer or the Rent Control Department check the wording before you use it.</div></div>${kv('Landlord', h(a.owner))}${kv('Tenant', h(a.t.name))}${kv('Unit', `${h(a.u.name)}, ${h(a.p.name)}`)}${kv('Dates', `${niceDate(a.m.start)} to ${niceDate(a.m.end)}`)}${a.clauses.map(([t, x], i) => `<h2>${i + 1}. ${h(t)}</h2><p>${h(x).replace(/\n/g, '<br>')}</p>`).join('')}<div style="height:8px"></div>`, foot: () => `<div class="btns" style="margin:0">${btn('agrPdf', 'Share PDF', { v })}${btn('agrPrint', 'Print', { v, c: 'alt' })}</div>` });
  },
  async agrPdf(v) { const l = Core.lease(v); await share(fname(`Tenancy agreement ${l.name}`, 'pdf'), await Files.agreement(l)); },
  async agrPrint(v) { NB.printPdf('Tenancy agreement', await Files.agreement(Core.lease(v))); },

  // money in
  pickPay() {
    const L = Core.book().list.filter(l => l.state !== 'past' || l.b.owed > 0); if (!L.length) return App.toast('Add a tenant first');
    const res = q => { const w = q.toLowerCase().split(/\s+/).filter(Boolean), r = L.filter(l => w.every(x => `${l.name} ${l.unit} ${l.property} ${l.phone}`.toLowerCase().includes(x))).sort((a, b) => b.b.owed - a.b.owed); return r.length ? `<div class="list">${r.map(l => item('pay', l.id, h(l.name), `${h(l.unit)}, ${h(l.property)}`, owedText(l))).join('')}</div>` : empty('No match', 'Try part of the name, or the room number.'); };
    App.open({ title: 'Who is paying?', res, body: () => `<div class="search"><input data-i="pq" placeholder="Search name, unit or phone" aria-label="Search tenants" autocomplete="off"></div><div id="pres">${res('')}</div>` });
  },
  pay(v) {
    if (App.sheet?.res) App.close(); const l = Core.lease(v), b = l.b, bo = Math.max(0, b.billsOwed), t = l.term, quick = [...(b.owed ? [[b.owed, `Owed ${cedis(b.owed)}`]] : []), ...(l.state === 'past' ? [] : [1, 3, 6].filter(n => n !== 3 || t.freq === 3).map(n => [t.rent * n, `${plural(n, 'month')} ${cedis(t.rent * n)}`]))].filter((x, i, a) => a.findIndex(y => y[0] === x[0]) === i);
    const fs = [['amount', 'Amount received (GH₵)', 'money'], ['', `<div class="chips" style="margin-top:-4px">${quick.map(([a, x]) => `<button class="chip" data-a="quick" data-v="${a}">${x}</button>`).join('')}</div>`, 'html'], ...(bo ? [['bills', 'Of this, for bills and charges (GH₵)', 'money', { hint: `${money(bo)} is owed for bills. Rent is settled first unless you change this.` }]] : []), ['date', 'Date', 'date', { v: today(), half: 1 }], ['method', 'Paid by', 'select', { v: DB.val("SELECT method FROM payments WHERE lease_id=? AND void=0 AND method IN('momo','cash','bank','cheque') ORDER BY id DESC", l.id) || 'momo', opts: METHODS, half: 1 }], ['ref', 'Reference', 'text', { ph: 'Transaction ID, if there is one' }], ['note', 'Note', 'text', { ph: 'Optional' }], ['', '<div id="after"></div>', 'html']];
    let mine = false, warned = '';
    App.form(`Payment from ${l.name}`, fs, (o, s) => {
      const key = `${o.amount}|${o.date}|${o.ref}`, same = l.payments.find(p => p.amount === o.amount && p.date === o.date) || o.ref && DB.one('SELECT id FROM payments WHERE void=0 AND ref=? COLLATE NOCASE', o.ref);
      if (same && warned !== key) { warned = key; fail(`${rno(same.id)} looks the same as this payment. If this is a different one, tap Save payment again.`); }
      const id = Core.pay({ lease_id: l.id, ...o, bills: o.bills || 0 }); setTimeout(() => A.payment(id, true), 0); return true;
    }, { ok: 'Save payment', live: (el, e) => {
      const g = n => $(`[name="${n}"]`, el), amt = toP(g('amount').value), bi = g('bills'); if (e?.target?.name === 'bills') mine = true; if (bi && !mine) { const x = Core.splitPay(b, amt); bi.value = amt ? (x / 100).toFixed(2) : ''; }
      const bp = bi ? toP(bi.value) : 0, d = /^\d{4}-\d\d-\d\d$/.test(g('date').value) ? g('date').value : today(); if (!(amt > 0) || bp > amt) { $('#after', el).innerHTML = ''; return; }
      const n = Core.balance({ ...l, payments: [...l.payments, { id: FAR, date: minD(d, today()), amount: amt, bills: bp }].sort((x, y) => x.date < y.date ? -1 : 1) }); $('#after', el).innerHTML = `<h2>After this payment</h2>${kv('Rent paid to', n.paidTo ? niceDate(n.paidTo) : 'Not a full month yet')}${kv('Still owed', n.owed > 0 ? money(n.owed) : 'Nothing')}`;
    } });
  },
  quick(v) { const i = $('[name="amount"]', App.sheet.el); i.value = (+v / 100).toFixed(2); i.dispatchEvent(new Event('input', { bubbles: true })); },
  payment(v, fresh) {
    const r = Core.receipt(+v);
    App.open({ title: r.amount < 0 ? 'Rent refunded' : `Receipt ${r.no}`, body: () => `${r.void ? `<div class="notice bad"><div class="g">Cancelled. ${h(r.void_reason)}</div></div>` : ''}<div class="sum"><div><div class="muted">${niceDate(r.date)}</div><div class="n">${money(Math.abs(r.amount))}</div></div></div>${r.amount < 0 ? kv('Paid to', h(r.l.name)) + kv('Paid by', METHOD[r.method]) : Files.receiptRows(r).map(([k, x]) => kv(k, h(x))).join('')}${r.amount > 0 && !r.void ? `<div class="btns">${btn('rcPdf', 'Share PDF receipt', { v, c: 'full' })}${btn('rcWa', 'WhatsApp', { v, c: 'alt' })}${btn('rcSms', 'SMS', { v, c: 'alt' })}${btn('rcPrint', 'Print', { v, c: 'alt' })}</div>` : ''}${!r.void && Core.can('void') && !fresh && !['deposit', 'offset'].includes(r.method) ? `<div class="btns">${btn('voidPay', 'Cancel this payment', { v, c: 'danger' })}</div>` : ''}`, foot: fresh ? () => btn('close', 'Done', { c: 'full' }) : null });
  },
  async rcPdf(v) { const r = Core.receipt(+v); await share(`Receipt ${r.no}.pdf`, await Files.receipt(r)); },
  async rcPrint(v) { const r = Core.receipt(+v); NB.printPdf(`Receipt ${r.no}`, await Files.receipt(r)); },
  rcWa(v) { const r = Core.receipt(+v); chk(NB.message('wa', r.l.phone || '', Files.receiptText(r))); }, rcSms(v) { const r = Core.receipt(+v); chk(NB.message('sms', r.l.phone || '', Files.receiptText(r))); },
  voidPay: v => App.form('Cancel this payment', [['reason', 'Reason', 'text']], o => { Core.voidPayment(+v, o.reason); App.closeAll(); return 'Payment cancelled'; }, { ok: 'Cancel the payment', pre: '<p class="muted" style="margin-bottom:14px">The receipt stays in the list, marked as cancelled.</p>' }),
  refund(v) { const l = Core.lease(v); App.form('Refund rent', [['amount', 'Amount (GH₵)', 'money', { v: l.b.ahead }], ['date', 'Date', 'date', { v: today(), half: 1 }], ['method', 'Paid by', 'select', { opts: METHODS, half: 1 }]], o => { Core.refundRent({ lease_id: l.id, ...o }); return 'Refund recorded'; }); },
  addCharge(v) {
    App.form('Add a charge', [['kind', 'What for', 'select', { v: 'other', opts: [['late', CHARGE.late], ['damage', CHARGE.damage], ['other', 'Something else'], ['waiver', 'Take some rent off']] }], ['amount', 'Amount (GH₵)', 'money', { half: 1 }], ['date', 'Date', 'date', { v: today(), half: 1 }], ['note', 'Details', 'text']], o => { if (o.kind === 'other' && !o.note) fail('Say what the charge is for.'); Core.addCharge({ lease_id: +v, ...o }); return o.kind === 'waiver' ? 'Rent taken off' : 'Charge added'; });
  },
  chargeRow: v => App.confirm('Remove this charge?', 'Use this if it was entered by mistake.', 'Remove', () => { Core.voidCharge(+v); return 'Charge removed'; }, true),
  depIn(v) { const l = Core.lease(v); App.form('Receive deposit', [['amount', 'Amount (GH₵)', 'money', { v: l.deposit - l.b.held }], ['date', 'Date', 'date', { v: today(), half: 1 }], ['method', 'Paid by', 'select', { opts: METHODS, half: 1 }], ['note', 'Note', 'text']], o => { Core.deposit({ lease_id: l.id, type: 'in', ...o }); return 'Deposit received'; }, { pre: '<p class="muted" style="margin-bottom:14px">Deposits are kept apart from rent and do not count as income.</p>' }); },
  depOut(v) { const l = Core.lease(v); App.form('Use or refund deposit', [['type', 'What to do', 'select', { v: l.b.owed > 0 ? 'applied' : 'refund', opts: [['refund', 'Give it back to the tenant'], ['applied', 'Use it for money owed']] }], ['amount', 'Amount (GH₵)', 'money', { v: l.b.owed > 0 ? Math.min(l.b.owed, l.b.held) : l.b.held }], ['date', 'Date', 'date', { v: today(), half: 1 }], ['method', 'Paid by', 'select', { opts: METHODS, half: 1 }], ['note', 'Note', 'text']], o => { Core.deposit({ lease_id: l.id, ...o }); return o.type === 'refund' ? 'Deposit refunded' : 'Deposit used'; }, { pre: `${kv('Held', money(l.b.held))}${kv('Tenant owes', money(l.b.owed))}<div style="height:14px"></div><p class="muted small" style="margin-bottom:14px">To keep money for damage, first add a damage charge, then use the deposit for it.</p>`, live: el => { $('[data-f="method"]', el).hidden = $('[name="type"]', el).value === 'applied'; } }); },
  depRow: v => App.confirm('Remove this deposit entry?', 'Use this if it was entered by mistake.', 'Remove', () => { Core.voidDeposit(+v); return 'Entry removed'; }, true),
  reminder(l) {
    const b = l.b, p = [b.rentOwed > 0 ? `${money(b.rentOwed)} rent` : '', b.billsOwed > 0 ? `${money(b.billsOwed)} for bills` : ''].filter(Boolean).join(' and ');
    return `Hello ${l.name}, this is a reminder from ${Core.get('business')} about ${l.unit}, ${l.property}. You owe ${p}.${b.rentOwed > 0 && b.paidTo ? ` Your rent is paid up to ${niceDate(b.paidTo)}.` : ''}${Core.get('pay_to') ? ` Please pay to ${Core.get('pay_to').replace(/\.$/, '')}.` : ' Please pay as soon as you can.'} If you have already paid, please send the reference. Thank you.${Core.get('phone') ? ` ${Core.get('phone')}` : ''}`;
  },
  remind(v) { const l = Core.lease(v); App.open({ title: `Reminder to ${l.name}`, body: () => App.fields([['msg', 'Message', 'area', { v: A.reminder(l), rows: 9, hint: 'You can change it before sending.' }]]) + `<div class="btns">${btn('sendMsg', 'WhatsApp', { v: 'wa|' + l.id })}${btn('sendMsg', 'SMS', { v: 'sms|' + l.id, c: 'alt' })}${btn('sendMsg', 'Another app', { v: 'other|' + l.id, c: 'alt' })}</div>` }); },
  sendMsg(v) { const [k, id] = v.split('|'), l = Core.lease(id), t = $('[name="msg"]', App.sheet.el).value; if (k === 'other') NB.shareText(t); else { if (!l.phone) fail('This tenant has no phone number.'); chk(NB.message(k, l.phone, t)); } Core.log('Reminder opened', `${l.name}, ${{ wa: 'WhatsApp', sms: 'SMS', other: 'another app' }[k]}`); },
  call(v) { chk(NB.message('call', Core.lease(v).phone, '')); }, callNo(v) { chk(NB.message('call', v, '')); },
  async statement(v) { const l = Core.lease(v), r = Reports.statement.f(0, 0, l.id); await share(fname(`Statement ${l.name}`, 'pdf'), await Files.report(r, 'Tenant statement', `As at ${niceDate(today())}`)); },

  // bills
  addBill(v) {
    Core.need('bills'); if (!Core.properties().length) return App.toast('Add a property first'); const m = addMonths(monthStart(today()), -1);
    App.form('Add bill', [['property_id', 'Property', 'select', { v, opts: propPick() }], ['kind', 'Bill', 'combo', { opts: BILLS }], ['amount', 'Amount (GH₵)', 'money'], ['from_d', 'From', 'date', { v: m, half: 1 }], ['to_d', 'To', 'date', { v: monthEnd(m), half: 1 }], ['due', 'Pay by', 'date', { hint: 'Optional' }], ['split', 'Who pays it', 'select', { v: 'people', opts: [['people', 'Tenants, by number of people'], ['equal', 'Tenants, equally'], ['units', 'Equally by unit, you pay for empty ones'], ['meter', 'Tenants, by their own meters'], ['none', 'You pay all of it']] }], ['paid', 'Already paid today', 'check'], ['method', 'Paid by', 'select', { opts: METHODS }]],
      o => { const { paid, method, ...x } = o, bill = { ...x, property_id: +x.property_id, due: x.due || null, note: '', paid_on: paid ? today() : null, method: paid ? method : null }; if (!x.kind) fail('Choose the kind of bill.'); if (!(x.amount > 0)) fail('Enter the bill amount.'); okDate(x.to_d, 'To'); if (x.from_d && x.from_d > x.to_d) fail('The bill\'s dates are the wrong way round.');
        const T = x.split === 'none' ? [] : Core.billTenants(bill.property_id, x.from_d, x.to_d); if (x.split !== 'none' && !T.length) fail('No tenants were in this property on those dates. Choose "You pay all of it".');
        if (!T.length) { Core.addBill(bill, []); return 'Bill added'; } A.shares(bill, T); return false; }, { ok: 'Next', live: el => { $('[data-f="method"]', el).hidden = !$('[name="paid"]', el).checked; } });
  },
  shares(bill, T) {
    const n = Core.units(bill.property_id).length, w = bill.split === 'people' ? T.map(l => l.people || 1) : T.map(() => 1), S = bill.split === 'units' ? Core.share(bill.amount, [...w, ...Array(Math.max(0, n - T.length)).fill(1)]).slice(0, T.length) : bill.split === 'meter' ? T.map(() => 0) : Core.share(bill.amount, w), meter = bill.split === 'meter', old = T.map(l => Core.lastReading(l.id, bill.kind));
    App.open({ title: `${bill.kind}, ${money(bill.amount)}`, body: () => `<p class="muted" style="margin-bottom:14px">${meter ? 'Enter each tenant\'s meter readings. The bill is divided by what they used.' : 'Check each share. You can change any amount, and you pay what is left.'}</p>${T.map((l, i) => `<h2>${h(l.name)}, ${h(l.unit)}</h2>${App.fields([...(meter ? [[`a${i}`, 'Last reading', 'num', { v: old[i] ?? '', half: 1 }], [`b${i}`, 'New reading', 'num', { half: 1 }]] : []), [`s${i}`, `Share (GH₵)${!meter && bill.split === 'people' ? `, ${plural(l.people || 1, 'person').replace('persons', 'people')}` : ''}`, 'money', { v: meter ? '' : S[i] }]])}`).join('')}<div id="left"></div>`, foot: () => btn('submit', 'Save bill', { c: 'full' }),
      live: (el, e) => { const g = k => $(`[name="${k}"]`, el); if (meter && e && /^[ab]\d/.test(e.target.name)) { const used = T.map((_, i) => Math.max(0, (+g('b' + i).value || 0) - (+g('a' + i).value || 0))); Core.share(bill.amount, used).forEach((x, i) => { g('s' + i).value = sum(used, u => u) ? (x / 100).toFixed(2) : ''; }); } const left = bill.amount - T.reduce((t, _, i) => t + toP(g('s' + i).value), 0); $('#left', el).innerHTML = kv('You pay', left < 0 ? `<span class="red">Shares are ${money(-left)} too much</span>` : money(left), 'big'); },
      submit: s => { const fs = T.flatMap((l, i) => [...(meter ? [[`a${i}`, `${l.name}, last reading`, 'num'], [`b${i}`, `${l.name}, new reading`, 'num']] : []), [`s${i}`, `${l.name}'s share`, 'money']]), o = App.read(s.el, fs); T.forEach((l, i) => { if (meter && o['b' + i] != null && o['a' + i] != null && o['b' + i] < o['a' + i]) fail(`${l.name}: the new reading is lower than the last one.`); }); Core.addBill(bill, T.map((l, i) => ({ lease_id: l.id, amount: o['s' + i] || 0, reading: meter ? o['b' + i] : null }))); App.closeAll(); App.refresh(); App.toast('Bill added and shared'); } });
  },
  payBill: v => App.form('Record payment of this bill', [['paid_on', 'Paid on', 'date', { v: today(), half: 1 }], ['method', 'Paid by', 'select', { opts: METHODS, half: 1 }], ['ref', 'Reference', 'text']], o => { Core.payBill(+v, o); return 'Bill marked as paid'; }),
  delBill: v => App.confirm('Remove this bill?', 'The tenants\' shares are taken off their accounts too.', 'Remove', () => { Core.voidBill(+v); App.stack.pop(); return 'Bill removed'; }, true),

  // repairs and expenses
  addJob(v) { A.jobForm(0, v); }, editJob(v) { A.jobForm(+v); },
  jobForm(id, at = '') {
    Core.need('repairs'); if (!Core.properties().length) return App.toast('Add a property first'); const j = id ? DB.one('SELECT * FROM jobs WHERE id=?', id) : {}, [p0, u0] = String(at).split('|'), P = Core.properties(), U = Core.units();
    const opts = P.flatMap(p => [...U.filter(u => u.property_id === p.id).map(u => [`${p.id}|${u.id}`, `${u.name}, ${p.name}`]), [`${p.id}|`, `${p.name}, whole building`]]);
    App.form(id ? 'Edit repair' : 'Report repair', [['title', 'What needs fixing', 'text', { v: j.title, ph: 'For example, kitchen tap leaking' }], ['where', 'Where', 'select', { v: id ? `${j.property_id}|${j.unit_id || ''}` : `${p0}|${u0 || ''}`, opts }], ['category', 'Type', 'combo', { v: j.category || '', opts: CATS }], ['urgent', 'Urgent', 'check', { v: j.urgent }], ['detail', 'Details', 'area', { v: j.detail }], ['reported', 'Reported on', 'date', { v: j.reported || today() }], ['worker', 'Worker', 'text', { v: j.worker, half: 1 }], ['worker_phone', 'Worker\'s phone', 'tel', { v: j.worker_phone, half: 1 }]],
      ({ where, ...o }) => { const [p, u] = where.split('|').map(Number); const n = Core.saveJob(id, { ...o, urgent: o.urgent ? 1 : 0, property_id: p, unit_id: u || null }); if (!id) setTimeout(() => { App.tab('repairs'); App.go('job', n); }, 0); return id ? 'Repair saved' : 'Repair reported'; });
  },
  jobSet(v) { const [id, s] = v.split('|'); if (s === 'cancelled') return App.confirm('Cancel this repair?', 'Any costs already added stay in your expenses.', 'Cancel the repair', () => { Core.jobStatus(+id, s); return 'Repair cancelled'; }, true); Core.jobStatus(+id, s); App.refresh(); },
  jobDone: v => App.form('Mark as finished', [['d', 'Finished on', 'date', { v: today() }]], o => { Core.jobStatus(+v, 'done', o.d); return Core.can('spend') && !Core.jobs().find(j => j.id === +v).cost ? 'Finished. Add the cost if there was one' : 'Repair finished'; }),
  jobCost(v) {
    const j = Core.jobs().find(x => x.id === +v);
    App.form('Add a cost', [['amount', 'Amount (GH₵)', 'money', { half: 1 }], ['date', 'Date', 'date', { v: today(), half: 1 }], ['note', 'What for', 'text', { ph: 'For example, parts and labour' }], ...(j.lease_id ? [['who', 'Who pays', 'select', { opts: [['landlord', 'You pay'], ['recharge', `You pay, ${j.tenant} pays you back`], ['tenant', `${j.tenant} paid, take it off their rent`]] }]] : []), ['method', 'Paid by', 'select', { opts: METHODS }]], o => { Core.jobCost(+v, { who: 'landlord', ...o }); return 'Cost added'; }, { live: el => { $('[data-f="method"]', el).hidden = $('[name="who"]', el)?.value === 'tenant'; } });
  },
  addExpense(v) { App.form('Add expense', [['category', 'What for', 'combo', { opts: EXP }], ['amount', 'Amount (GH₵)', 'money', { half: 1 }], ['date', 'Date', 'date', { v: today(), half: 1 }], ['property_id', 'Property', 'select', { v, opts: propPick(true) }], ['method', 'Paid by', 'select', { opts: METHODS }], ['note', 'Details', 'text']], o => { Core.addExpense({ ...o, property_id: +o.property_id || null }); return 'Expense added'; }); },
  expense(v) { const e = DB.one('SELECT e.*, p.name property, u.name staff FROM expenses e LEFT JOIN properties p ON p.id=e.property_id LEFT JOIN users u ON u.id=e.user_id WHERE e.id=?', +v); App.open({ title: e.category, body: () => `${kv('Amount', money(e.amount))}${kv('Date', niceDate(e.date))}${kv('Property', h(e.property || 'General'))}${kv('Paid by', METHOD[e.method])}${kv('Details', h(e.note))}${kv('Entered by', h(e.staff))}${Core.can('void') ? `<div class="btns">${btn('delExpense', 'Remove this expense', { v, c: 'danger' })}</div>` : ''}` }); },
  delExpense: v => App.confirm('Remove this expense?', 'If it was charged to a tenant or taken off their rent, that is undone too.', 'Remove', () => { Core.voidExpense(+v); App.closeAll(); return 'Expense removed'; }, true),

  // photos
  shoot(v) { A.getPic(v, true); }, choose(v) { A.getPic(v, false); },
  getPic(v, cam) { const [k, ref] = v.split('|'); askFile(async f => { const d = await App.shrink(f, k === 'job' ? 1300 : 1700); Core.addPhoto(k, +ref, d); App.refresh(); App.toast('Photo added'); }, 'image/*', cam); },
  pic(v) { App.open({ title: 'Photo', body: () => `<img class="full" data-pic="${v}" alt="Photo">`, foot: () => `<div class="btns" style="margin:0">${btn('picShare', 'Share', { v, c: 'alt' })}${btn('picDel', 'Delete', { v, c: 'danger' })}</div>` }); },
  picShare: v => share(`RentWise photo ${v}.jpg`, Core.photo(+v).split(',')[1]), picDel: v => App.confirm('Delete this photo?', 'This cannot be undone.', 'Delete', () => { DB.run('DELETE FROM photos WHERE id=?', +v); Core.log('Photo deleted'); App.closeAll(); return 'Photo deleted'; }, true),

  // reports
  async repPdf() { const c = App.cur; await share(fname(c.title, 'pdf'), await Files.report(c.r, c.title, c.sub)); }, async repPrint() { const c = App.cur; NB.printPdf(c.title, await Files.report(c.r, c.title, c.sub)); }, async repXls() { const c = App.cur; await share(fname(c.title, 'xlsx'), Files.xlsx(c.r, c.title, c.sub)); },

  // staff, settings, backup
  editUser(v) { const u = v ? DB.one('SELECT * FROM users WHERE id=?', +v) : { active: 1, role: 'caretaker' }; App.form(v ? 'Edit staff' : 'Add staff', [['name', 'Name', 'text', { v: u.name }], ['role', 'Role', 'select', { v: u.role, opts: Object.entries(ROLES).map(([k, r]) => [k, r.name]) }], ['pin', v ? 'New PIN' : 'PIN', 'pin', { hint: v ? 'Leave empty to keep the current PIN' : '4 to 6 digits' }], ['active', 'Can sign in', 'check', { v: u.active }]], async o => { await Core.saveUser(+v || 0, o); if (+v === Core.user.id) Core.user = DB.one('SELECT * FROM users WHERE id=?', +v); return 'Staff saved'; }); },
  saveSet: (o, what) => { DB.tx(() => { Object.entries(o).forEach(([k, v]) => Core.set(k, v ?? '')); Core.log(what); }); return 'Saved'; },
  setBusiness: () => App.form('Receipt details', [['business', 'Name on receipts', 'text', { v: Core.get('business') }], ['phone', 'Phone', 'tel', { v: Core.get('phone') }], ['address', 'Location', 'text', { v: Core.get('address') }], ['owner_name', 'Landlord\'s name on agreements', 'text', { v: Core.get('owner_name'), hint: 'Used for properties that are your own.' }], ['footer', 'Message at the end of receipts', 'text', { v: Core.get('footer') }]], o => { if (!o.business) fail('Enter the name to show on receipts.'); return A.saveSet(o, 'Receipt details changed'); }),
  setPay: () => App.form('How tenants pay you', [['pay_to', 'Payment details', 'area', { v: Core.get('pay_to'), ph: 'For example, MTN MoMo 024 000 0000, Ama Mensah', hint: 'Added to rent reminders.' }]], o => A.saveSet(o, 'Payment details changed')),
  setRules: () => App.form('House rules', [['rules', 'Extra terms for every agreement', 'area', { v: Core.get('rules'), rows: 8, hint: 'Put each rule on its own line.' }]], o => A.saveSet(o, 'House rules changed')),
  setLimits: () => App.form('Limits and rent tax', [['grace', 'Days before unpaid rent counts as overdue', 'int', { v: Core.get('grace', '7') }], ['end_warn', 'Warn this many days before an agreement ends', 'int', { v: Core.get('end_warn', '60') }], ['adv_max', 'Most months of rent to ask for in advance', 'int', { v: Core.get('adv_max', '6'), hint: 'The Rent Act limit is 6. Change this only if the law changes.' }], ['tax_res', 'Rent tax on homes, %', 'int', { v: Core.get('tax_res', '8'), half: 1 }], ['tax_com', 'Rent tax on business, %', 'int', { v: Core.get('tax_com', '15'), half: 1 }]], o => { if (Object.values(o).some(x => x === null)) fail('Fill in every box.'); if (o.tax_res > 100 || o.tax_com > 100) fail('Tax cannot be more than 100%.'); return A.saveSet(o, 'Limits changed'); }),
  backupSave() { App.saving = () => { Core.set('last_backup', today()); Core.log('Backup saved'); App.refresh(); }; NB.saveFile(`RentWise backup ${today()}.json`, b64text(Core.dump())); },
  backupShare() { chk(NB.shareFile(`RentWise backup ${today()}.json`, b64text(Core.dump()))); Core.set('last_backup', today()); Core.log('Backup shared'); App.refresh(); },
  restoreFile: () => askFile(async f => A.doRestore(await f.text())), restoreAuto: v => A.doRestore(NB.backupRead(v)),
  doRestore(t) {
    let o; try { o = JSON.parse(t); } catch (e) { } if (!o || o.app !== 'RentWise') return App.toast('This is not a RentWise backup file');
    App.open({ title: 'Restore this backup?', body: () => `<p>${h(o.business)}, made ${niceDate(o.made)} ${h(String(o.made).slice(11, 16))}.</p><p>Everything now in the app will be replaced, including PINs.</p>`, foot: () => btn('submit', 'Restore', { c: 'full danger' }), submit: () => { if (Core.user) chk(NB.backupWrite(`auto-${today()}-before-restore.json`, Core.dump(false))); Core.restore(t); App.closeAll(); App.lock(); App.toast('Backup restored. Sign in'); } });
  }
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b || App.working) return; const f = A[b.dataset.a]; if (!f) return; e.preventDefault(); App.working = true;
  try { await f(b.dataset.v); } catch (x) { App.error(x.message); } finally { App.working = false; }
});
const live = e => { const s = App.sheet; if (s?.live && s.el.contains(e.target)) s.live(s.el, e); };
document.addEventListener('input', e => {
  const k = e.target.dataset.i, v = e.target.value; if (k === 'tq') { App.cur.q = v; $('#res').innerHTML = Views.tenants.res(App.cur); } if (k === 'pq') $('#pres').innerHTML = App.sheet.res(v); live(e);
});
document.addEventListener('change', e => {
  const k = e.target.dataset.i; if (k === 'combo') { const x = $(`[name="${e.target.name}__o"]`, App.sheet.el); x.hidden = e.target.value !== '__other'; if (!x.hidden) x.focus(); } if (k === 'rprop') { App.cur.pid = +e.target.value; App.refresh(); } live(e);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && App.sheet) App.close(); if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) App.away = Date.now(); else if (!App.locked && App.away && Date.now() - App.away > 300000) App.lock(); });
window.App = App;
App.start();
