// QA: BL-118 — cheques given to suppliers (PurchaseWrite cheque on a supplier payment, clear / return / undo; the bank
// account pays on the cleared date; pending cheques in FinanceWrite.dueList), synthetic data only.
// Run: node qa_template_supplier_cheques.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};
for(const f of ['inventory-engine.js','inventory-write.js','menu-write.js','purchase-write.js','finance-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const FW=window.FinanceWrite,PW=window.PurchaseWrite,C=window.InvEngine.CAL;
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const T=C.today,day=k=>C.k(C.i(T)+k);

const sup={suppliers:[{id:'SUP-1',code:'S1',company:'لبنیات',status:'فعال'}]};
const inv={meta:{},settings:{paymentLocations:[{id:'L1',name:'حساب اصلی رایو',type:'bank',isActive:true},{id:'L3',name:'صندوق نقدی',type:'cash',isActive:true}]},supplierPayments:[],purchaseInvoices:[{id:'PI-1',supplierId:'SUP-1',invoiceNumber:'1',date:day(-20),status:'finalized',totalToman:5000000,lines:[]}],changeLog:[]};
inv.settings.supplierPaymentDirections=PW.paymentDirections(inv);const dir=inv.settings.supplierPaymentDirections.find(d=>d.effect==='payment').value;
const fin={settings:{},entries:[]},cash={transferAccounts:[],cashRecipients:[{id:'R1',name:'مهران',status:'فعال'}],reports:[]};
const petty={cards:[],accounts:[{key:'cash:R1',label:'نقد نزد مهران',type:'cash'}]};
const ctx=n=>({actor:'qa',at:'2026-12-03T10:00:00Z',reqId:'R'+n});
const base={supplierId:'SUP-1',invoiceId:'PI-1',date:day(-10),amount:3000000,method:'چک',paymentLocationId:'payment:L1',reference:'',direction:dir};
const add=(n,x)=>PW.addPayment(inv,ctx(n),{...base,...x},{suppliers:sup,petty});

throws(()=>add(1,{}),/شمارهٔ چک/,'cheque needs a number');
throws(()=>add(2,{cheque:{number:'123'}}),/سررسید/,'cheque needs a due date');
throws(()=>add(3,{cheque:{number:'123',dueDate:day(-12)}}),/قبل از تاریخ تحویل/,'due before the issue date refused');
throws(()=>add(4,{paymentLocationId:'L3',cheque:{number:'123',dueDate:day(10)}}),/حساب بانکی/,'no cheque from the cash box');
throws(()=>add(5,{paymentLocationId:'cash:R1',cheque:{number:'123',dueDate:day(10)}}),/حساب بانکی/,'no cheque from cash held by a person');
const p=add(6,{cheque:{number:'۴۵۶۷۸۹',bank:'سامان',dueDate:day(10)}});
ok(p.chequeNumber==='456789'&&p.reference==='456789'&&p.chequeStatus==='pending'&&p.chequeIssueDate===day(-10)&&p.chequeDueDate===day(10),'cheque fields; reference = cheque number');
throws(()=>add(7,{reference:'other',cheque:{number:'456789',bank:'سامان',dueDate:day(12)}}),/همین شماره و بانک/,'same cheque number and bank twice refused');
ok(PW.invoiceRemaining(inv,inv.purchaseInvoices[0])===2000000,'supplier debt goes down on the issue date');
const src={fin,cash,inv,hr:{},cashApi:{reports:()=>[]}},bal=()=>FW.accountLedger(src).find(r=>r.key==='payment:L1')?.balance||0;
ok(bal()===0,'pending cheque: the bank account is not touched');
let due=FW.dueList(fin,T,inv);ok(due.length===1&&due[0].kind==='supplierCheque'&&due[0].due===day(10)&&due[0].amount===3000000&&!due[0].overdue&&due[0].party==='لبنیات','pending cheque in the due list');
ok(FW.dueList(fin,day(11),inv)[0].overdue,'overdue after the due date');
ok(FW.dueList(fin,T).length===0,'without inventory only finance items');
// receipt direction refused
const rdir=inv.settings.supplierPaymentDirections.find(d=>d.effect==='receipt');if(rdir)throws(()=>add(8,{invoiceId:'',direction:rdir.value,cheque:{number:'9',dueDate:day(5)}}),/دریافتی/,'a received cheque is not this form');
// delivery / quick invoice refuse cheques
throws(()=>PW.addQuickInvoice(inv,ctx(9),{supplierId:'SUP-1',number:'Q1',date:T,amount:100,settlement:'paid',payMethod:'چک',payLocationId:'L1',payRef:'x'},{suppliers:sup,petty}),/پرداخت به تأمین‌کننده/,'quick invoice cheque refused');
// clear
throws(()=>PW.clearCheque(inv,ctx(10),{id:p.id,date:day(1)}),/بعد از امروز/,'clear date not in the future');
throws(()=>PW.clearCheque(inv,ctx(11),{id:p.id,date:day(-11)}),/قبل از تاریخ چک/,'clear date not before the issue');
PW.clearCheque(inv,ctx(12),{id:p.id,date:T});ok(p.chequeStatus==='cleared'&&p.chequeClearedDate===T,'cleared');
ok(bal()===-3000000&&FW.accountLedger(src).find(r=>r.key==='payment:L1').moves[0].date===T,'cleared: the bank pays on the cleared date');
ok(FW.dueList(fin,T,inv).length===0,'cleared cheque leaves the due list');
throws(()=>PW.editPayment(inv,ctx(13),{...base,id:p.id,cheque:{number:'456789',bank:'سامان',dueDate:day(10)}},{suppliers:sup,petty}),/پاس شده/,'a cleared cheque is not edited');
throws(()=>PW.returnCheque(inv,ctx(14),{id:p.id,date:T}),/در انتظار/,'a cleared cheque is not returned');
PW.unclearCheque(inv,ctx(15),{id:p.id});ok(p.chequeStatus==='pending'&&!('chequeClearedDate' in p)&&bal()===0,'undo clear');
// edit a pending cheque: new due date
const e=PW.editPayment(inv,ctx(16),{...base,id:p.id,cheque:{number:'456789',bank:'سامان',dueDate:day(20)}},{suppliers:sup,petty});ok(e.chequeDueDate===day(20)&&e.chequeStatus==='pending'&&e.id===p.id,'pending cheque edited');
// return
PW.returnCheque(inv,ctx(17),{id:p.id,date:T,reason:'کسری موجودی'});ok(p.status==='void'&&p.chequeStatus==='returned'&&/چک برگشتی/.test(p.voidReason),'returned voids the payment');
ok(PW.invoiceRemaining(inv,inv.purchaseInvoices[0])===5000000&&bal()===0&&FW.dueList(fin,T,inv).length===0,'returned: debt back, nothing from the bank, out of the due list');
const list=PW.cheques(inv,T);ok(list.length===1&&list[0].status==='returned'&&list[0].supplier==='لبنیات','cheque list');
// a new cheque with the same number after the return is allowed
ok(!!add(18,{cheque:{number:'456789',bank:'سامان',dueDate:day(30)}}),'same number again after a return');
// an old payment with method چک but no cheque fields keeps the old behaviour
inv.supplierPayments.push({id:'OLD',supplierId:'SUP-1',date:day(-3),amount:100,method:'چک',paymentLocationId:'L1',status:'posted',directionEffect:'payment'});
ok(bal()===-100&&!PW.isCheque(inv.supplierPayments.at(-1)),'old «چک» payment without fields: paid on its date as before');

console.log(`supplier cheques: ${pass} passed, ${fail} failed`);process.exitCode=fail?1:0;
