// QA (BL-130): closed storeroom with each part on its own count days — InvWrite.addPartCount (count of only the storeroom or
// only production, its own stocktake the engine never reads), ReportCore.storeParts (each part against its own previous count)
// and storeOnHand reading a storeroom-only count; the issue receiver. Synthetic data only.
// Run: node qa_template_store_parts.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js','report-core.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const W=window.InvWrite,E=window.InvEngine,RC=window.ReportCore;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const near=(a,b)=>Math.abs(Number(a)-Number(b))<1e-6;const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const pricing={ingredients:[{id:'MEAT',code:'1',name:'گوشت',recipeUnit:'کیلوگرم',purchaseUnit:'بسته',packageQuantity:2,status:'فعال',itemType:'MENU_INGREDIENT',lastPurchasePriceToman:100},{id:'SALT',code:'2',name:'نمک',recipeUnit:'کیلوگرم',status:'فعال'}],
 menuItems:[{id:'m1',name:'کباب'}],recipes:[{menuItemId:'m1',ingredientId:'MEAT',quantity:0.2,recipeUnit:'کیلوگرم',wastePercent:0}],recipeVersions:[],ingredientPriceHistory:[],preparedItems:[]};
const ctx=()=>({actor:'owner',at:'2026-11-29T08:00:00Z',reqId:'R'+Math.random().toString(36).slice(2,7),pricing});
const inv={settings:{mainLocationId:'LOC-MAIN',countPlaces:['انبار اصلی','یخچال بار']},locations:[{id:'LOC-MAIN',name:'انبار',type:'main'}],inventoryMovements:[],consumptionRecords:[],periodClosures:[],changeLog:[],
 stocktakes:[{id:'ST-W1',date:'1405/08/01',inventoryScope:'RAYO',baselineBoundary:'END',status:'approved',lines:[{ingredientId:'MEAT',actual:12,countParts:[{place:'انبار اصلی',base:10},{place:'یخچال بار',base:2}]}]}],
 stockReceipts:[{id:'R1',date:'1405/08/03',ingredientId:'MEAT',quantity:5,status:'active'}],
 wasteRecords:[{id:'WS1',date:'1405/08/05',itemId:'MEAT',quantity:0.5,reason:'خراب شد',status:'active'}],
 salesPeriods:[{id:'S1',from:'1405/08/02',to:'1405/08/05',status:'posted',lines:[{menuItemId:'m1',quantity:20}]}]};
W.saveClosedStore(inv,ctx(),{enabled:true,startDate:'1405/08/01',itemIds:['MEAT'],storePlaces:['انبار اصلی']});

// issue with its receiver
W.addIssues(inv,ctx(),{date:'1405/08/04',section:'سالن',receiver:{id:'P-1',name:'رضا'},lines:[{itemId:'MEAT',quantity:4}]});
const iss=inv.inventoryMovements.find(m=>m.movementType==='STORE_ISSUE');ok(iss.section==='سالن'&&iss.receivedByName==='رضا'&&iss.receivedByPersonnelId==='P-1','issue keeps section «سالن» and the receiver');

