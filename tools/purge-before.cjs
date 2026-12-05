// One-off, owner request 1405/09/14 (2026-12-05): inventory and purchases start on 1405/08/01 as if the 08/01 morning count
// were the opening count. The owner asked for PHYSICAL removal (not void / archive) and has his own backup; this tool also
// writes one first. Staff, payroll, finance and the catalog list are not touched.
//   1. roll back the last «شروع دوباره» (FRESH-MXA52044, cutoff 1405/08/14, a mistake: the reason said «از اول آبان»)
//      — InvWrite.rollbackStartFresh / rollbackStartFreshPrices, records and prices of 08/01–08/13 come back;
//   2. the 08/01 count becomes the opening count (START, isOpeningBaseline) — the owner adds the other items by hand;
//   3. removed: every stocktake before 08/01, the whole counts of 08/20 and 09/05; every inventory record dated before
//      08/01 (receipts, movements, waste, consumption, sales periods, beverage days, day checks, opening balances, spot
//      counts); every purchase invoice dated before 08/01 and every supplier payment before 08/01 or tied to one of them;
//      the price history rows of those invoices;
//   4. the earlier «شروع دوباره» audit rows get purgedAt, so the rollback button does not offer them any more.
// Each module: Load → change on a copy → audit row → Save → reload and compare (InvWrite.edit). Later counts recalculated.
//   node tools/purge-before.cjs --dry            on .local-data (nothing sent)
//   node tools/purge-before.cjs --live           on the server (backups in .local-data/backups first)
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js','menu-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const E=window.InvEngine,W=window.InvWrite;
const LIVE=process.argv.includes('--live'),DRY=process.argv.includes('--dry');if(LIVE===DRY){console.log('use --dry or --live');process.exit(1)}
const API=(process.env.RAYO_API||'https://chat.yekzan.com').replace(/\/+$/,'')+'/api/v1.0/'+(process.env.RAYO_API_PATH||'rayonew')+'/';
const CUT='1405/08/01',DROP_COUNTS=new Set(['1405/08/20','1405/09/05']),OP3='FRESH-MXA52044',PURGE='PURGE-'+Date.now().toString(36).toUpperCase();
const REASON='درخواست مالک: انبار و خرید از ۱ آبان ۱۴۰۵؛ شمارش صبح ۱ آبان افتتاحیه؛ سوابق پیش از آن حذف کامل';
const A=x=>Array.isArray(x)?x:[],D=x=>E.D(x);
const local=m=>JSON.parse(fs.readFileSync(path.join(__dirname,'../.local-data',m+'.json'),'utf8'));
const mem={};
const io=(module,validate)=>({module,validate,actor:()=>'Admin',pricing:()=>pricingNow,
 load:async()=>{if(DRY)return JSON.parse(JSON.stringify(mem[module]||local(module)));const r=await fetch(API+`Load?module=${module}&_=`+Date.now(),{headers:{Accept:'application/json'}});if(!r.ok)throw Error('Load '+module+' HTTP '+r.status);return E.unwrap(await r.json())},
 save:async doc=>{if(DRY){mem[module]=JSON.parse(JSON.stringify(doc));return}const r=await fetch(API+`Save?module=${module}`,{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8',Accept:'application/json, text/plain, */*'},body:JSON.stringify(doc)});if(!r.ok)throw Error('Save '+module+' HTTP '+r.status+' '+(await r.text()).slice(0,200))}});
let pricingNow=null;
const INV_DATED=['stockReceipts','inventoryMovements','wasteRecords','consumptionRecords','beverageDailyControls','dayChecks','openingBalances','spotCounts','wasteShiftDeclarations','operationalUsagePeriods'];
function purgeInventory(doc,ctx){
 const r1=W.rollbackStartFresh(doc,ctx);if(r1.operationId!==OP3)throw Error('آخرین شروع دوباره '+r1.operationId+' است، نه '+OP3);
 const oldInv=new Set(A(doc.purchaseInvoices).filter(x=>D(x.date)<CUT).map(x=>x.id)),gone={};const drop=(k,f)=>{const before=A(doc[k]);const keep=before.filter(x=>!f(x));if(before.length!==keep.length){gone[k]=before.filter(f).map(x=>x.id||null);doc[k]=keep}};
 drop('stocktakes',s=>D(s.date)<CUT||DROP_COUNTS.has(D(s.date)));
 const op=A(doc.stocktakes).filter(s=>D(s.date)===CUT);if(op.length!==1)throw Error('شمارش ۱ آبان باید دقیقاً یکی باشد: '+op.length);
 Object.assign(op[0],{status:'approved',baselineBoundary:'START',isOpeningBaseline:true,inventoryScope:op[0].inventoryScope||'RAYO',openingSetAt:ctx.at,openingSetBy:ctx.actor,openingNote:'شمارش صبح ۱ آبان؛ افتتاحیه (درخواست مالک)'});
 const ref=x=>{const s=JSON.stringify(x);for(const id of oldInv)if(s.includes('"'+id+'"'))return true;return false};
 for(const k of INV_DATED)drop(k,x=>(x&&D(x.date)&&D(x.date)<CUT)||ref(x));
 drop('salesPeriods',x=>{const d=D(x.to||x.date||x.from);return d&&d<CUT});
 drop('purchaseInvoices',x=>oldInv.has(x.id));drop('supplierPayments',x=>D(x.date)<CUT||oldInv.has(x.invoiceId)||ref(x));
 for(const e of A(doc.changeLog))if(e.action==='INVENTORY_START_FROM_DATE'&&!e.revertedAt&&!e.purgedAt){e.purgedAt=ctx.at;e.purgedBy=PURGE}
 ctx.auditExtra={operationId:PURGE,reason:REASON,cutoff:CUT,rolledBack:r1,openingCount:op[0].id,removed:Object.fromEntries(Object.entries(gone).map(([k,v])=>[k,v.length])),removedIds:gone};
 return{oldInv,gone,r1,opening:op[0]}}
function purgePricing(pdoc,ctx,{oldInv}){const r2=W.rollbackStartFreshPrices(pdoc,ctx,{operationId:OP3});
 const h=A(pdoc.ingredientPriceHistory),hk=h.filter(x=>!oldInv.has(x.invoiceId));const hGone=h.filter(x=>oldInv.has(x.invoiceId)).map(x=>x.id);pdoc.ingredientPriceHistory=hk;
 const cleared=[];for(const i of A(pdoc.ingredients))if(oldInv.has(i.lastPurchaseInvoiceId)){cleared.push({id:i.id,before:{lastPurchasePriceToman:i.lastPurchasePriceToman,lastPurchaseDate:i.lastPurchaseDate,lastPurchaseSource:i.lastPurchaseSource,lastPurchaseInvoiceId:i.lastPurchaseInvoiceId}});Object.assign(i,{lastPurchasePriceToman:0,lastPurchaseDate:'',lastPurchaseSource:'',lastPurchaseInvoiceId:''})}
 for(const e of A(pdoc.changeLog))if(e.action==='PRICES_RESET_FOR_INVENTORY_START'&&!e.revertedAt&&!e.purgedAt){e.purgedAt=ctx.at;e.purgedBy=PURGE}
 ctx.auditExtra={operationId:PURGE,reason:REASON,cutoff:CUT,rolledBack:r2,removedPriceHistory:hGone.length,removedPriceHistoryIds:hGone,clearedPrices:cleared};return{r2,hGone:hGone.length,cleared:cleared.length}}
(async()=>{
 const ioInv=io('inventory',d=>!!d&&Array.isArray(d.stocktakes)&&Array.isArray(d.inventoryMovements)),ioPr=io('pricing',d=>window.MenuWrite.validPricing(d));
 const inv0=await ioInv.load(),pr0=await ioPr.load();pricingNow=pr0;
 if(LIVE){const dir=path.join(__dirname,'../.local-data/backups');fs.mkdirSync(dir,{recursive:true});const ts=new Date().toISOString().replace(/[:.]/g,'-');
  let sup=null;try{const r=await fetch(API+'Load?module=suppliers&_='+Date.now());sup=E.unwrap(await r.json())}catch(_){}
  for(const [m,d] of [['inventory',inv0],['pricing',pr0],['suppliers',sup]])if(d)fs.writeFileSync(path.join(dir,`purge-${ts}-${m}.json`),JSON.stringify(d));console.log('backup: .local-data/backups/purge-'+ts+'-*.json')}
 const stat=d=>Object.fromEntries(['stocktakes','purchaseInvoices','supplierPayments','stockReceipts','inventoryMovements','wasteRecords','consumptionRecords','beverageDailyControls','dayChecks'].map(k=>[k,A(d[k]).length]));
 console.log('before',JSON.stringify(stat(inv0)));
 let info;const r=await W.edit(ioInv,{action:'INVENTORY_PURGED_BEFORE_DATE',details:{cutoff:CUT},mutate:(d,c)=>{info=purgeInventory(d,c);return{removed:Object.fromEntries(Object.entries(info.gone).map(([k,v])=>[k,v.length]))}}});
 console.log('inventory saved & verified',JSON.stringify(r.out),'rolled back',JSON.stringify(info.r1));console.log('after',JSON.stringify(stat(r.doc)));
 const r2=await W.edit(ioPr,{action:'PRICES_PURGED_BEFORE_DATE',details:{cutoff:CUT},mutate:(d,c)=>purgePricing(d,c,{oldInv:info.oldInv})});
 console.log('pricing saved & verified',JSON.stringify(r2.out));
 const M=E.build({inventory:r.doc,pricing:r2.doc}),pos=E.positions(M,E.CAL.today);
 const st=A(r.doc.stocktakes).filter(s=>s.status!=='void').map(s=>`${s.date} ${s.baselineBoundary||''}${s.isOpeningBaseline?' OPEN':''} ${A(s.lines).length}`);
 console.log('stocktakes now',JSON.stringify(st),'positions',pos.length,'priced items',A(r2.doc.ingredients).filter(i=>!i.isArchived&&Number(i.lastPurchasePriceToman)>0).length,'invoice min date',A(r.doc.purchaseInvoices).map(x=>x.date).sort()[0]);
 const left=k=>A(r.doc[k]).filter(x=>x&&x.date&&D(x.date)<CUT).length;console.log('left before cutoff',JSON.stringify(Object.fromEntries(['stocktakes','purchaseInvoices','supplierPayments',...INV_DATED].map(k=>[k,left(k)]))));
})().catch(e=>{console.error('FAILED:',e.message);process.exit(1)});
