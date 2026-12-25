'use strict';
/* PDF, Excel, receipts and the tenancy agreement */
const load = src => load[src] = load[src] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete load[src]; no(new Error('Could not load ' + src)); }; document.head.append(s); });
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
const b64text = t => b64(new TextEncoder().encode(t));
const cell = (v, t) => v == null ? '' : t === 'm' ? cedis(v) : t === 'i' ? Number(v).toLocaleString('en-GB') : t === 'p' ? v + '%' : t === 'd' ? niceDate(v) : String(v);
const sums = r => r.sum && r.rows.length ? r.cols.map(([, t], i) => i === 0 ? 'Total' : 'mi'.includes(t) && !(r.nosum || []).includes(i) ? r.rows.reduce((a, x) => a + (x[i] || 0), 0) : null) : null;
const GREEN = [18, 63, 55];
const words = p => { // GH₵1,250.50 -> One thousand, two hundred and fifty Ghana cedis, fifty pesewas
  const A = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], T = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const two = n => n < 20 ? A[n] : T[Math.floor(n / 10)] + (n % 10 ? '-' + A[n % 10] : ''), three = n => { const h = Math.floor(n / 100), r = n % 100; return [h && A[h] + ' hundred', r && two(r)].filter(Boolean).join(' and '); };
  const c = Math.floor(p / 100), q = p % 100, g = [[Math.floor(c / 1e6), 'million'], [Math.floor(c / 1e3) % 1000, 'thousand']].filter(x => x[0]).map(x => three(x[0]) + ' ' + x[1]), r = c % 1000;
  let s = g.join(', '); if (r) s += (s ? (r < 100 ? ' and ' : ', ') : '') + three(r); s = `${s || 'zero'} Ghana ${c === 1 ? 'cedi' : 'cedis'}${q ? `, ${two(q)} ${q === 1 ? 'pesewa' : 'pesewas'}` : ''}`;
  return s[0].toUpperCase() + s.slice(1);
};

