// QA: BL-109 — one list of real accounts for every form (FinanceWrite.accountChoices / accountLabel) and supplier
// payments from any account (PurchaseWrite.payPlace 'account:' / 'cash:'), synthetic data only.
// Run: node qa_template_accounts_unified.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};
for(const f of ['inventory-engine.js','inventory-write.js','menu-write.js','purchase-write.js','finance-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const FW=window.FinanceWrite,PW=window.PurchaseWrite,E=window.InvEngine;
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const T=E.CAL.today;

// the owner's accounts: main bank account (card machines), two partners' card-to-card cards, the cash box,
// cash held by two partners (one inactive person), a petty card; two payment places are the same cards under other names
const cash={transferAccounts:[{id:'A1',name:'کارت به کارت پاسارگاد مهران',status:'فعال'},{id:'A2',name:'کارت به کارت سامان سالار',status:'فعال'}],
 cashRecipients:[{id:'R1',name:'مهران',status:'فعال'},{id:'R2',name:'سالار',status:'فعال'},{id:'R3',name:'زیبا',status:'غیرفعال'}],reports:[]};
const inv={meta:{},settings:{paymentLocations:[{id:'L1',name:'حساب اصلی رایو',type:'bank',isActive:true},{id:'L3',name:'صندوق نقدی',type:'cash',isActive:true},
 {id:'L4',name:'کارت تنخواه زیبا',type:'petty-cash',isActive:true},{id:'L5',name:'کارت به کارت سامان سالار',type:'other',isActive:true},{id:'L6',name:'کارت به کارت پاسارگاد مهران',type:'other',isActive:true},
 {id:'L8',name:'تکراری قدیمی',type:'other',isActive:false}],supplierPaymentDirections:[]},supplierPayments:[],purchaseInvoices:[],changeLog:[]};
const fin={settings:{posAccountKey:'payment:L1',accountAliases:{'payment:L5':'account:A2','payment:L6':'account:A1','payment:L4':'petty:PCC-001'}},entries:[],
 pettyCash:{cards:[{id:'PCC-001',holderName:'زیبا قنبری',last4:'3006',openedAt:'1405/07/01',status:'active'}]}};
const src={fin,cash,inv};

const ch=FW.accountChoices(src),keys=ch.map(a=>a.key);
ok(keys.length===6,'six real accounts without petty: '+keys.join(','));
ok(!keys.includes('payment:L5')&&!keys.includes('payment:L6')&&!keys.includes('payment:L4'),'merged duplicates are not offered');
ok(!keys.includes('cash:R3')&&!keys.includes('payment:L8'),'inactive accounts are not offered');
ok(keys[0]==='payment:L1','the card machines account comes first');
ok(ch.findIndex(a=>a.kind==='cash')>ch.findIndex(a=>a.kind==='bank')&&ch.filter(a=>a.kind==='bank').length===3&&ch.filter(a=>a.kind==='cash').length===3,'grouped: bank cards then cash');
ok(ch.find(a=>a.key==='cash:R1').label==='نقد نزد مهران'&&ch.find(a=>a.key==='payment:L3').kind==='cash','cash person label and cash box kind');
ok(FW.accountChoices(src,{petty:true}).some(a=>a.key==='petty:PCC-001'&&a.group==='کارت تنخواه'),'petty card offered only with petty:true');
ok(FW.accountChoices(src,{sel:'cash:R3'}).some(a=>a.key==='cash:R3'),'an inactive account already stored on a record stays selectable');
ok(FW.accountChoices(src,{sel:'payment:L5'}).filter(a=>a.key==='account:A2').length===1&&!FW.accountChoices(src,{sel:'payment:L5'}).some(a=>a.key==='payment:L5'),'a stored duplicate shows as its main account');
ok(FW.accountLabel(src,'payment:L6')==='کارت به کارت پاسارگاد مهران'&&FW.accountLabel(src,'cash:R2')==='نقد نزد سالار'&&FW.accountLabel(src,'x:y')==='x:y','labels resolve duplicates');

// supplier payment from any account
const sup={suppliers:[{id:'SUP-1',code:'S1',company:'لبنیات',status:'فعال'}]};
const petty={cards:fin.pettyCash.cards,accounts:FW.accountChoices(src).filter(a=>a.type==='card'||a.type==='cash')};
const pl=PW.payPlace(inv,'cash:R1',{petty},T);ok(pl.id==='cash:R1'&&pl.extra.accountKey==='cash:R1'&&pl.name==='نقد نزد مهران','cash held by a partner is a payment place');
ok(PW.payPlace(inv,'payment:L1',{petty},T).id==='L1'&&PW.payPlace(inv,'L1',{petty},T).id==='L1','payment:<id> and a bare id are the same location');
throws(()=>PW.payPlace(inv,'cash:R3',{petty},T),/پیدا نشد/,'inactive person refused');
throws(()=>PW.payPlace(inv,'account:A1',{petty:{cards:[]}},T),/پیدا نشد/,'without the account list a card is refused');
const ctx=n=>({actor:'qa',at:'2026-12-02T10:00:00Z',reqId:'R'+n});
const directions=PW.paymentDirections(inv);inv.settings.supplierPaymentDirections=directions;
const p1=PW.addPayment(inv,ctx(1),{supplierId:'SUP-1',date:T,amount:500000,method:'نقد',paymentLocationId:'cash:R1',reference:'r1',direction:directions[0].value},{suppliers:sup,petty});
ok(p1.paymentLocationId==='cash:R1'&&p1.accountKey==='cash:R1'&&p1.paymentLocationNameSnapshot==='نقد نزد مهران','payment keeps the account key');
throws(()=>PW.addPayment(inv,ctx(2),{supplierId:'SUP-1',date:T,amount:1,method:'نقد',paymentLocationId:'cash:R1',reference:'r1',direction:directions[0].value},{suppliers:sup,petty}),/مرجع/,'same reference twice from one account refused');
const p2=PW.addPayment(inv,ctx(3),{supplierId:'SUP-1',date:T,amount:200000,method:'کارت به کارت',paymentLocationId:'payment:L6',reference:'r2',direction:directions[0].value},{suppliers:sup,petty});
ok(p2.paymentLocationId==='L6'&&!p2.accountKey,'a payment place stays a location id');
const L=FW.accountLedger({...src,inv,hr:{},cashApi:{reports:()=>[]}});
ok(L.find(r=>r.key==='cash:R1').balance===-500000,'cash of the partner goes down by the supplier payment');
ok(L.find(r=>r.key==='account:A1').balance===-200000,'a payment from a duplicate place counts on the main card');
// edit: from a card back to a payment place drops the account key
const e=PW.editPayment(inv,ctx(4),{id:p1.id,supplierId:'SUP-1',date:T,amount:500000,method:'نقد',paymentLocationId:'L3',reference:'r1',direction:directions[0].value},{suppliers:sup,petty});
ok(e.paymentLocationId==='L3'&&!('accountKey' in e),'edit to another place clears the account key');

console.log(`accounts unified: ${pass} passed, ${fail} failed`);process.exitCode=fail?1:0;
