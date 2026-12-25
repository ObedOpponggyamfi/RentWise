'use strict';
/* Made-up records for trying the app. Every date is counted back from today. */
const Practice = {
  load() {
    if (DB.val('SELECT COUNT(*) FROM properties')) fail('Practice records can only be loaded into an empty app.');
    const m0 = monthStart(today()), M = n => addMonths(m0, -n), day = (n, d) => minD(addDays(M(n), d - 1), today());
    DB.tx(() => {
      const A = Core.saveProperty(0, { name: 'Adom Court', address: 'Asokwa, Kumasi', gps: '', landlord: '', landlord_phone: '', landlord_address: '', fee: 0, value: 95000000, note: '' }), B = Core.saveProperty(0, { name: 'Santasi House', address: 'Santasi, Kumasi', gps: '', landlord: 'Mr K. Example', landlord_phone: '0200000100', landlord_address: 'Accra', fee: 10, value: 60000000, note: '' }), C = Core.saveProperty(0, { name: 'Market Shops', address: 'Kejetia, Kumasi', gps: '', landlord: '', landlord_phone: '', landlord_address: '', fee: 0, value: null, note: '' });
      const U = (p, name, kind, rent, purpose = 'res') => Core.saveUnit(0, { property_id: p, name, kind, purpose, rent, power_meter: '', water_meter: '', note: '' });
      const a = [U(A, 'Flat 1', 'Two bedrooms', 120000), U(A, 'Flat 2', 'Two bedrooms', 120000), U(A, 'Flat 3', 'One bedroom', 90000), U(A, 'Flat 4', 'One bedroom', 90000)], b = [U(B, 'Room 1', 'Single room', 35000), U(B, 'Room 2', 'Single room', 35000), U(B, 'Room 3', 'Chamber and hall', 60000)], c = [U(C, 'Shop 1', 'Shop', 150000, 'com'), U(C, 'Shop 2', 'Shop', 150000, 'com')];
      const T = (unit, name, phone, n, rent, freq, x = {}) => Core.addLease({ unit_id: unit, tenant: { name, phone }, start: M(n), end: addDays(addMonths(M(n), 12), -1), rent, freq, deposit: rent, people: 2, notice: 1, ...x });
      const pay = (l, n, d, amount, method, ref = '') => Core.pay({ lease_id: l, date: day(n, d), amount, method, ref }), dep = (l, n, amount) => Core.deposit({ lease_id: l, date: day(n, 1), type: 'in', amount, method: 'cash' });
      const kofi = T(a[0], 'Kofi Practice', '0200000001', 8, 120000, 1, { people: 3 }), esi = T(a[1], 'Esi Practice', '0200000002', 3, 120000, 6), yaw = T(a[2], 'Yaw Practice', '0200000003', 5, 90000, 1, { people: 1 }), akua = T(b[0], 'Akua Practice', '0200000004', 11, 35000, 1), kwame = T(b[2], 'Kwame Practice', '0200000005', 6, 60000, 1, { people: 4 }), shop = T(c[0], 'Example Phones', '0200000006', 4, 150000, 3);
      [kofi, yaw, kwame, akua].forEach((l, i) => dep(l, [8, 5, 6, 11][i], [120000, 90000, 60000, 35000][i])); dep(esi, 3, 120000); dep(shop, 4, 150000);
      for (let n = 8; n >= 0; n--) pay(kofi, n, 3, 120000, 'momo', `MP${1000 + n}`);
      pay(esi, 3, 1, 720000, 'bank', 'TRF-1'); pay(yaw, 5, 2, 90000, 'cash'); pay(yaw, 4, 6, 90000, 'cash'); pay(yaw, 3, 20, 50000, 'momo', 'MP2001');
      for (let n = 11; n >= 1; n--) pay(akua, n, 5, 35000, 'momo', `MP${3000 + n}`); for (let n = 6; n >= 2; n--) pay(kwame, n, 4, 60000, 'cash'); pay(shop, 4, 1, 450000, 'bank', 'TRF-2'); pay(shop, 1, 4, 200000, 'bank', 'TRF-3');
      const bill = (p, kind, n, amount, L, paid) => { const s = Core.share(amount, L.map(l => Core.lease(l).people)); return Core.addBill({ on: day(n - 1, 6), property_id: p, kind, from_d: M(n), to_d: monthEnd(M(n)), amount, due: day(n - 1, 20), split: 'people', paid_on: paid ? day(n - 1, 12) : null, method: paid ? 'momo' : null, note: '' }, L.map((l, i) => ({ lease_id: l, amount: s[i] }))); };
      bill(A, 'Water', 2, 24000, [kofi, esi, yaw], true); bill(A, 'Waste collection', 1, 12000, [kofi, esi, yaw], false); bill(B, 'Electricity', 1, 28000, [akua, kwame], true);
      [kofi, esi].forEach((l, i) => Core.pay({ lease_id: l, date: day(0, 8), amount: Core.lease(l).b.billsOwed, bills: Core.lease(l).b.billsOwed, method: 'momo', ref: `MP${4001 + i}` }));
      const j1 = Core.saveJob(0, { property_id: A, unit_id: a[2], title: 'Kitchen tap leaking', detail: '', category: 'Plumbing', urgent: 0, reported: day(2, 10), worker: 'Example Plumbing', worker_phone: '0200000200' }); Core.jobCost(j1, { date: day(2, 13), amount: 18000, method: 'cash', who: 'landlord' }); Core.jobStatus(j1, 'done', day(2, 13));
      Core.saveJob(0, { property_id: B, unit_id: b[2], title: 'Roof leaks when it rains', detail: 'Water comes in near the window.', category: 'Roof', urgent: 1, reported: addDays(today(), -4), worker: '', worker_phone: '' });
      Core.addExpense({ property_id: A, date: day(1, 15), category: 'Security', amount: 40000, method: 'cash', note: 'Night watchman' }); Core.addExpense({ property_id: C, date: day(1, 9), category: 'Cleaning', amount: 8000, method: 'cash', note: '' });
      DB.upd('units', a[3], { empty_since: addDays(today(), -47), feats: 'Own toilet and bath|Own kitchen|Water|Tiled floor|Parking', ask_deposit: 90000, ask_adv: 6 }); DB.upd('units', b[1], { empty_since: addDays(today(), -12), feats: 'Shared toilet and bath|Water', ready: 0 });
      Core.saveEnquiry(0, { unit_id: a[3], name: 'Adwoa Practice', phone: '0200000007', view_on: today(), note: 'Wants to move in next month' }); Core.saveEnquiry(0, { unit_id: null, name: 'Kojo Practice', phone: '0200000008', view_on: null, note: 'Can pay GH₵400 a month' });
      Core.set('practice', '1'); Core.log('Practice records loaded');
    });
  }
};