const Files = {
  async doc(opt) {
    await load('vendor/jspdf.js'); await load('vendor/autotable.js');
    const d = new jspdf.jsPDF({ compress: true, ...opt });
    for (const [w, n] of [[400, 'normal'], [700, 'bold']]) {
      Files['f' + w] = Files['f' + w] || b64(await (await fetch(`vendor/pdf-${w}.ttf`)).arrayBuffer());
      d.addFileToVFS(`p${w}.ttf`, Files['f' + w]); d.addFont(`p${w}.ttf`, 'Body', n);
    }
    d.setFont('Body', 'normal'); return d;
  },
  head(d, title, x = 14) {
    d.setFont('Body', 'bold').setFontSize(16).setTextColor(...GREEN).text(Core.get('business'), x, 18);
    d.setFont('Body', 'normal').setFontSize(9.5).setTextColor(90).text([Core.get('address'), Core.get('phone')].filter(Boolean).join('   '), x, 23.5);
    d.setFont('Body', 'bold').setFontSize(13).setTextColor(30).text(title, x, 33); d.setFont('Body', 'normal');
  },
  pages(d) { const n = d.getNumberOfPages(), W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(); for (let i = 1; i <= n; i++) d.setPage(i).setFont('Body', 'normal').setFontSize(9).setTextColor(90).text(`Page ${i} of ${n}`, W - 14, H - 8, { align: 'right' }); },
  async report(r, title, sub) {
    const d = await Files.doc({ orientation: r.cols.length > 6 ? 'landscape' : 'portrait' }), W = d.internal.pageSize.getWidth(); Files.head(d, title);
    d.setFontSize(10).setTextColor(90).text(`${sub ? sub + '. ' : ''}${r.cols.some(c => c[1] === 'm') ? 'Amounts in GH₵. ' : ''}Printed ${niceDate(today())}.`, 14, 39);
    let y = 44; if (r.head) { const L = d.splitTextToSize(r.head, W - 28); d.text(L, 14, y + 1); y += L.length * 4.6 + 2; }
    const t = sums(r), num = i => 'mip'.includes(r.cols[i][1]);
    d.autoTable({
      startY: y, head: [r.cols.map(c => c[0])], body: r.rows.map(x => x.map((v, i) => cell(v, r.cols[i][1]))), foot: t ? [t.map((v, i) => i ? cell(v, r.cols[i][1]) : v)] : [], showFoot: 'lastPage',
      theme: 'plain', styles: { font: 'Body', fontSize: 9, cellPadding: 1.8, lineColor: [215, 222, 218], lineWidth: { bottom: .2 } }, headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' }, footStyles: { fontStyle: 'bold' },
      didParseCell: c => { if (num(c.column.index)) c.cell.styles.halign = 'right'; if (c.section === 'body' && (r.strong || []).includes(c.row.index)) c.cell.styles.fontStyle = 'bold'; }
    });
    if (r.note) { const L = d.splitTextToSize(r.note, W - 28); let ny = d.lastAutoTable.finalY + 7; if (ny + L.length * 4.4 > d.internal.pageSize.getHeight() - 14) { d.addPage(); ny = 18; } d.setFont('Body', 'normal').setFontSize(9).setTextColor(90).text(L, 14, ny); }
    Files.pages(d); return b64(d.output('arraybuffer'));
  },

  // ---- receipt ----
  coversText: r => r.covers ? span(...r.covers) : '',
  receiptRows(r) {
    return [['Received from', r.l.name], ['For', `${r.l.unit}, ${r.l.property}`], ...(r.rent > 0 && r.bills > 0 ? [['Rent', money(r.rent)], ['Bills and charges', money(r.bills)]] : r.bills > 0 ? [['For', 'Bills and other charges']] : []),
      ...(r.covers ? [['Rent for', Files.coversText(r)]] : r.rent > 0 ? [['Rent', 'Part payment']] : []), ['Paid by', `${METHOD[r.method]}${r.ref ? `, ${r.ref}` : ''}`], ...(r.note ? [['Note', r.note]] : []), ['Still owed after this payment', r.owed > 0 ? money(r.owed) : 'Nothing'], ['Received by', r.staff || '']];
  },
  receiptText: r => [Core.get('business'), Core.get('phone'), '', `Receipt ${r.no}, ${niceDate(r.date)}`, `Amount: ${money(r.amount)}`, ...Files.receiptRows(r).map(x => x.join(': ')), r.void ? 'CANCELLED' : '', '', Core.get('footer')].filter((x, i, a) => x || a[i - 1]).join('\n').trim(),
  async receipt(r) {
    const d = await Files.doc({ format: 'a5' }), W = d.internal.pageSize.getWidth(), R = W - 14; Files.head(d, 'Receipt');
    d.setFontSize(11).setTextColor(30).text(r.no, R, 28, { align: 'right' }).text(niceDate(r.date), R, 33, { align: 'right' });
    d.setDrawColor(...GREEN).setLineWidth(.5).line(14, 38, R, 38);
    d.setFont('Body', 'bold').setFontSize(24).setTextColor(...GREEN).text(money(r.amount), 14, 51);
    d.setFont('Body', 'normal').setFontSize(10).setTextColor(90); const w = d.splitTextToSize(words(Math.abs(r.amount)), R - 14); d.text(w, 14, 57.5); let y = 66 + (w.length - 1) * 4.5;
    for (const [k, v] of Files.receiptRows(r)) {
      d.setFontSize(10).setTextColor(90); const K = d.splitTextToSize(k, 40); d.text(K, 14, y); d.setTextColor(20).setFont('Body', 'bold'); const V = d.splitTextToSize(String(v), R - 58); d.text(V, 58, y); d.setFont('Body', 'normal'); y += Math.max(K.length, V.length) * 4.8 + 3.2;
      d.setDrawColor(215, 222, 218).setLineWidth(.2).line(14, y - 5, R, y - 5);
    }
    if (r.void) d.setFont('Body', 'bold').setFontSize(40).setTextColor(180, 50, 40).text('CANCELLED', W / 2, 130, { align: 'center', angle: 20 });
    y = Math.max(y + 12, 172); if (y > 196) y = 196; d.setDrawColor(60).setLineWidth(.3).line(14, y, 74, y).setFont('Body', 'normal').setFontSize(9).setTextColor(90).text('Signature', 14, y + 4.5);
    if (Core.get('footer')) d.text(Core.get('footer'), R, y + 4.5, { align: 'right', maxWidth: 55 });
    return b64(d.output('arraybuffer'));
  },

  // ---- tenancy agreement ----
  // Plain wording for the owner to have checked. It adds nothing the landlord may do that the Rent Act does not allow.
  agreementParts(l) {
    const p = DB.one('SELECT * FROM properties WHERE id=?', l.property_id), u = DB.one('SELECT * FROM units WHERE id=?', l.unit_id), t = DB.one('SELECT * FROM tenants WHERE id=?', l.tenant_id), m = l.terms[l.terms.length - 1];
    const owner = p.landlord || Core.get('owner_name') || Core.get('business'), agent = p.landlord && p.landlord !== Core.get('business') ? Core.get('business') : '', com = u.purpose === 'com';
    const months = (() => { let n = 0; while (addDays(addMonths(m.start, n + 1), -1) <= m.end) n++; return addDays(addMonths(m.start, n), -1) === m.end ? plural(n, 'month') : ''; })(), each = m.freq === 1 ? 'every month' : FREQ[m.freq].toLowerCase();
    const clauses = [
      ['The premises', `The landlord lets to the tenant ${u.name}${u.kind ? ` (${u.kind.toLowerCase()})` : ''} at ${[p.name, p.address, p.gps].filter(Boolean).join(', ')}. The premises are to be used ${com ? 'for the tenant\'s business' : 'as a home for the tenant and their household'} only.`],
      ['The term', `The tenancy runs from ${niceDate(m.start)} to ${niceDate(m.end)}${months ? ` (${months})` : ''}. It may be renewed if both sides agree in writing before it ends.`],
      ['Rent', `The rent is ${money(m.rent)} a month. It is paid ${each}, ${m.freq === 1 ? '' : `${money(m.rent * m.freq)} each time, `}in advance, starting on ${niceDate(m.start)}. The landlord gives a receipt for every payment.`],
      ...(l.deposit > 0 ? [['Security deposit', `The tenant pays a security deposit of ${money(l.deposit)}. The landlord returns it when the tenant leaves, less any unpaid rent or bills and the cost of damage beyond fair wear and tear. The landlord gives the tenant a written list of anything taken off.`]] : []),
      ['Electricity, water and other services', `The tenant pays for the electricity, water, waste collection and other services they use.${u.power_meter ? ` Electricity meter: ${u.power_meter}.` : ''}${u.water_meter ? ` Water meter: ${u.water_meter}.` : ''} Where a bill is shared, the landlord shows the tenant the bill and how it was divided.`],
      ['The landlord agrees to', 'keep the roof, structure, outside walls and main pipes and wiring in good repair; let the tenant live in or use the premises without disturbance while the rent is paid and this agreement is kept; and give reasonable notice before coming in, except in an emergency.'],
      ['The tenant agrees to', 'pay the rent on time; keep the inside of the premises clean and in good condition; report damage and faults promptly; repair damage they or their visitors cause; make no structural changes without the landlord\'s written consent; not sublet or hand over the premises without the landlord\'s written consent; and not cause a nuisance or use the premises for anything unlawful.'],
      ['Ending the tenancy', `Either side may end the tenancy by giving the other ${plural(l.notice || 1, 'month')}' written notice`.replace("month' ", "month's ") + '. When the tenancy ends the tenant returns the keys and leaves the premises in the condition they were in at the start, apart from fair wear and tear. Rent paid for time after the tenant leaves is returned.'],
      ['The law', 'This agreement is made under the laws of Ghana. Nothing in it takes away any right either side has under the Rent Act, 1963 (Act 220), as amended. If they cannot settle a disagreement between themselves, either side may take it to the Rent Control Department.'],
      ...([Core.get('rules'), l.extra].filter(Boolean).length ? [['Other terms', [Core.get('rules'), l.extra].filter(Boolean).join('\n')]] : [])
    ];
    return { owner, agent, p, u, t, m, clauses };
  },
  async agreement(l) {
    const a = Files.agreementParts(l), d = await Files.doc({}), W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(), X = 20, inner = W - 40; let y = 24;
    const need = n => { if (y + n > H - 18) { d.addPage(); y = 22; } };
    const para = (t, o = {}) => { d.setFont('Body', o.b ? 'bold' : 'normal').setFontSize(o.z || 11).setTextColor(20); const L = d.splitTextToSize(t, inner - (o.x || 0)), h = (o.z || 11) * .47; for (const s of L) { need(h); d.text(s, X + (o.x || 0), y); y += h; } y += o.gap ?? 2.5; };
    d.setFont('Body', 'bold').setFontSize(20).setTextColor(...GREEN).text('Tenancy agreement', W / 2, y, { align: 'center' }); y += 9;
    d.setFont('Body', 'normal').setFontSize(11).setTextColor(90).text(`${a.u.name}, ${a.p.name}`, W / 2, y, { align: 'center' }); y += 12;
    para('This agreement is made on ______ day of ____________________ 20______ between:');
    para(`The landlord: ${a.owner}${a.p.landlord_address || (!a.p.landlord && Core.get('address')) ? `, of ${a.p.landlord_address || Core.get('address')}` : ''}${a.p.landlord_phone || (!a.p.landlord && Core.get('phone')) ? `, telephone ${a.p.landlord_phone || Core.get('phone')}` : ''}${a.agent ? `, acting through their agent ${a.agent}${Core.get('phone') ? `, telephone ${Core.get('phone')}` : ''}` : ''}.`, { x: 6 });
    para(`The tenant: ${a.t.name}${a.t.phone ? `, telephone ${a.t.phone}` : ''}${a.t.id_no ? `, ${a.t.id_type || 'ID'} number ${a.t.id_no}` : ''}.`, { x: 6, gap: 5 });
    a.clauses.forEach(([h, t], i) => { need(16); para(`${i + 1}. ${h}`, { b: 1, gap: .8 }); t.split('\n').forEach(s => para(s, { x: 6, gap: 1.2 })); y += 2.6; });
    need(82); y += 3; para('Signed by both sides in front of their witnesses:', { gap: 9 });
    const sign = (x, who, name, yy) => { d.setDrawColor(70).setLineWidth(.3); d.setFont('Body', 'bold').setFontSize(10.5).setTextColor(20).text(who, x, yy); d.setFont('Body', 'normal').setFontSize(10); [['Name', name], ['Signature', ''], ['Date', '']].forEach(([k, v], i) => { const q = yy + 9 + i * 9; d.setTextColor(90).text(k, x, q); d.setTextColor(20); if (v) d.text(d.splitTextToSize(v, 55)[0], x + 20, q); d.line(x + 19, q + 1.2, x + 78, q + 1.2); }); };
    sign(X, a.agent ? 'For the landlord' : 'Landlord', a.agent ? '' : a.owner, y); sign(X + 90, 'Tenant', a.t.name, y); sign(X, "Landlord's witness", '', y + 38); sign(X + 90, "Tenant's witness", '', y + 38);
    Files.pages(d); return b64(d.output('arraybuffer'));
  },

  // ---- advert for a vacant room ----
  // Leaves out the building and room names, so it does not tell strangers exactly which room stands empty.
  advert(u) {
    const p = DB.one('SELECT * FROM properties WHERE id=?', u.property_id), kind = u.kind || (u.purpose === 'com' ? 'Business space' : 'Room');
    return { title: `${kind} to let`, place: p.address || '', rent: `${money(u.rent).replace('.00', '')} a month`, feats: (u.feats || '').split('|').filter(Boolean), more: [u.ad, u.ask_deposit ? `Deposit ${money(u.ask_deposit).replace('.00', '')}` : '', u.ask_adv ? `${plural(u.ask_adv, 'month')} rent in advance` : ''].filter(Boolean), when: u.ready === 0 && !u.free_on ? 'Available soon' : u.free_on ? `Available from ${niceDate(u.free_on)}` : 'Available now', who: Core.get('business'), phone: Core.get('phone') };
  },
  advertText(u) { const a = Files.advert(u); return [a.title, a.place, '', `Rent: ${a.rent}`, a.when, '', ...(a.feats.length ? [a.feats.join(', ')] : []), ...a.more, '', `${a.phone ? `Call or WhatsApp ${a.phone}` : 'Contact us'}, ${a.who}`].filter((x, i, l) => x || l[i - 1]).join('\n').trim(); },
  async poster(u) { // one picture for WhatsApp status and Facebook
    const a = Files.advert(u), W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'), G = '#123F37', Y = '#F5C04E', M = 64; c.width = W; c.height = H;
    await Promise.all([400, 600, 700].map(w => document.fonts.load(`${w} 40px Archivo`, 'GH₵ a')));
    x.fillStyle = G; x.fillRect(0, 0, W, H); const ph = Core.photos('unit', u.id)[0], top = 690;
    if (ph) { const i = new Image(); i.src = Core.photo(ph.id); await i.decode(); const k = Math.max(W / i.width, top / i.height), w = i.width * k, q = i.height * k; x.save(); x.beginPath(); x.rect(0, 0, W, top); x.clip(); x.drawImage(i, (W - w) / 2, (top - q) / 2, w, q); x.restore(); }
    else { x.fillStyle = '#2F7466'; x.fillRect(250, 170, 580, top - 170); x.fillStyle = '#F4F7F5'; x.fillRect(215, 120, 650, 50); [[310, 240], [480, 240], [650, 240], [310, 430], [650, 430]].forEach(([l, t], i) => { x.fillStyle = i === 2 ? Y : '#0C2D27'; x.fillRect(l, t, 120, 135); }); x.fillStyle = '#F4F7F5'; x.fillRect(480, 450, 120, top - 450); }
    x.fillStyle = Y; x.fillRect(0, top, W, 10); let y = top + 92; const f = (w, z, col) => { x.font = `${w} ${z}px Archivo, sans-serif`; x.fillStyle = col; };
    const wrap = (t, max) => { const out = []; let l = ''; for (const w of t.split(/\s+/)) { if (l && x.measureText(l + ' ' + w).width > W - 2 * M) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; } out.push(l); if (out.length > max) { out.length = max; out[max - 1] += '...'; } return out; };
    f(700, 70, '#fff'); wrap(a.title, 1).forEach(s => { x.fillText(s, M, y); y += 76; }); y -= 14;
    if (a.place) { f(400, 40, '#D5E5DF'); x.fillText(wrap(a.place, 1)[0], M, y); y += 84; } else y += 24;
    f(700, 64, Y); x.fillText(a.rent, M, y); y += 58; f(600, 38, '#fff'); x.fillText(a.when, M, y); y += 62;
    f(400, 36, '#D5E5DF'); wrap([a.feats.join(', '), ...a.more].filter(Boolean).join('. ').replace(/\s*\n\s*/g, ' ').replace(/\.\. /g, '. '), 3).forEach(s => { if (s) { x.fillText(s, M, y); y += 48; } });
    f(700, 46, '#fff'); x.fillText(a.phone ? `Call or WhatsApp ${a.phone}` : a.who, M, H - 78); if (a.phone) { f(400, 32, '#D5E5DF'); x.fillText(wrap(a.who, 1)[0], M, H - 34); }
    return c.toDataURL('image/jpeg', .88).split(',')[1];
  },

  // ---- minimal .xlsx (stored zip) ----
  zip(files) {
    const T = Files.crcT = Files.crcT || Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
    const out = [], cen = []; let off = 0, e = new TextEncoder();
    const rec = (sig, f) => { const a = new Uint8Array(f.reduce((s, x) => s + x[1], 0) + 4), v = new DataView(a.buffer); v.setUint32(0, sig, true); let p = 4; for (const [val, n] of f) { n === 2 ? v.setUint16(p, val, true) : v.setUint32(p, val, true); p += n; } return a; };
    for (const [name, text] of files) {
      const n = e.encode(name), d = e.encode(text); let c = ~0; for (const b of d) c = T[(c ^ b) & 255] ^ (c >>> 8); c = ~c >>> 0;
      const common = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5A21, 2], [c, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
      const l = rec(0x04034b50, common); out.push(l, n, d); cen.push(rec(0x02014b50, [[20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [off, 4]]), n); off += l.length + n.length + d.length;
    }
    const cs = cen.reduce((s, x) => s + x.length, 0); const all = [...out, ...cen, rec(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [cs, 4], [off, 4], [0, 2]])];
    const r = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let p = 0; all.forEach(x => { r.set(x, p); p += x.length; }); return r;
  },
  xlsx(r, title, sub) {
    const x = s => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const col = i => String.fromCharCode(65 + i), str = (ref, v, s = 0) => `<c r="${ref}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
    const day = s => Math.round((Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5);
    const val = (v, t, ref, bold) => v == null || v === '' ? '' : t === 'm' ? `<c r="${ref}" s="${bold ? 4 : 2}"><v>${v / 100}</v></c>` : t === 'p' ? `<c r="${ref}" s="6"><v>${v / 100}</v></c>` : t === 'i' ? `<c r="${ref}" s="${bold ? 5 : 3}"><v>${v}</v></c>` : t === 'd' ? `<c r="${ref}" s="7"><v>${day(v)}</v></c>` : str(ref, v, bold ? 1 : 0);
    const rows = [`<row r="1">${str('A1', Core.get('business'), 1)}</row>`, `<row r="2">${str('A2', title, 1)}</row>`, `<row r="3">${str('A3', [r.head, (sub ? sub + '. ' : '') + 'Amounts in Ghana cedis.'].filter(Boolean).join(' '))}</row>`, `<row r="5">${r.cols.map((c, i) => str(col(i) + 5, c[0], 1)).join('')}</row>`];
    let n = 6; r.rows.forEach((w, k) => { rows.push(`<row r="${n}">${w.map((v, i) => val(v, r.cols[i][1], col(i) + n, (r.strong || []).includes(k))).join('')}</row>`); n++; });
    const t = sums(r); if (t) rows.push(`<row r="${n++}">${t.map((v, i) => i === 0 ? str('A' + (n - 1), 'Total', 1) : v == null ? '' : `<c r="${col(i)}${n - 1}" s="${r.cols[i][1] === 'm' ? 4 : 5}"><f>SUM(${col(i)}6:${col(i)}${n - 2})</f><v>${r.cols[i][1] === 'm' ? v / 100 : v}</v></c>`).join('')}</row>`);
    if (r.note) rows.push(`<row r="${n + 1}">${str('A' + (n + 1), r.note)}</row>`);
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', M = NS + 'spreadsheetml/2006/main', RT = NS + 'officeDocument/2006/relationships';
    const xf = (nf, f) => `<xf numFmtId="${nf}" fontId="${f}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>`;
    return b64(Files.zip([
      ['[Content_Types].xml', `${H}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ['_rels/.rels', `${H}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="r1" Type="${RT}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${H}<workbook xmlns="${M}" xmlns:r="${RT}"><sheets><sheet name="${x(title.replace(/[\\/?*:\[\]]/g, ' ').slice(0, 31))}" sheetId="1" r:id="r1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="r1" Type="${RT}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="${RT}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${H}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8">${xf(0, 0)}${xf(0, 1)}${xf(4, 0)}${xf(3, 0)}${xf(4, 1)}${xf(3, 1)}${xf(10, 0)}${xf(14, 0)}</cellXfs></styleSheet>`],
      ['xl/worksheets/sheet1.xml', `${H}<worksheet xmlns="${M}"><cols>${r.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${i ? (c[1] === 't' ? 22 : 16) : 30}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData></worksheet>`]
    ]));
  }
};

/* ---------- reports: each returns { cols: [[title, type]], rows, sum, note }. Types: t text, m money, i whole number, p percent, d date ---------- */
const only = (L, pid) => pid ? L.filter(l => l.property_id === pid) : L;
const Reports = {
  roll: { name: 'Rent roll', about: 'Every unit, its tenant, rent and balance', f: (a, b, pid) => ({ cols: [['Unit', 't'], ['Property', 't'], ['Tenant', 't'], ['Phone', 't'], ['Rent a month', 'm'], ['Paid to', 'd'], ['Agreement ends', 'd'], ['Owed', 'm']], sum: 1, rows: Core.units(pid).map(u => { const l = u.lease; return [u.name, u.property, l ? l.name : u.coming ? `Vacant, ${u.coming.name} from ${short(u.coming.start)}` : 'Vacant', l ? l.phone : '', l ? l.term.rent : null, l ? l.b.paidTo : null, l ? l.end : null, l ? l.b.owed : null]; }) }) },
  arrears: { name: 'Arrears', about: 'Who owes, how much and for how long', f: (a, b, pid) => {
    const L = only(Core.book().list, pid).filter(l => l.b.owed > 0).sort((x, y) => y.b.owed - x.b.owed), age = (l, lo, hi) => sum(l.b.items.filter(i => { const n = between(i.due, today()); return n >= lo && n <= hi; }), i => i.owed) || null;
    return { cols: [['Tenant', 't'], ['Total owed', 'm'], ['Unit', 't'], ['Phone', 't'], ['30 days or less', 'm'], ['31 to 60 days', 'm'], ['61 to 90 days', 'm'], ['Over 90 days', 'm']], sum: 1, rows: L.map(l => [l.name + (l.state === 'past' ? ' (left)' : ''), l.b.owed, `${l.unit}, ${l.property}`, l.phone, age(l, 0, 30), age(l, 31, 60), age(l, 61, 90), age(l, 91, 1e6)]), note: 'Days are counted from the date each amount was due. Payments settle the oldest amount first.' };
  } },
  collected: { name: 'Money received', about: 'Every payment, with receipt numbers', range: 1, f: (a, b, pid) => { const R = only(Core.book().list, pid).flatMap(l => l.payments.filter(p => p.date >= a && p.date <= b).map(p => ({ ...p, l }))).sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : x.id - y.id); return { cols: [['Receipt', 't'], ['Date', 'd'], ['Tenant', 't'], ['Unit', 't'], ['Method', 't'], ['Rent', 'm'], ['Bills and charges', 'm'], ['Total', 'm']], sum: 1, rows: R.map(p => [rno(p.id), p.date, p.l.name, `${p.l.unit}, ${p.l.property}`, METHOD[p.method] + (p.ref ? ` ${p.ref}` : ''), p.amount - p.bills, p.bills, p.amount]), note: 'Security deposits are not included, because they belong to the tenant until they are used.' }; } },
  profit: { name: 'Property profit', about: 'Income, costs and profit for each property', range: 1, owner: 1, basis: 1, f: (a, b, pid, basis) => {
    const R = Core.profit(a, b, basis).filter(r => !pid || r.id === pid);
    return { cols: [['Property', 't'], ['Rent', 'm'], ['Bills recovered', 'm'], ['Costs', 'm'], ['Management fee', 'm'], ['Profit', 'm'], ['Profit as % of income', 'p']], sum: 1, nosum: [6], rows: R.map(r => [r.name, r.rent, r.bills, r.cost, r.fee, r.net, r.income > 0 ? Math.round(r.net / r.income * 100) : null]), chart: R.map(r => [r.name, r.income, r.cost + r.fee, r.net]), note: basis === 'cash' ? 'Counts money when it was received and paid. Rent paid months ahead all counts on the day it came in; switch to Rent earned to spread it.' : 'Counts rent for the days in these dates, whether or not it has been paid, and bills by the date they run to.' };
  } },
  landlord: { name: 'Landlord statement', about: 'What was collected, spent and is due to the property owner', range: 1, owner: 1, one: 1, f: (a, b, pid) => {
    const r = Core.profit(a, b, 'cash').find(x => x.id === pid), p = DB.one('SELECT * FROM properties WHERE id=?', pid), rows = [];
    only(Core.book().list, pid).forEach(l => { const s = sum(l.payments.filter(x => x.date >= a && x.date <= b), x => x.amount); if (s) rows.push([`${l.name}, ${l.unit}`, s, null]); });
    const n = rows.length; rows.push(['Total received', r?.income || 0, null]); Object.entries(r?.costs || {}).forEach(([k, v]) => rows.push([k, null, v])); if (r?.fee) rows.push([`Management fee, ${p.fee}% of rent`, null, r.fee]);
    rows.push(['Total costs', null, (r?.cost || 0) + (r?.fee || 0)], ['Balance due to the landlord', r?.net || 0, null]);
    return { cols: [['Item', 't'], ['Received', 'm'], ['Paid out', 'm']], rows, strong: [n, rows.length - 2, rows.length - 1], head: `Property: ${p.name}.${p.landlord ? ` Landlord: ${p.landlord}.` : ''}` };
  } },
  expenses: { name: 'Expenses', about: 'Money spent, by date and category', range: 1, f: (a, b, pid) => ({ cols: [['Category', 't'], ['Date', 'd'], ['Property', 't'], ['Details', 't'], ['Method', 't'], ['Amount', 'm']], sum: 1, rows: DB.q(`SELECT e.*, p.name property, u.name unit FROM expenses e LEFT JOIN properties p ON p.id=e.property_id LEFT JOIN units u ON u.id=e.unit_id WHERE e.void=0 AND e.date>=? AND e.date<=? ${pid ? 'AND e.property_id=?' : ''} ORDER BY e.date, e.id`, a, b, ...(pid ? [pid] : [])).map(e => [e.category, e.date, e.property ? [e.unit, e.property].filter(Boolean).join(', ') : 'General', e.note, METHOD[e.method] || '', e.amount]), note: 'Utility bills are in their own report.' }) },
  bills: { name: 'Utility bills', about: 'Bills, tenants\' shares and what you paid', range: 1, f: (a, b, pid) => ({ cols: [['Bill', 't'], ['Property', 't'], ['Up to', 'd'], ['Amount', 'm'], ['Tenants\' share', 'm'], ['Your share', 'm'], ['Paid on', 'd']], sum: 1, rows: Core.bills().filter(x => x.to_d >= a && x.to_d <= b && (!pid || x.property_id === pid)).reverse().map(x => [x.kind, x.property, x.to_d, x.amount, x.shared, x.amount - x.shared, x.paid_on]) }) },
  ending: { name: 'Agreements by end date', about: 'What to renew next', f: (a, b, pid) => ({ cols: [['Tenant', 't'], ['Unit', 't'], ['Started', 'd'], ['Ends', 'd'], ['Days left', 'i'], ['Rent a month', 'm'], ['Leaving on', 'd']], rows: only(Core.book().live, pid).sort((x, y) => x.end < y.end ? -1 : 1).map(l => [l.name, `${l.unit}, ${l.property}`, l.start, l.end, daysTo(l.end), l.term.rent, l.ended_on]), note: 'A minus number of days means the agreement has run out. Rent goes on being charged until you renew it or record that the tenant has left.' }) },
  empty: { name: 'Vacant rooms', about: 'Rooms without a tenant and the rent you are missing', f: (a, b, pid) => ({ cols: [['Room', 't'], ['Property', 't'], ['Vacant since', 'd'], ['Days vacant', 'i'], ['Rent a month', 'm'], ['Rent missed so far', 'm']], sum: 1, nosum: [3], rows: Core.vacant().now.filter(u => !pid || u.property_id === pid).map(u => [u.name, u.property, u.since, u.days, u.rent, u.missed || null]), note: 'Rent missed is the asking rent for the days each room has been vacant. Rooms with no date have none worked out.' }) },
  repairs: { name: 'Repairs', about: 'Jobs reported, finished and what they cost', range: 1, f: (a, b, pid) => ({ cols: [['Repair', 't'], ['Where', 't'], ['Reported', 'd'], ['Finished', 'd'], ['Days taken', 'i'], ['Done by', 't'], ['Cost', 'm']], sum: 1, nosum: [4], rows: Core.jobs().filter(j => j.reported >= a && j.reported <= b && j.status !== 'cancelled' && (!pid || j.property_id === pid)).sort((x, y) => x.reported < y.reported ? -1 : 1).map(j => [j.title, [j.unit, j.property].filter(Boolean).join(', '), j.reported, j.done_on, j.done_on ? between(j.reported, j.done_on) : null, j.worker, j.cost || null]) }) },
  deposits: { name: 'Deposits held', about: 'Security deposits you owe back to tenants', f: (a, b, pid) => ({ cols: [['Tenant', 't'], ['Unit', 't'], ['Agreed', 'm'], ['Held', 'm'], ['Leaving on', 'd']], sum: 1, rows: only(Core.book().list, pid).filter(l => l.b.held > 0 || l.state !== 'past' && l.deposit > 0).map(l => [l.name, `${l.unit}, ${l.property}`, l.deposit, l.b.held, l.ended_on]) }) },
  tax: { name: 'Rent tax estimate', about: 'Tax on rent received, for paying the GRA', range: 1, owner: 1, f: (a, b, pid) => {
    const M = {}, rr = +Core.get('tax_res', '8'), rc = +Core.get('tax_com', '15');
    only(Core.book().list, pid).forEach(l => l.payments.filter(p => p.date >= a && p.date <= b).forEach(p => { const m = M[p.date.slice(0, 7)] = M[p.date.slice(0, 7)] || { res: 0, com: 0, first: FAR }, x = p.amount - p.bills; if (!x) return; m[l.purpose === 'com' ? 'com' : 'res'] += x; m.first = minD(m.first, p.date); }));
    return { cols: [['Month received', 't'], [`Homes (${rr}%)`, 'm'], [`Business (${rc}%)`, 'm'], ['Tax', 'm'], ['First payment due by', 'd']], sum: 1, rows: Object.entries(M).filter(([, m]) => m.res || m.com).sort().map(([k, m]) => [span(k + '-01', monthEnd(k + '-01')), m.res, m.com, Math.round((m.res * rr + m.com * rc) / 100), m.first === FAR ? null : addDays(m.first, 30)]), note: 'An estimate on the full rent received, before expenses. The GRA asks for rent tax within 30 days of receiving the rent. Confirm the amount with the GRA or your accountant before you pay. You can change the rates in Settings.' };
  } },
  statement: { name: 'Tenant statement', hidden: 1, f: (a, b, id) => { const l = Core.lease(id); return { cols: [['Date', 'd'], ['Details', 't'], ['Charged', 'm'], ['Paid', 'm'], ['Balance', 'm']], rows: Core.statement(l).map(x => [x.d, x.t, x.c || null, x.p || null, x.bal]), head: `Tenant: ${l.name}. ${l.unit}, ${l.property}.${l.paid_to ? ` Rent was already paid to ${niceDate(l.paid_to)} when this record began.` : ''} ${l.b.owed > 0 ? `Owes ${money(l.b.owed)}.` : 'Nothing is owed.'}${l.b.paidTo ? ` Rent paid to ${niceDate(l.b.paidTo)}.` : ''}`, note: 'A minus balance means rent has been paid ahead.' }; } }
};
