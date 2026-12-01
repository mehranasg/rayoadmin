// QA (BL-103): the catalog «last purchase price» from an invoice line in another package is converted to the item's own
// package; the repair of prices written before the fix (plan, fix, rollback). Synthetic data only.
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js','menu-write.js','purchase-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const E=window.InvEngine,PW=window.PurchaseWrite;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const T=E.CAL.today,day=k=>E.CAL.k(E.CAL.i(T)-k);
const sup={suppliers:[{id:'S',code:'S',company:'تأمین',status:'فعال'}],supplierItems:[]};
const pr=()=>({ingredients:[{id:'EGG',code:'1',name:'تخم مرغ',status:'فعال',purchaseUnit:'عدد',recipeUnit:'عدد',packageQuantity:1,lastPurchasePriceToman:20000},{id:'SAUCE',code:'2',name:'سس',status:'فعال',purchaseUnit:'سطل',recipeUnit:'کیلوگرم',packageQuantity:6,lastPurchasePriceToman:3000000}],menuItems:[],recipes:[],ingredientPriceHistory:[],changeLog:[]});
const inv=()=>({meta:{},settings:{mainLocationId:'L1'},stocktakes:[],inventoryMovements:[],stockReceipts:[],purchaseInvoices:[],supplierPayments:[],changeLog:[]});
const ctx=()=>({actor:'qa',at:new Date().toISOString(),reqId:'R'+Math.random().toString(36).slice(2,8).toUpperCase(),module:'inventory'});

// a tray of 180 eggs for 4,200,000 → 23,333.33 per egg; a 6 kg bucket bought as 6 kg pack → same pack, no conversion
let I=inv(),P=pr();const a=PW.addInvoice(I,ctx(),{supplierId:'S',number:'1',date:day(2),status:'finalized',lines:[{itemId:'EGG',quantity:1,packageQuantity:180,unitPrice:4200000,updateCatalogPrice:true},{itemId:'SAUCE',quantity:2,packageQuantity:6,unitPrice:3300000,updateCatalogPrice:true}]},{pricing:P,suppliers:sup});
PW.syncInvoicePrices(P,I,a);let egg=P.ingredients[0],sauce=P.ingredients[1];
ok(Math.abs(egg.lastPurchasePriceToman-23333.33)<0.01&&egg.latestPriceToman===egg.lastPurchasePriceToman,'egg: 4,200,000 ÷ 180 × 1 = 23,333.33');
ok(sauce.lastPurchasePriceToman===3300000,'same package: price as on the invoice');
ok(egg.lastPurchaseInvoiceId===a.id&&egg.lastPurchaseDate===day(2),'last purchase invoice and date');
ok(Math.abs(E.build({inventory:I,pricing:P}).costAt('EGG',T)-23333.333)<0.01,'engine cost per egg unchanged (history)');
ok(Math.abs(PW.previousPackPrice(egg,180)-4200000)<1,'next invoice compares a tray with the tray price (no false difference)');
// equal price line (form sends updateCatalogPrice true): history row and last purchase date follow
const b=PW.addInvoice(I,ctx(),{supplierId:'S',number:'2',date:day(1),status:'finalized',lines:[{itemId:'SAUCE',quantity:1,packageQuantity:6,unitPrice:3300000,updateCatalogPrice:true}]},{pricing:P,suppliers:sup});PW.syncInvoicePrices(P,I,b);
ok(sauce.lastPurchaseDate===day(1)&&P.ingredientPriceHistory.some(h=>h.invoiceId===b.id),'same price: history row and last purchase date updated');

// repair plan: prices written before the fix (catalog = invoice pack price)
P=pr();I=inv();const c=PW.addInvoice(I,ctx(),{supplierId:'S',number:'3',date:day(3),status:'finalized',lines:[{itemId:'EGG',quantity:1,packageQuantity:180,unitPrice:4200000,updateCatalogPrice:true}]},{pricing:P,suppliers:sup});
Object.assign(P.ingredients[0],{lastPurchasePriceToman:4200000,latestPriceToman:4200000,lastPurchaseSource:'supplierInvoice',lastPurchaseInvoiceId:c.id});
let plan=PW.invoicePricePlan(P,I);ok(plan.length===1&&plan[0].id==='EGG'&&plan[0].current===4200000&&Math.abs(plan[0].correct-23333.33)<0.01&&plan[0].linePack===180,'plan: one wrong item with current and correct price');
throws(()=>PW.fixInvoicePrices(P,ctx(),{inv:I,reason:''}),/علت/,'reason required');
const f=PW.fixInvoicePrices(P,ctx(),{inv:I,reason:'BL-103'});egg=P.ingredients[0];
ok(f.count===1&&Math.abs(egg.lastPurchasePriceToman-23333.33)<0.01&&PW.invoicePricePlan(P,I).length===0,'fixed; plan empty');
ok(P.catalogPriceFixes.length===1&&P.catalogPriceFixes[0].rows[0].before.lastPurchasePriceToman===4200000,'operation kept with before values');
throws(()=>PW.fixInvoicePrices(P,ctx(),{inv:I,reason:'x'}),/نیست/,'nothing left to fix');
// rollback: back to before; a price changed since (newer invoice) is kept
const P2=JSON.parse(JSON.stringify(P));P2.ingredients[0].lastPurchasePriceToman=25000;const rb2=PW.rollbackInvoicePriceFix(P2,ctx(),{reason:'x'});ok(rb2.count===0&&rb2.kept===1&&P2.ingredients[0].lastPurchasePriceToman===25000,'newer price kept on rollback');
const rb=PW.rollbackInvoicePriceFix(P,ctx(),{reason:'برگشت'});ok(rb.count===1&&P.ingredients[0].lastPurchasePriceToman===4200000&&P.catalogPriceFixes[0].rolledBackAt&&!PW.lastPriceFix(P),'rollback restores and closes the operation');
throws(()=>PW.rollbackInvoicePriceFix(P,ctx(),{reason:'x'}),/نیست/,'no double rollback');
// a draft or voided invoice is not a source
P=pr();I=inv();const d=PW.addInvoice(I,ctx(),{supplierId:'S',number:'4',date:day(3),status:'draft',lines:[{itemId:'EGG',quantity:1,packageQuantity:180,unitPrice:4200000}]},{pricing:P,suppliers:sup});
Object.assign(P.ingredients[0],{lastPurchasePriceToman:4200000,lastPurchaseSource:'supplierInvoice',lastPurchaseInvoiceId:d.id});ok(PW.invoicePricePlan(P,I).length===0,'draft invoice is not a source');
console.log(`qa_template_invoice_price_pack: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
