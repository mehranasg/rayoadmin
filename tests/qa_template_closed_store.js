// QA (BL-087): light closed storeroom — settings, issues (STORE_ISSUE, not read by the stock totals), void, and the split of
// a count into storeroom and production shortage. Synthetic data only. Run: node qa_template_closed_store.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js','report-core.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const W=window.InvWrite,E=window.InvEngine,RC=window.ReportCore;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const near=(a,b)=>Math.abs(Number(a)-Number(b))<1e-6;const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const pricing={ingredients:[{id:'MEAT',code:'1',name:'گوشت',recipeUnit:'کیلوگرم',purchaseUnit:'کیلوگرم',packageQuantity:1,status:'فعال',itemType:'MENU_INGREDIENT'},{id:'SALT',code:'2',name:'نمک',recipeUnit:'کیلوگرم',status:'فعال'}],recipes:[],menuItems:[]};
const ctx=()=>({actor:'owner',at:'2026-11-29T08:00:00Z',reqId:'R'+Math.random().toString(36).slice(2,7),pricing});
const inv={settings:{mainLocationId:'LOC-MAIN',countPlaces:['انبار اصلی','یخچال آشپزخانه','یخچال بار']},locations:[{id:'LOC-MAIN',name:'انبار',type:'main'}],stocktakes:[],stockReceipts:[],inventoryMovements:[],wasteRecords:[],periodClosures:[]};
// settings
const cs0=W.closedStore(inv);ok(!cs0.enabled&&cs0.storePlaces[0]==='انبار اصلی'&&cs0.sections.includes('بار'),'defaults: off, «انبار اصلی» is the storeroom place, sections آشپزخانه / بار');
throws(()=>W.saveClosedStore(JSON.parse(JSON.stringify(inv)),ctx(),{enabled:true,startDate:'',itemIds:['MEAT'],storePlaces:['انبار اصلی']}),/تاریخ شروع/,'start date required');
throws(()=>W.saveClosedStore(JSON.parse(JSON.stringify(inv)),ctx(),{enabled:true,startDate:'1405/08/01',itemIds:['MEAT'],storePlaces:['زیرزمین']}),/محل‌های شمارش/,'storeroom place must be a count place');
W.saveClosedStore(inv,ctx(),{enabled:true,startDate:'1405/08/01',itemIds:['MEAT'],storePlaces:['انبار اصلی']});ok(W.closedStore(inv).enabled&&W.closedStore(inv).itemIds[0]==='MEAT','saved');
// issues
throws(()=>W.addIssues(inv,ctx(),{date:'1405/08/05',section:'آشپزخانه',lines:[{itemId:'SALT',quantity:1}]}),/قلم کنترلی نیست/,'only controlled items');
throws(()=>W.addIssues(inv,ctx(),{date:'1405/07/20',section:'آشپزخانه',lines:[{itemId:'MEAT',quantity:1}]}),/قبل از شروع/,'not before the start date');
throws(()=>W.addIssues(inv,ctx(),{date:'1405/08/05',section:'',lines:[{itemId:'MEAT',quantity:1}]}),/بخش/,'section required');
const o=W.addIssues(inv,ctx(),{date:'1405/08/05',section:'آشپزخانه',lines:[{itemId:'MEAT',quantity:6}]});W.addIssues(inv,ctx(),{date:'1405/08/08',section:'آشپزخانه',lines:[{itemId:'MEAT',quantity:5}]});
const m=inv.inventoryMovements.find(x=>x.id===o.ids[0]);ok(m.movementType==='STORE_ISSUE'&&m.quantity===6&&m.toLocationId==='PRODUCTION'&&m.section==='آشپزخانه','issue movement');
const bad=W.addIssues(inv,ctx(),{date:'1405/08/09',section:'بار',lines:[{itemId:'MEAT',quantity:100}]});W.voidIssue(inv,ctx(),{id:bad.ids[0],reason:'اشتباه'});ok(inv.inventoryMovements.find(x=>x.id===bad.ids[0]).status==='void','void, not deleted');
throws(()=>W.voidIssue(inv,ctx(),{id:bad.ids[0],reason:'x'}),/قبلاً باطل/,'no double void');
{const o2=W.addIssues(inv,ctx(),{date:'1405/08/08',section:'بار',lines:[{itemId:'MEAT',quantity:2}],personnelId:'EMP-7'});ok(inv.inventoryMovements.find(x=>x.id===o2.ids[0]).createdByPersonnelId==='EMP-7','who issued (staff app) is kept');
 ok(near(W.issuedOn(inv,'1405/08/08','MEAT'),7)&&W.issuedOn(inv,'1405/08/09','MEAT')===null&&W.issuedOn(inv,'1405/08/05','SALT')===null,'issued on a day (void left out): fills the beverage inflow');
 W.voidIssue(inv,ctx(),{id:o2.ids[0],reason:'x'})}
