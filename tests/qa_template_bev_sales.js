// QA: beverage «فروش» from the sales files (BL-135) — InvWrite.bevSalesOn / syncBevSales in app/core/js/inventory-write.js
//  units of a beverage on a day = items sold that day (Sepidz + Snapp, one-day files) × recipe quantity; a beverage that is in
//  a file of several days covering the day gives no number (others still do); an empty or still-synced line follows, a number typed by staff is kept; a voided
//  file clears the synced value; the old line goes to the record's revisions.
// Run: node qa_template_bev_sales.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const W=window.InvWrite;
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const pricing={ingredients:[{id:'cola',code:'201',name:'نوشابه قوطی',status:'فعال',recipeUnit:'عدد',lastPurchasePriceToman:10},{id:'dough',code:'202',name:'دوغ',status:'فعال',recipeUnit:'عدد',lastPurchasePriceToman:5}],
 menuItems:[{id:'m-cola',name:'کوکا'},{id:'m-combo',name:'منوی ترکیبی'},{id:'m-dough',name:'دوغ لیوانی'}],
 recipes:[{menuItemId:'m-cola',ingredientId:'cola',quantity:1,recipeUnit:'عدد',wastePercent:0},{menuItemId:'m-combo',ingredientId:'cola',quantity:2,recipeUnit:'عدد',wastePercent:0},{menuItemId:'m-dough',ingredientId:'dough',quantity:1,recipeUnit:'عدد',wastePercent:0}],
 recipeVersions:[],ingredientPriceHistory:[],preparedItems:[]};
const line=(id,o={})=>({ingredientId:id,itemNameSnapshot:id,morningUpper:10,inflow:null,sales:null,...o});
const doc=()=>({meta:{},settings:{},stocktakes:[],stockReceipts:[],wasteRecords:[],consumptionRecords:[],inventoryMovements:[],changeLog:[],
 salesPeriods:[{id:'S1',from:'1405/09/01',to:'1405/09/01',salesSource:'SEPIDZ',status:'posted',lines:[{menuItemId:'m-cola',quantity:5},{menuItemId:'m-combo',quantity:2}]},
  {id:'N1',from:'1405/09/01',to:'1405/09/01',salesSource:'SNAPP',status:'posted',lines:[{menuItemId:'m-cola',quantity:3}]},
  {id:'S2',from:'1405/09/02',to:'1405/09/02',salesSource:'SEPIDZ',status:'posted',lines:[{menuItemId:'m-cola',quantity:4}]},{id:'N2',from:'1405/09/02',to:'1405/09/08',salesSource:'SNAPP',status:'posted',lines:[{menuItemId:'m-cola',quantity:14}]}],
 beverageDailyControls:[{id:'B1',date:'1405/09/01',status:'submitted',lines:[line('cola'),line('dough'),line('x-none',{sales:7})]},{id:'B2',date:'1405/09/02',status:'submitted',lines:[line('cola')]}]});
const ctx=()=>({actor:'qa',at:new Date().toISOString()});

let d=doc(),days=W.bevSalesOn(d,pricing,['1405/09/01','1405/09/02']);const d1=days.get('1405/09/01'),d2=days.get('1405/09/02');
ok(d1.daily&&!d1.multi&&W.bevSalesQty(d1,'cola')===12,'Sepidz 5 + 2×2 + Snapp 3 = 12 cans');ok(W.bevSalesQty(d1,'dough')===0,'nothing sold = 0 on a daily day');
ok(d2.multiBy.has('cola')&&W.bevSalesQty(d2,'cola')===null,'a beverage inside a several-day file gives no number');ok(W.bevSalesQty(d2,'dough')===0,'a beverage not in that file still counts (0)');ok([...d1.sources].sort().join()==='SEPIDZ,SNAPP','both sources seen');

let out=W.syncBevSales(d,ctx(),{dates:['1405/09/01','1405/09/02'],pricing});const L=d.beverageDailyControls[0].lines;
ok(out.length===2&&L[0].sales===12&&L[0].salesFromFiles===12&&L[1].sales===0,'empty sales filled (12, 0): '+out.length);
ok(L[2].sales===7&&d.beverageDailyControls[1].lines[0].sales===null,'a typed number and a beverage of a several-day file are left alone');
ok(d.beverageDailyControls[0].revisions.length===2&&/فایل فروش/.test(d.beverageDailyControls[0].revisions[0].replacedBy),'old lines in revisions');
ok(W.syncBevSales(d,ctx(),{dates:['1405/09/01'],pricing}).length===0,'second run changes nothing');

// a later file (Snapp void → only Sepidz) moves a synced number; a typed one stays
d.salesPeriods[1].status='void';L[1]={...L[1],sales:2};out=W.syncBevSales(d,ctx(),{dates:['1405/09/01'],pricing});
ok(out.length===1&&L[0].sales===9&&L[1].sales===2,'synced value follows the files (9), typed value kept (2)');
// all of the day voided → the day is no longer «daily» → the synced value is cleared
d.salesPeriods[0].status='void';out=W.syncBevSales(d,ctx(),{dates:['1405/09/01'],pricing});ok(out.length===1&&L[0].sales===null&&L[0].salesFromFiles===undefined,'files voided → synced value cleared');
// no dates → every beverage day; a void record is skipped
d=doc();d.beverageDailyControls[1].status='void';out=W.syncBevSales(d,ctx(),{pricing});ok(out.length===2,'all days when no dates are given');

console.log(`beverage sales from files (BL-135): ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
