// QA (BL-129): direct receipts without a price linked afterwards to a final invoice line — PurchaseWrite.linkPlan (pairs:
// exact / near, orphans = purchases without an invoice), linkReceipts (price from the line, 'matched' + linkSource
// 'manual'), unlinkReceipt (previous price back), and an invoice edit keeping the manual link. Synthetic data only.
// Run: node qa_template_receipt_link.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js','menu-write.js','purchase-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const E=window.InvEngine,PW=window.PurchaseWrite;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const T=E.CAL.today,day=k=>E.CAL.k(E.CAL.i(T)-k),ctx=()=>({actor:'qa',at:new Date().toISOString(),reqId:'R'+Math.random().toString(36).slice(2,7)});
const sup={suppliers:[{id:'SUP-1',code:'S1',company:'مرغ',status:'فعال'}],supplierItems:[]};
const pr={ingredients:[{id:'BONE',code:'1',name:'اسکلت مرغ',status:'فعال',purchaseUnit:'کیلوگرم',recipeUnit:'کیلوگرم',packageQuantity:1,lastPurchasePriceToman:50000},{id:'EGG',code:'2',name:'تخم مرغ',status:'فعال',purchaseUnit:'شانه',recipeUnit:'عدد',packageQuantity:30,lastPurchasePriceToman:150000},{id:'OIL',code:'3',name:'روغن',status:'فعال',purchaseUnit:'لیتر',recipeUnit:'لیتر',packageQuantity:1}],ingredientPriceHistory:[]};
const rec=(id,item,d,q,o={})=>({id,date:d,ingredientId:item,quantity:q,status:'posted',sourceType:'DIRECT_ENTRY',totalPriceToman:null,unitCostToman:null,itemNameSnapshot:item,...o});
const mov=id=>({id:'MOV-'+id,sourceKey:'receipt:'+id,unitCostToman:null,status:'posted'});
const inv=()=>({settings:{},locations:[],periodClosures:[],changeLog:[],
 stockReceipts:[rec('R1','BONE',day(5),10),rec('R2','EGG',day(4),60),rec('R3','EGG',day(4),30),rec('R4','OIL',day(20),5),rec('R5','BONE',day(30),3),rec('R6','BONE',day(5),2,{unitCostToman:40000})],
 inventoryMovements:['R1','R2','R3'].map(mov),
 purchaseInvoices:[{id:'INV-1',invoiceNumber:'A1',supplierId:'SUP-1',supplierNameSnapshot:'مرغ',date:day(5),status:'finalized',stockMode:'none',lines:[{ingredientId:'BONE',purchaseQuantity:10,packageQuantity:1,lineTotalToman:600000},{ingredientId:'EGG',purchaseQuantity:3,packageQuantity:30,lineTotalToman:540000}]},
  {id:'INV-2',invoiceNumber:'A2',supplierId:'SUP-1',date:day(6),status:'draft',lines:[{ingredientId:'OIL',purchaseQuantity:5,packageQuantity:1,lineTotalToman:1}]}]});

let I=inv(),p=PW.linkPlan(I,pr);
const bone=p.pairs.find(x=>x.itemId==='BONE'),egg=p.pairs.find(x=>x.itemId==='EGG');
ok(p.pairs.length===2&&bone.kind==='exact'&&bone.receiptIds.join()==='R1'&&bone.cost===60000&&bone.value===600000,'bone: exact pair, 60000 per kg');
ok(egg.kind==="near"&&egg.dayDiff===1&&egg.receiptIds.sort().join()==='R2,R3'&&egg.recQty===90&&egg.cost===6000,'eggs: two receipts of the same day (one day after the invoice → near) = 90 eggs = 3 trays');
ok(p.orphans.map(r=>r.id).sort().join()==='R4,R5','orphans: oil (only a draft invoice) and the old bone receipt; a priced receipt (R6) is not in either list');
// near: one day off and a different quantity
{const J=inv();J.stockReceipts[0].date=day(4);J.stockReceipts[0].quantity=9;ok(PW.linkPlan(J,pr).pairs.find(x=>x.itemId==='BONE').kind==='near','one day off → near');J.stockReceipts[0].date=day(9);ok(!PW.linkPlan(J,pr).pairs.some(x=>x.itemId==='BONE'),'4 days off → not offered (±3)');}