// the stock totals do not read issues
{const M=E.build({inventory:{...inv,stocktakes:[{id:'S0',date:'1405/08/01',status:'approved',inventoryScope:'RAYO',lines:[{ingredientId:'MEAT',actual:20}]}]},pricing});const p=E.positions(M,'1405/08/10').find(r=>r.id==='MEAT');ok(near(p.qty,20),'issues do not change the stock total')}
// split: base count 1405/08/01 store 15 + prod 5; purchases 10; issues 11; sales 9; waste 1; end store 12 + prod 2
// store = 15 + 10 − 11 − 12 = 2 (short); prod = 5 + 11 − 9 − 1 − 2 = 4 (short); total = 6
inv.stocktakes=[{id:'S0',date:'1405/08/01',status:'approved',inventoryScope:'RAYO',lines:[{ingredientId:'MEAT',actual:20,countParts:[{place:'انبار اصلی',base:15},{place:'یخچال آشپزخانه',base:5}]}]},
 {id:'S1',date:'1405/08/10',status:'approved',inventoryScope:'RAYO',lines:[{ingredientId:'MEAT',itemNameSnapshot:'گوشت',unitSnapshot:'کیلوگرم',unitCost:1000,baseDate:'1405/08/01',baseQuantity:20,purchaseQty:10,salesConsumption:9,wasteQty:1,otherOutQty:0,expected:20,actual:14,variance:-6,countParts:[{place:'انبار اصلی',base:12},{place:'یخچال آشپزخانه',base:2}]}]}];
const sp=RC.storeSplit(inv,{date:'1405/08/10',itemIds:['MEAT'],storePlaces:['انبار اصلی'],startDate:'1405/08/01'})[0];
ok(near(sp.issues,11),'issues of the period (void one left out)');ok(near(sp.store,2)&&near(sp.prod,4)&&near(sp.store+sp.prod,sp.total),'store 2 + production 4 = stocktake shortage 6');
ok(near(sp.storeValue,2000)&&sp.flags.length===0,'values; no flags');
{const i2=JSON.parse(JSON.stringify(inv));delete i2.stocktakes[1].lines[0].countParts;const s2=RC.storeSplit(i2,{date:'1405/08/10',itemIds:['MEAT'],storePlaces:['انبار اصلی']})[0];ok(s2.store===null&&s2.flags.includes('places'),'a count without places cannot be split')}
{const i3=JSON.parse(JSON.stringify(inv));i3.stocktakes[0].baselineBoundary='START';i3.inventoryMovements.push({movementType:'STORE_ISSUE',ingredientId:'MEAT',date:'1405/08/01',quantity:1,status:'posted'});const s3=RC.storeSplit(i3,{date:'1405/08/10',itemIds:['MEAT'],storePlaces:['انبار اصلی']})[0];ok(near(s3.issues,12),'opening (start of day) base: issues of that day count')}
console.log(`qa_template_closed_store: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
