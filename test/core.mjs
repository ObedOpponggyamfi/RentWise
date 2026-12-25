// The money rules, checked against sums worked out by hand.
import { createRequire } from 'module'; import fs from 'fs'; import vm from 'vm'; import { webcrypto } from 'crypto';
const require = createRequire(new URL('../lib/x.js', import.meta.url)), S = await require('sql.js')(), root = new URL('..', import.meta.url).pathname;
const w = { crypto: webcrypto, TextEncoder, console, btoa, setTimeout, TODAY: '2026-12-24' }; w.window = w; vm.createContext(w);
const run = f => vm.runInContext(fs.readFileSync(root + f, 'utf8'), w); run('test/mock.js'); w.Native = w.mkNative(new S.Database()); run('www/core.js'); run('www/files.js');
const X = c => vm.runInContext(c, w); let ok = 0, bad = 0;
const eq = (n, c, want) => { let got; try { got = X(c); } catch (e) { got = 'ERR ' + e.message; } if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { bad++; console.log('FAIL', n, '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)); } };
const err = (n, c, re) => { try { X(c); bad++; console.log('FAIL', n, 'no error'); } catch (e) { if (re.test(e.message)) ok++; else { bad++; console.log('FAIL', n, e.message); } } };
X(`Core.init(); var ready = Core.saveUser(0,{name:'Ama',role:'owner',pin:'1234',active:true}).then(()=>{Core.user=DB.one('SELECT * FROM users')})`); await X('ready');
X(`P=Core.saveProperty(0,{name:'Adom House',address:'Kumasi',fee:10}); P2=Core.saveProperty(0,{name:'Market Shops',fee:0});
U=n=>Core.saveUnit(0,{property_id:P,name:'Room '+n,rent:50000,purpose:'res'}); u=[0,1,2,3,4,5,6,7,8].map(U); s1=Core.saveUnit(0,{property_id:P2,name:'Shop 1',rent:120000,purpose:'com'});
mk=(unit,name,start,end,rent,freq,x={})=>Core.addLease({unit_id:unit,tenant:{name,phone:'0200000000'},start,end,rent,freq,...x});`);
eq('31 Jan + 1 month', `[addMonths('2027-01-31',1),addMonths('2027-01-31',2),addMonths('2028-01-31',1),addMonths('2026-03-31',-1)]`, ['2027-02-28', '2027-03-31', '2028-02-29', '2026-02-28']);
eq('prorate half of April', `Core.prorate('2026-04-01','2026-04-15',50000)`, 25000); eq('prorate 2 months 10 days', `Core.prorate('2026-01-01','2026-03-10',31000)`, 72000);
// A: monthly from 1 Sep, 500 a month; Sep to Dec due = 2000
X(`a=mk(u[1],'Kofi','2026-09-01','2027-08-31',50000,1)`); eq('4 months due', `Core.lease(a).b.rentOwed`, 200000);
X(`Core.pay({lease_id:a,date:'2026-09-01',amount:50000,method:'cash'}); r2=Core.pay({lease_id:a,date:'2026-10-05',amount:70000,method:'momo',ref:'X1'})`);
eq('1200 paid of 2000', `(()=>{const b=Core.lease(a).b;return [b.rentOwed,b.paidTo,b.part,b.oldest,b.late,b.credit]})()`, [80000, '2026-10-31', 20000, '2026-11-01', 53, 0]);
eq('ageing', `Reports.arrears.f().rows[0].filter((x, i) => i === 1 || i > 3)`, [80000, 50000, 30000, null, null]);
eq('receipt 2 covers Oct', `(()=>{const r=Core.receipt(r2);return [r.covers,r.owed]})()`, [['2026-10-01', '2026-10-31'], 0]);
eq('strip', `Core.strip(Core.lease(a),4,2).map(c=>c.s)`, ['none', 'paid', 'paid', 'part', 'owed', 'next', 'next']);
eq('statement ends at owed', `Core.statement(Core.lease(a)).pop().bal`, 80000);
// B: six months ahead
X(`b=mk(u[2],'Esi','2026-10-01','2027-09-30',50000,1); Core.pay({lease_id:b,date:'2026-10-01',amount:300000,method:'bank'})`);
eq('6 months ahead', `(()=>{const b_=Core.lease(b).b;return [b_.owed,b_.paidTo,b_.credit,b_.next]})()`, [0, '2027-03-31', 150000, { due: '2027-04-01', amount: 50000 }]);
// C: half-yearly, part paid 3.5 months
X(`c=mk(u[3],'Yaw','2026-08-15','2027-08-14',50000,6); Core.pay({lease_id:c,date:'2026-08-15',amount:175000,method:'cash'})`);
eq('half-yearly part', `(()=>{const x=Core.lease(c).b;return [x.owed,x.paidTo,x.part,x.dueTo]})()`, [125000, '2026-11-14', 25000, '2027-02-14']);
// D: existing tenant paid to 31 Oct with an old debt of 100
X(`d=mk(u[4],'Akua','2024-01-01','2026-12-31',50000,1,{paid_to:'2026-10-31',opening:10000})`); eq('taken over', `[Core.lease(d).b.rentOwed,Core.lease(d).b.paidTo]`, [110000, '2026-10-31']);
X(`Core.pay({lease_id:d,date:'2026-12-01',amount:60000,method:'cash'})`); eq('old debt first', `[Core.lease(d).b.rentOwed,Core.lease(d).b.paidTo]`, [50000, '2026-11-30']);
// agreement expired: rent goes on, then renewal at a new rent
X(`e=mk(u[5],'Kwame','2025-10-01','2026-09-30',40000,1,{paid_to:'2026-09-30'})`); eq('holding over', `Core.lease(e).b.rentOwed`, 120000);
X(`Core.renew(e,{start:'2026-11-01',end:'2027-10-31',rent:45000,freq:1})`); eq('renewed at 450', `Core.lease(e).b.rentOwed`, 40000 + 90000); eq('current rent', `Core.lease(e).term.rent`, 45000);
err('renew before', `Core.renew(e,{start:'2026-10-01',end:'2027-10-31',rent:45000,freq:1})`, /after the current/);
// leaving early with rent paid ahead
X(`Core.endLease(b,{ended_on:'2026-12-15',charge_to:'2026-12-15'})`); // Oct, Nov full + 15/31 of Dec
eq('refund due', `(()=>{const x=Core.lease(b);return [x.state,x.b.owed,x.b.ahead]})()`, ['past', 0, 300000 - 100000 - Math.round(50000 * 15 / 31)]);
err('refund too much', `Core.refundRent({lease_id:b,date:'2026-12-24',amount:200000,method:'cash'})`, /Only GH₵1,758.06/);
X(`Core.refundRent({lease_id:b,date:'2026-12-24',amount:175806,method:'cash'})`); eq('refunded', `Core.lease(b).b.ahead`, 0);
err('unit taken', `mk(u[2],'New','2026-12-10','2027-12-09',50000,1)`, /taken by Esi until/); X(`f=mk(u[2],'Adjoa','2026-12-16','2027-12-15',50000,1)`); eq('relet', `Core.lease(f).state`, 'live');
err('no undo after relet', `Core.undoEnd(b)`, /Someone else/); err('taken', `mk(u[1],'X','2027-01-01','2027-12-31',50000,1)`, /taken by Kofi/);
// bills kept apart from rent
eq('share to the pesewa', `Core.share(10000,[1,1,1])`, [3334, 3333, 3333]); eq('by people', `Core.share(10001,[4,1,2])`, [5715, 1429, 2857]);
X(`B=Core.addBill({property_id:P,kind:'Water',from_d:'2026-11-01',to_d:'2026-11-30',amount:30000},[{lease_id:a,amount:10000,reading:120},{lease_id:c,amount:12000}])`);
eq('bill on account', `[Core.lease(a).b.rentOwed,Core.lease(a).b.billsOwed,Core.lease(a).b.owed]`, [80000, 10000, 90000]); eq('last reading', `Core.lastReading(a,'Water')`, 120);
err('shares too big', `Core.addBill({property_id:P,kind:'Water',to_d:'2026-11-30',amount:100},[{lease_id:a,amount:200}])`, /add up/);
eq('rent first', `[50000,85000,100000].map(x=>Core.splitPay(Core.lease(a).b,x))`, [0, 5000, 10000]);
err('too much for bills', `Core.pay({lease_id:a,date:'2026-12-24',amount:20000,bills:11000,method:'cash'})`, /Only GH₵100.00/);
X(`pay9=Core.pay({lease_id:a,date:'2026-12-24',amount:90000,bills:10000,method:'cash'})`); eq('cleared', `[Core.lease(a).b.owed,Core.lease(a).b.paidTo]`, [0, '2026-12-31']);
X(`Core.voidPayment(pay9,'Typed twice')`); eq('cancelled', `Core.lease(a).b.owed`, 90000); err('already', `Core.voidPayment(pay9,'x')`, /Already/); err('future', `Core.pay({lease_id:a,date:'2026-12-25',amount:1,method:'cash'})`, /future/);
// waiver, deposit
X(`Core.addCharge({lease_id:a,date:'2026-12-24',kind:'waiver',amount:30000,note:'Roof leak'})`); eq('waiver', `Core.lease(a).b.rentOwed`, 50000);
X(`Core.deposit({lease_id:a,date:'2026-09-01',type:'in',amount:50000,method:'cash'}); dp=Core.deposit({lease_id:a,date:'2026-12-24',type:'applied',amount:20000})`); eq('deposit used', `[Core.lease(a).b.held,Core.lease(a).b.rentOwed]`, [30000, 30000]);
err('deposit over', `Core.deposit({lease_id:a,date:'2026-12-24',type:'refund',amount:40000,method:'cash'})`, /Only GH₵300/); X(`Core.voidDeposit(dp)`); eq('deposit undone', `[Core.lease(a).b.held,Core.lease(a).b.rentOwed]`, [50000, 50000]);
// repairs, three ways of paying
X(`j=Core.saveJob(0,{property_id:P,unit_id:u[1],title:'Leaking tap',reported:'2026-12-10'}); Core.jobCost(j,{date:'2026-12-11',amount:8000,method:'cash',who:'landlord'}); Core.jobCost(j,{date:'2026-12-12',amount:5000,method:'cash',who:'recharge'}); Core.jobCost(j,{date:'2026-12-13',amount:7000,who:'tenant'})`);
eq('repair effects', `[Core.lease(a).b.rentOwed,Core.lease(a).b.billsOwed,Core.jobs()[0].cost]`, [43000, 15000, 20000]);
X(`DB.q('SELECT id FROM expenses ORDER BY id').slice(1).forEach(e=>Core.voidExpense(e.id))`); eq('repair undone', `[Core.lease(a).b.rentOwed,Core.lease(a).b.billsOwed,Core.jobs()[0].cost]`, [50000, 10000, 8000]);
// profit: shop rents 1200, paid 6 months on 1 Dec
X(`g=mk(s1,'Yaa Stores','2026-12-01','2027-11-30',120000,1); Core.pay({lease_id:g,date:'2026-12-01',amount:720000,method:'bank'}); Core.payBill(B,{paid_on:'2026-12-20',method:'momo'}); Core.addExpense({property_id:P2,date:'2026-12-05',category:'Security',amount:20000,method:'cash'}); Core.addExpense({property_id:null,date:'2026-12-05',category:'Transport',amount:1500,method:'cash'})`);
// Adom House in Dec, cash: 600 from Akua, refund -1758.06; costs: water 300, repair 80; fee 10% of rent, not below zero
eq('cash profit', `Core.profit('2026-12-01','2026-12-31').map(r=>[r.name,r.rent,r.bills,r.cost,r.fee,r.net])`, [['Adom House', 60000 - 175806, 0, 38000, 0, 60000 - 175806 - 38000], ['Market Shops', 720000, 0, 20000, 0, 700000], ['Not tied to a property', 0, 0, 1500, 0, -1500]]);
// earned in Dec: Kofi 500 - 300 waiver, Esi 15/31 of 500, Yaw 14 days of a 30-day month and 17 of a 31-day month, Akua 500, Kwame 450, Adjoa 16 days of a 31-day month (16 Dec to 15 Jan)
eq('earned rent', `Core.profit('2026-12-01','2026-12-31','earned').map(r=>r.rent)`, [Math.round(20000 + 50000 * 15 / 31 + 50000 * 14 / 30 + 50000 * 17 / 31 + 50000 + 45000 + 50000 * 16 / 31), 120000, 0]);
eq('year of a year lease', `Core.profit('2026-12-01','2027-11-30','earned').find(r=>r.name==='Market Shops').rent`, 1440000);
eq('tax', `Reports.tax.f('2026-12-01','2026-12-31',P2).rows`, [['Dec 2026', 0, 720000, 108000, '2026-12-31']]);
eq('landlord statement', `Reports.landlord.f('2026-12-01','2026-12-31',P2).rows.pop()`, ['Balance due to the landlord', 700000, null]);
// the same answer at every point: charged less paid equals owed less credit
eq('books balance', `Core.book().list.every(l=>{const b=l.b,s=Core.statement(l),end=s.length?s[s.length-1].bal:0;return end===b.rentOwed+b.billsOwed-b.credit-b.ahead})`, true);
X(`Core.voidBill(B)`); eq('bill removed', `Core.lease(a).b.billsOwed`, 0); err('delete with money', `Core.deleteLease(a)`, /Money has been/); X(`h=mk(u[7],'Oops','2026-12-01','2027-11-30',50000,1);Core.deleteLease(h)`); eq('deleted', `DB.val("SELECT COUNT(*) FROM tenants WHERE name='Oops'")`, 0);
// roles
X(`Core.user={id:1,role:'caretaker'}`); err('caretaker renew', `Core.renew(a,{start:'2027-09-01',end:'2028-08-31',rent:1,freq:1})`, /role/); err('caretaker void', `Core.voidPayment(1,'x')`, /role/); X(`Core.user={id:1,role:'owner'}`);
eq('backup round trip', `(()=>{const x=Core.dump(),y=(Core.restore(x),Core.dump());return JSON.stringify(JSON.parse(x).tables)===JSON.stringify(JSON.parse(y).tables)})()`, true); err('bad backup', `Core.restore('{}')`, /not a RentWise/);
eq('words', `[125050,100,1000000,2100,110500001].map(words)`, ['One thousand, two hundred and fifty Ghana cedis, fifty pesewas', 'One Ghana cedi', 'Ten thousand Ghana cedis', 'Twenty-one Ghana cedis', 'One million, one hundred and five thousand Ghana cedis, one pesewa']);
eq('spans', `[span('2026-12-01','2026-12-31'),span('2026-10-01','2027-03-31'),span('2026-12-16','2027-01-15')]`, ['Dec 2026', 'Oct 2026 to Mar 2027', '16 Dec 2026 to 15 Jan 2027']);
// brute force: random tenancies, balance against a simple month-by-month sum
eq('random tenancies', `(()=>{let s=7;const R=n=>(s=(s*48271)%2147483647)%n;for(let i=0;i<400;i++){const st=addDays('2024-01-01',R(900)),rent=(R(90)+10)*1000,freq=[1,3,6,12][R(4)],l={start:st,terms:[{start:st,end:addMonths(st,12),rent,freq}],charges:[],deposits:[],payments:Array.from({length:R(6)},(_,k)=>({id:k,date:addDays(st,k*20),amount:(R(60)+1)*2500,bills:0}))};let ch=0;for(let k=0;addMonths(st,k*freq)<='2026-12-24';k++)ch+=rent*freq;const pd=l.payments.filter(p=>p.date<='2026-12-24').reduce((a,p)=>a+p.amount,0),b=Core.balance(l);if(b.rentOwed-b.credit!==ch-pd)return [i,b.rentOwed,b.credit,ch,pd];const m=Math.floor(pd/rent),want=m?addDays(addMonths(st,m),-1):null;if(b.paidTo!==want||b.part!==pd-m*rent)return [i,b.paidTo,want]}return 'ok'})()`, 'ok');
// vacant rooms, by hand: today is 24 Dec 2026
X(`Core.restore(Core.dump()); vs=Core.addUnits({property_id:P2,prefix:'Store',first:3,count:3,rent:31000,purpose:'com',kind:'Store room',empty_since:'2026-11-24'})`);
eq('three rooms added', `DB.q("SELECT name FROM units WHERE name LIKE 'Store%' ORDER BY id").map(x=>x.name)`, ['Store 3', 'Store 4', 'Store 5']); err('same names twice', `Core.addUnits({property_id:P2,prefix:'Store',first:5,count:2,rent:31000,purpose:'com'})`, /already has/); eq('all or nothing', `DB.val("SELECT COUNT(*) FROM units WHERE name='Store 6'")`, 0);
eq('one month missed', `(u=>[u.days,u.missed])(Core.vacant().now.find(u=>u.name==='Store 3'))`, [30, 31000]); err('vacant in the future', `Core.addUnits({property_id:P2,prefix:'Z',count:1,rent:1,purpose:'res',empty_since:'2027-01-01'})`, /future/);
eq('no date, nothing guessed', `(u=>[u.since,u.days,u.missed])(Core.vacant().now.find(u=>u.name==='Room 8'))`, [null, null, 0]);
X(`v1=mk(vs[0],'Ato','2026-11-24','2027-11-23',31000,1); Core.endLease(v1,{ended_on:'2026-12-31',charge_to:'2026-12-31'})`); eq('coming free', `Core.vacant().soon.map(u=>[u.name,u.free_on])`, [['Store 3', '2027-01-01']]);
X(`v2=mk(vs[1],'Abu','2026-11-24','2027-11-23',31000,1); Core.endLease(v2,{ended_on:'2026-12-13',charge_to:'2026-12-13'})`); eq('since the tenant left', `(u=>[u.since,u.days,u.missed])(Core.vacant().now.find(u=>u.name==='Store 4'))`, ['2026-12-14', 10, 10000]);
X(`q1=Core.saveEnquiry(0,{unit_id:vs[2],name:'Efua',phone:'1'}); q2=Core.saveEnquiry(0,{unit_id:vs[2],name:'Fifi',phone:'2'}); q3=Core.saveEnquiry(0,{unit_id:null,name:'Any',phone:'3'}); mk(vs[2],'Efua','2026-12-24','2027-12-23',31000,1,{enquiry_id:q1})`);
eq('moving in closes the rest', `DB.q('SELECT status FROM enquiries ORDER BY id').map(x=>x.status)`, ['moved', 'lost', 'open']); eq('no longer vacant', `Core.vacant().now.some(u=>u.id===vs[2])`, false);
eq('advert keeps the room name out', `(t=>[/Store 4|Market Shops/.test(t),/Store room to let/.test(t),/GH₵310 a month/.test(t)])(Files.advertText(Core.vacant().now.find(u=>u.name==='Store 4')))`, [false, true, true]);
// an app already in use on version 1.0.0 is updated in place, and its backups still open
{ const db = new S.Database(), o = { crypto: webcrypto, TextEncoder, console, btoa, setTimeout, TODAY: '2026-12-24' }; o.window = o; vm.createContext(o); vm.runInContext(fs.readFileSync(root + 'test/mock.js', 'utf8'), o); o.Native = o.mkNative(db); vm.runInContext(fs.readFileSync(root + 'test/v1/core.js', 'utf8'), o); const Y = c => vm.runInContext(c, o);
  await Y(`Core.init(); Core.saveUser(0,{name:'Old',role:'owner',pin:'1234',active:true}).then(()=>{Core.user=DB.one('SELECT * FROM users'); const P=Core.saveProperty(0,{name:'Old House',fee:0}),u=Core.saveUnit(0,{property_id:P,name:'R1',rent:50000,purpose:'res'}); Core.saveUnit(0,{property_id:P,name:'R2',rent:40000,purpose:'res'}); const l=Core.addLease({unit_id:u,tenant:{name:'Kept',phone:'0'},start:'2026-10-01',end:'2027-09-30',rent:50000,freq:1}); Core.pay({lease_id:l,date:'2026-10-01',amount:70000,method:'cash'}); DB.ins('photos',{kind:'lease',ref:l,ts:'',data:'data:x'});})`);
  const old = Y('Core.dump()'), n = { crypto: webcrypto, TextEncoder, console, btoa, setTimeout, TODAY: '2026-12-24' }; n.window = n; vm.createContext(n); vm.runInContext(fs.readFileSync(root + 'test/mock.js', 'utf8'), n); n.Native = n.mkNative(db); vm.runInContext(fs.readFileSync(root + 'www/core.js', 'utf8'), n); const Z = c => vm.runInContext(c, n), look = `JSON.stringify([Core.book().list.map(l=>[l.name,l.b.owed,l.b.paidTo]),Core.vacant().now.map(u=>[u.name,u.ready]),DB.val('SELECT COUNT(*) FROM photos'),DB.val('SELECT COUNT(*) FROM enquiries')])`, want = JSON.stringify([[['Kept', 80000, '2026-10-31']], [['R2', 1]], 1, 0]);
  Z('Core.init(); Core.init()'); const a = Z(look); a === want ? ok++ : (bad++, console.log('FAIL update in place', a)); n.old = old; Z('Core.restore(old)'); const b = Z(look); b === want ? ok++ : (bad++, console.log('FAIL old backup', b)); }
console.log(ok, 'passed,', bad, 'failed'); process.exit(bad ? 1 : 0);
