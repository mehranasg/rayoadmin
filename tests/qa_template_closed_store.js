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
throws(()=>W.addIssues(JSON.parse(JSON.stringify(inv)),ctx(),{date:'1405/08/05',section:'آشپزخانه',lines:[{itemId:'MEAT',quantity:1}]}),/تحویل‌گیرنده/,'receiver required (BL-130)');
ok(W.closedStore(inv).sections.join()==='آشپزخانه,بار,سالن','three destinations with «سالن»');
throws(()=>W.addIssues(inv,ctx(),{receiver:{name:'علی'},date:'1405/08/05',section:'آشپزخانه',lines:[{itemId:'SALT',quantity:1}]}),/قلم کنترلی نیست/,'only controlled items');
throws(()=>W.addIssues(inv,ctx(),{receiver:{name:'علی'},date:'1405/07/20',section:'آشپزخانه',lines:[{itemId:'MEAT',quantity:1}]}),/قبل از شروع/,'not before the start date');
throws(()=>W.addIssues(inv,ctx(),{receiver:{name:'علی'},date:'1405/08/05',section:'',lines:[{itemId:'MEAT',quantity:1}]}),/بخش/,'section required');
const o=W.addIssues(inv,ctx(),{receiver:{name:'علی'},date:'1405/08/05',section:'آشپزخانه',lines:[{itemId:'MEAT',quantity:6}]});W.addIssues(inv,ctx(),{receiver:{name:'علی'},date:'1405/08/08',section:'آشپزخانه',lines:[{itemId:'MEAT',quantity:5}]});
const m=inv.inventoryMovements.find(x=>x.id===o.ids[0]);ok(m.movementType==='STORE_ISSUE'&&m.quantity===6&&m.toLocationId==='PRODUCTION'&&m.section==='آشپزخانه','issue movement');
const bad=W.addIssues(inv,ctx(),{receiver:{name:'علی'},date:'1405/08/09',section:'بار',lines:[{itemId:'MEAT',quantity:100}]});W.voidIssue(inv,ctx(),{id:bad.ids[0],reason:'اشتباه'});ok(inv.inventoryMovements.find(x=>x.id===bad.ids[0]).status==='void','void, not deleted');
throws(()=>W.voidIssue(inv,ctx(),{id:bad.ids[0],reason:'x'}),/قبلاً باطل/,'no double void');
{const o2=W.addIssues(inv,ctx(),{receiver:{name:'علی'},date:'1405/08/08',section:'بار',lines:[{itemId:'MEAT',quantity:2}],personnelId:'EMP-7'});ok(inv.inventoryMovements.find(x=>x.id===o2.ids[0]).createdByPersonnelId==='EMP-7','who issued (staff app) is kept');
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
// mode «all» (decision 1405/09/10): every stock item except parked items, direct-delivery groups and per-item exceptions
{const pr2={ingredients:[...pricing.ingredients,{id:'BREAD',name:'نان',recipeUnit:'عدد',status:'فعال',category:'نان'},{id:'BAG',name:'کیسه',recipeUnit:'عدد',status:'فعال',category:'یکبار مصرف'},{id:'OIL',name:'روغن',recipeUnit:'لیتر',status:'فعال'},{id:'SVC',name:'خدمات',recipeUnit:'عدد',status:'فعال',itemType:'NON_STOCK'},{id:'OLD',name:'قدیمی',recipeUnit:'عدد',status:'غیرفعال'}]};
 const c2=()=>({...ctx(),pricing:pr2}),i4=JSON.parse(JSON.stringify(inv));i4.settings.itemControlLevels={BAG:'PARKED'};
 const out=W.saveClosedStore(i4,c2(),{enabled:true,startDate:'1405/08/01',mode:'all',excludeGroups:['نان'],excludeItems:['SALT'],includeItems:[],storePlaces:['انبار اصلی']});
 let cs=W.closedStore(i4,pr2);ok(out.mode==='all'&&cs.mode==='all'&&JSON.stringify(cs.itemIds.sort())===JSON.stringify(['MEAT','OIL']),'all: parked, direct-delivery group, exception, non-stock and inactive left out → '+cs.itemIds);
 ok(JSON.stringify(i4.settings.closedStore.itemIds.sort())===JSON.stringify(['MEAT','OIL'])&&JSON.stringify(W.closedStore(i4).itemIds.sort())===JSON.stringify(['MEAT','OIL']),'resolved list kept for callers without pricing');
 pr2.ingredients.push({id:'NEW',name:'تازه',recipeUnit:'کیلوگرم',status:'فعال'});ok(W.closedStore(i4,pr2).itemIds.includes('NEW'),'a new catalog item joins by itself');
 W.saveClosedStore(i4,c2(),{enabled:true,startDate:'1405/08/01',mode:'all',excludeGroups:['نان'],excludeItems:[],includeItems:['BREAD'],storePlaces:['انبار اصلی']});ok(W.closedStore(i4,pr2).itemIds.includes('BREAD')&&W.closedStore(i4,pr2).itemIds.includes('SALT'),'include wins over the group; exception removed');
 W.addIssues(i4,c2(),{receiver:{name:'علی'},date:'1405/08/05',section:'بار',lines:[{itemId:'OIL',quantity:1}]});ok(i4.inventoryMovements.some(m=>m.ingredientId==='OIL'),'issue of an item controlled by the rule');
 throws(()=>W.addIssues(i4,c2(),{receiver:{name:'علی'},date:'1405/08/05',section:'بار',lines:[{itemId:'BAG',quantity:1}]}),/قلم کنترلی نیست/,'parked item cannot be issued');
 W.saveClosedStore(i4,c2(),{enabled:true,startDate:'1405/08/01',mode:'list',itemIds:['MEAT'],storePlaces:['انبار اصلی']});cs=W.closedStore(i4,pr2);ok(cs.mode==='list'&&cs.itemIds.length===1&&!i4.settings.closedStore.excludeGroups,'back to list mode')}
// main storeroom on hand: store share of the latest count + receipts − issues after it
{const i5=JSON.parse(JSON.stringify(inv));i5.stockReceipts=[{id:'R1',ingredientId:'MEAT',date:'1405/08/10',quantity:3,status:'posted'},{id:'R2',ingredientId:'MEAT',date:'1405/08/12',quantity:4,status:'posted'},{id:'R3',ingredientId:'MEAT',date:'1405/08/13',quantity:50,status:'void'}];
 i5.inventoryMovements.push({movementType:'STORE_ISSUE',ingredientId:'MEAT',date:'1405/08/10',quantity:7,status:'posted'},{movementType:'STORE_ISSUE',ingredientId:'MEAT',date:'1405/08/14',quantity:5,status:'posted'});
 const o5=RC.storeOnHand(i5,{date:'1405/08/15',itemIds:['MEAT','SALT'],storePlaces:['انبار اصلی'],startDate:'1405/08/01'});
 ok(near(o5[0].count,12)&&o5[0].countDate==='1405/08/10'&&near(o5[0].receipts,4)&&near(o5[0].issues,5)&&near(o5[0].qty,11),'12 counted (night of 08/10) + 4 − 5 = 11; same-day records are inside the count');
 ok(o5[1].qty===null&&o5[1].flag==='noCount','item never counted: null');
 const o6=RC.storeOnHand(i5,{date:'1405/08/11',itemIds:['MEAT'],storePlaces:['انبار اصلی'],startDate:'1405/08/01'})[0];ok(near(o6.qty,12),'a past date: nothing after it');
 const o7=RC.storeOnHand(i5,{date:'1405/08/15',itemIds:['MEAT'],storePlaces:['انبار اصلی'],startDate:'1405/08/11'})[0];ok(o7.qty===null&&o7.flag==='noCount','counts before the start date are not a base');
 const i6=JSON.parse(JSON.stringify(i5));delete i6.stocktakes[1].lines[0].countParts;ok(RC.storeOnHand(i6,{date:'1405/08/15',itemIds:['MEAT'],storePlaces:['انبار اصلی']})[0].flag==='places','latest count without places: cannot split');
 const i7=JSON.parse(JSON.stringify(i5));i7.inventoryMovements.push({movementType:'STORE_ISSUE',ingredientId:'MEAT',date:'1405/08/15',quantity:20,status:'posted'});ok(RC.storeOnHand(i7,{date:'1405/08/15',itemIds:['MEAT'],storePlaces:['انبار اصلی']})[0].flag==='negative','negative flagged')}
// BL-104: beverage «ورودی روز» follows the storeroom issues, whatever the order of entry
{const pr3={ingredients:[...pricing.ingredients,{id:'COLA',name:'کوکا',recipeUnit:'عدد',status:'فعال'},{id:'FANTA',name:'فانتا',recipeUnit:'عدد',status:'فعال'}]};
 const c3=()=>({...ctx(),pricing:pr3}),i8=JSON.parse(JSON.stringify(inv));i8.inventoryMovements=[];W.saveClosedStore(i8,c3(),{enabled:true,startDate:'1405/08/01',mode:'list',itemIds:['COLA','FANTA'],storePlaces:['انبار اصلی']});
 const line=(id,inflow)=>({ingredientId:id,itemNameSnapshot:id,morningUpper:5,morningLower:10,inflow,nonSale:0,nightUpper:4,nightLower:20,sales:3});
 i8.beverageDailyControls=[{id:'B1',date:'1405/08/20',status:'posted',lines:[line('COLA',null),line('FANTA',12)]},{id:'B2',date:'1405/08/21',status:'posted',lines:[line('COLA',null)]}];
 const L=(d,id)=>i8.beverageDailyControls.find(r=>r.date===d).lines.find(l=>l.ingredientId===id);
 // night count saved first with an empty inflow; the issue is recorded the next morning with last night's date
 const o1=W.addIssues(i8,c3(),{receiver:{name:'علی'},date:'1405/08/20',section:'بار',lines:[{itemId:'COLA',quantity:24},{itemId:'FANTA',quantity:6}]});
 ok(L('1405/08/20','COLA').inflow===24&&L('1405/08/20','COLA').inflowIssueQty===24&&o1.bev.length===1,'empty inflow filled from the late issue (24)');
 ok(L('1405/08/20','FANTA').inflow===12,'a different typed number (12) is kept');
 ok(L('1405/08/21','COLA').inflow===null,'another day untouched');
 ok(i8.beverageDailyControls[0].revisions?.length===1&&i8.beverageDailyControls[0].revisions[0].line.inflow===null,'old line kept in revisions');
 W.addIssues(i8,c3(),{receiver:{name:'علی'},date:'1405/08/20',section:'بار',lines:[{itemId:'COLA',quantity:6}]});ok(L('1405/08/20','COLA').inflow===30,'a second issue the same day adds up (30)');
 // a value the table pre-filled (equal to the issues, no marker) follows the next issue too
 W.addIssues(i8,c3(),{receiver:{name:'علی'},date:'1405/08/21',section:'بار',lines:[{itemId:'COLA',quantity:12}]});
 const l21=L('1405/08/21','COLA');l21.inflow=12;delete l21.inflowIssueQty;W.addIssues(i8,c3(),{receiver:{name:'علی'},date:'1405/08/21',section:'بار',lines:[{itemId:'COLA',quantity:12}]});ok(L('1405/08/21','COLA').inflow===24,'pre-filled value equal to the issues follows (12 → 24)');
 // staff changes the synced value by hand: kept afterwards
 L('1405/08/20','COLA').inflow=28;W.addIssues(i8,c3(),{receiver:{name:'علی'},date:'1405/08/20',section:'بار',lines:[{itemId:'COLA',quantity:2}]});ok(L('1405/08/20','COLA').inflow===28,'hand-changed value is not overwritten');
 // void: a synced line goes back to the remaining issues, then to empty
 const i9=JSON.parse(JSON.stringify(i8));i9.beverageDailyControls[0].lines[0]=line('COLA',null);i9.inventoryMovements=[];const a9=W.addIssues(i9,c3(),{receiver:{name:'علی'},date:'1405/08/20',section:'بار',lines:[{itemId:'COLA',quantity:10}]}),b9=W.addIssues(i9,c3(),{receiver:{name:'علی'},date:'1405/08/20',section:'بار',lines:[{itemId:'COLA',quantity:5}]});
 const L9=()=>i9.beverageDailyControls[0].lines[0];ok(L9().inflow===15,'15 from two issues');W.voidIssue(i9,c3(),{id:b9.ids[0],reason:'اشتباه'});ok(L9().inflow===10,'void → 10');W.voidIssue(i9,c3(),{id:a9.ids[0],reason:'اشتباه'});ok(L9().inflow===null&&L9().inflowIssueQty===undefined,'void all → empty again');
 // beverage saved after the issue with an empty inflow (single-item form): the follow-up sync completes it
 const i10=JSON.parse(JSON.stringify(i9));i10.inventoryMovements=[];W.addIssues(i10,c3(),{receiver:{name:'علی'},date:'1405/08/22',section:'بار',lines:[{itemId:'FANTA',quantity:8}]});i10.beverageDailyControls.push({id:'B3',date:'1405/08/22',status:'posted',lines:[line('FANTA',null)]});
 const s10=W.syncBevInflow(i10,c3(),{dates:['1405/08/22']});ok(s10.length===1&&i10.beverageDailyControls[2].lines[0].inflow===8,'later beverage save completed (8)');ok(W.syncBevInflow(i10,c3(),{dates:['1405/08/22']}).length===0,'second run: nothing to do');
 const i11=JSON.parse(JSON.stringify(i10));i11.beverageDailyControls[2].status='void';i11.beverageDailyControls[2].lines[0].inflow=null;ok(W.syncBevInflow(i11,c3(),{dates:['1405/08/22']}).length===0,'void beverage record untouched')}
console.log(`qa_template_closed_store:${pass} passed, ${fail} failed`);process.exit(fail?1:0);