let c=ctx(),o=PW.linkReceipts(I,c,{links:[{invoiceId:'INV-1',line:1,receiptIds:['R2','R3']}]});const r2=I.stockReceipts.find(r=>r.id==='R2');
ok(o.receipts===2&&r2.invoiceId==='INV-1'&&r2.invoiceLink==='matched'&&r2.linkSource==='manual'&&r2.unitCostToman===6000&&r2.totalPriceToman===360000&&r2.priceBeforeInvoice.unitCostToman===null,'linked: price from the line, previous kept');
ok(I.inventoryMovements.find(m=>m.id==='MOV-R2').unitCostToman===6000&&I.purchaseInvoices[0].receiptIds.join()==='R2,R3'&&c.auditExtra.count===2,'movement cost, invoice receiptIds, audit');
ok(!PW.linkPlan(I,pr).pairs.some(x=>x.itemId==='EGG'),'a linked line is not offered again');
throws(()=>PW.linkReceipts(I,ctx(),{links:[{invoiceId:'INV-1',line:1,receiptIds:['R5']}]}),/از قبل ورود انبار/,'line already has its receipt');
throws(()=>PW.linkReceipts(I,ctx(),{links:[{invoiceId:'INV-1',line:0,receiptIds:['R2']}]}),/بی‌قیمت/,'a linked receipt cannot be linked again');
throws(()=>PW.linkReceipts(I,ctx(),{links:[{invoiceId:'INV-1',line:0,receiptIds:['R4']}]}),/یکی نیست/,'different item refused');
throws(()=>PW.linkReceipts(I,ctx(),{links:[{invoiceId:'INV-2',line:0,receiptIds:['R4']}]}),/نهایی/,'draft invoice refused');
throws(()=>PW.linkReceipts(I,ctx(),{links:[{invoiceId:'INV-1',line:0,receiptIds:['R6']}]}),/بی‌قیمت/,'a priced receipt refused');

// unlink: previous price back
PW.unlinkReceipt(I,ctx(),{id:'R3',reason:'اشتباه'});const r3=I.stockReceipts.find(r=>r.id==='R3');
ok(!r3.invoiceId&&r3.unitCostToman===null&&r3.unlinkedInvoiceId==='INV-1'&&!I.purchaseInvoices[0].receiptIds.includes('R3'),'unlink restores the receipt');
throws(()=>PW.unlinkReceipt(I,ctx(),{id:'R1',reason:'x'}),/وصل نشده/,'only manual links can be unlinked');
throws(()=>PW.unlinkReceipt(I,ctx(),{id:'R2',reason:''}),/علت/,'reason required');

// an invoice edit keeps the manual link (new price), drops it when the item leaves the invoice
c=ctx();PW.editInvoice(I,c,{id:'INV-1',supplierId:'SUP-1',number:'A1',date:day(5),status:'finalized',stockMode:'none',lines:[{itemId:'BONE',quantity:10,packageQuantity:1,unitPrice:60000},{itemId:'EGG',quantity:3,packageQuantity:30,unitPrice:200000}]},{pricing:pr,suppliers:sup});
ok(r2.invoiceId==='INV-1'&&r2.linkSource==='manual'&&Math.abs(r2.unitCostToman-600000/90)<1e-6&&c.auditExtra.stock.manualKept===1,'edit: link kept, price from the edited line');
PW.editInvoice(I,ctx(),{id:'INV-1',supplierId:'SUP-1',number:'A1',date:day(5),status:'finalized',stockMode:'none',lines:[{itemId:'BONE',quantity:10,packageQuantity:1,unitPrice:60000}]},{pricing:pr,suppliers:sup});
ok(!r2.invoiceId&&r2.unitCostToman===null&&!r2.linkSource,'edit without the item: unlinked, price back');
console.log(`qa_template_receipt_link (BL-129): ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