// part counts
throws(()=>W.addPartCount(JSON.parse(JSON.stringify(inv)),ctx(),{date:'1405/08/05',part:'X',entries:[{itemId:'MEAT',quantity:1}]}),/بخش/,'part must be STORE or PRODUCTION');
throws(()=>W.addPartCount(JSON.parse(JSON.stringify(inv)),ctx(),{date:'1405/08/05',part:'STORE',entries:[{itemId:'SALT',quantity:1}]}),/کنترلی نیست/,'only controlled items');
throws(()=>W.addPartCount(JSON.parse(JSON.stringify(inv)),ctx(),{date:'1405/07/20',part:'STORE',entries:[{itemId:'MEAT',quantity:1}]}),/شروع/,'not before the start date');
throws(()=>W.addPartCount(JSON.parse(JSON.stringify(inv)),ctx(),{date:'1405/08/05',part:'STORE',entries:[{itemId:'MEAT',quantity:'-1'}]}),/صفر یا بیشتر/,'no negative');
let o=W.addPartCount(inv,ctx(),{date:'1405/08/05',part:'STORE',entries:[{itemId:'MEAT',quantity:5,unit:'بسته'}]});
let st=inv.stocktakes.find(s=>s.id===o.id);ok(o.created&&st.inventoryScope==='STORE'&&st.locationId===''&&st.lines[0].actual===10&&st.lines[0].entryUnit==='بسته','storeroom count saved in the base unit (5 packs = 10 kg)');
o=W.addPartCount(inv,ctx(),{date:'1405/08/05',part:'STORE',entries:[{itemId:'MEAT',quantity:'10.5'}]});ok(!o.created&&st.lines.length===1&&st.lines[0].actual===10.5&&st.revisions.length===1,'same day again: line replaced, old one in revisions');
W.addPartCount(inv,ctx(),{date:'1405/08/06',part:'PRODUCTION',entries:[{itemId:'MEAT',quantity:1}]});
ok(inv.stocktakes.filter(E.isPartCount).length===2,'two part counts');

// the engine never reads them
const M=E.build({inventory:inv,pricing});ok(M.points.get('MEAT').length===1,'engine: only the whole count is a count point');
ok(!W.lastCountDates(inv).has('MEAT')||W.lastCountDates(inv).get('MEAT')==='1405/08/01','last count date ignores part counts');

// each part against its own previous count
const rows=RC.storeParts(inv,M,{itemIds:['MEAT'],storePlaces:['انبار اصلی'],startDate:'1405/08/01',to:'1405/08/10'}),r=rows[0];
// storeroom: 10 (whole 08/01 night) + 5 − 4 − 10.5 (08/05 night) = 0.5 short
ok(r.store&&r.store.from.date==='1405/08/01'&&!r.store.from.part&&r.store.to.date==='1405/08/05'&&r.store.to.part&&near(r.store.receipts,5)&&near(r.store.issues,4)&&near(r.store.short,0.5)&&near(r.store.value,25),'storeroom shortage 0.5 kg (= 25: 100 per 2 kg pack)');
// production: 2 + 4 issued − 4 kg sold (20 × 0.2) − 0.5 waste − 1 (08/06 night) = 0.5 short
ok(r.prod&&r.prod.to.date==='1405/08/06'&&near(r.prod.issues,4)&&near(r.prod.sales,4)&&near(r.prod.waste,0.5)&&near(r.prod.short,0.5),'production shortage 0.5 kg');
ok(RC.storeParts(inv,M,{itemIds:['MEAT'],storePlaces:['انبار اصلی'],startDate:'1405/08/01',to:'1405/08/05'})[0].prod===null,'«to» before the production count: one production count only');
// a part count wins over a whole count of the same moment
{const i2=JSON.parse(JSON.stringify(inv));i2.stocktakes.push({id:'ST-W2',date:'1405/08/05',inventoryScope:'RAYO',baselineBoundary:'END',status:'approved',lines:[{ingredientId:'MEAT',actual:12,countParts:[{place:'انبار اصلی',base:9},{place:'یخچال بار',base:3}]}]});
 const r2=RC.storeParts(i2,E.build({inventory:i2,pricing}),{itemIds:['MEAT'],storePlaces:['انبار اصلی'],startDate:'1405/08/01',to:'1405/08/10'})[0];ok(near(r2.store.end,10.5),'storeroom-only count of the same day wins over the whole count split')}

// storeroom on hand reads a storeroom-only count
const oh=RC.storeOnHand(inv,{date:'1405/08/05',itemIds:['MEAT'],storePlaces:['انبار اصلی'],startDate:'1405/08/01'})[0];ok(oh.countDate==='1405/08/05'&&near(oh.count,10.5)&&near(oh.qty,10.5),'on hand from the storeroom-only count');
console.log(`qa_template_store_parts (BL-130): ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
