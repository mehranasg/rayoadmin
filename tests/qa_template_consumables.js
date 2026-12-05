// QA (BL-134): general consumables control — ReportCore.consumablePurchases (use = purchases: final invoice lines + direct
// receipts without an invoice) and ReportCore.consumables (head by group/name, % of sales against the band, cost per receipt,
// the month against the average of the 3 before it). Synthetic data only. Run: node qa_template_consumables.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','report-core.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const RC=window.ReportCore;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};const near=(a,b)=>Math.abs(a-b)<1e-6;
const pricing={ingredients:[{id:'DET',name:'مایع ظرفشویی',category:'شوینده و بهداشتی',itemType:'OPERATIONAL_CONSUMABLE'},{id:'BAG',name:'کیسه زباله',category:'لوازم',itemType:'OPERATIONAL_CONSUMABLE'},
 {id:'CUP',name:'لیوان یک بار مصرف',category:'لوازم',itemType:'OPERATIONAL_CONSUMABLE'},{id:'MEAT',name:'گوشت',category:'پروتئین',itemType:'MENU_INGREDIENT'}]};
const inv={purchaseInvoices:[
  {id:'I1',date:'1405/06/10',status:'finalized',lines:[{ingredientId:'DET',lineTotalToman:1000},{ingredientId:'MEAT',lineTotalToman:99999}]},
  {id:'I2',date:'1405/07/10',status:'finalized',lines:[{ingredientId:'DET',lineTotalToman:1000}]},{id:'I3',date:'1405/08/10',status:'finalized',lines:[{ingredientId:'DET',lineTotalToman:1000},{ingredientId:'CUP',lineTotalToman:600}]},
  {id:'I4',date:'1405/09/05',status:'finalized',lines:[{ingredientId:'DET',lineTotalToman:2000}]},{id:'I5',date:'1405/09/06',status:'draft',lines:[{ingredientId:'DET',lineTotalToman:5000}]},{id:'I6',date:'1405/09/07',status:'void',lines:[{ingredientId:'BAG',lineTotalToman:5000}]}],
 stockReceipts:[{id:'R1',date:'1405/09/03',ingredientId:'BAG',quantity:2,status:'posted',totalPriceToman:null},{id:'R2',date:'1405/09/04',ingredientId:'BAG',quantity:1,status:'posted',totalPriceToman:300},
  {id:'R3',date:'1405/09/05',ingredientId:'DET',quantity:4,status:'posted',invoiceId:'I4',invoiceLink:'created',totalPriceToman:2000},{id:'R4',date:'1405/09/06',ingredientId:'BAG',quantity:9,status:'void'}]};
const P=RC.consumablePurchases(inv,pricing,{from:'1405/06/01',to:'1405/09/31',costAt:(id,d)=>id==='BAG'?250:0});
ok(P.length===7,'7 purchases: 5 invoice lines of consumables (meat, draft and void skipped) + 2 receipts without invoice (one linked, one void skipped): '+P.length);
ok(P.find(p=>p.ref==='R1').value===500&&P.find(p=>p.ref==='R1').est&&P.find(p=>p.ref==='R2').value===300&&!P.find(p=>p.ref==='R2').est,'receipt without price valued at the cost of the day (est); own price kept');
const cfg=RC.costHeads(null),months=[['1405/06',300000,100],['1405/07',300000,100],['1405/08',300000,100],['1405/09',200000,50]].map(([k,sales,invoices])=>({key:k,label:k,from:k+'/01',to:k+'/31',sales,invoices}));
const R=RC.consumables({months,items:pricing.ingredients,purchases:P,cfg});
const det=R.rows.find(r=>r.id==='DET'),bag=R.rows.find(r=>r.id==='BAG'),cup=R.rows.find(r=>r.id==='CUP');
ok(det.head==='cleaning'&&bag.head==='cleaning'&&cup.head==='packaging','heads: group «شوینده», name «کیسه زباله»? → by rule; «یک بار» → packaging: '+[det.head,bag.head,cup.head]);
ok(R.basis==='invoice'&&near(det.now,40)&&near(det.avg,10)&&near(det.dev,300)&&det.level==='critical','detergent: 2000 / 50 receipts = 40 per receipt vs 10 before → +300% critical');
ok(bag.value===800&&bag.est===1&&bag.n===2&&bag.avg===0&&bag.level==='warning','bin bags: first use after 3 months without → warning; est counted');
const cl=R.heads.find(h=>h.id==='cleaning');ok(near(cl.value,2800)&&near(cl.pct,1.4)&&cl.band==='ok'&&cl.min===0.5&&cl.max===1.5,'cleaning head: 2800 = 1.4% of sales, inside the 0.5–1.5 band');
ok(R.heads.find(h=>h.id==='packaging').level==='ok'||R.heads.find(h=>h.id==='packaging').now===0,'packaging: nothing this month');
ok(near(R.total.value,2800)&&near(R.total.perInvoice,56)&&R.total.months===3,'total of the month and per receipt');
// a month without cash reports → compared on % of sales
{const R3=RC.consumables({months:months.map((m,k)=>k===2?{...m,coverage:0.5}:m),items:pricing.ingredients,purchases:P,cfg});ok(R3.basis==="sales","cash reports on half the days of one month → % of sales")}
const R2=RC.consumables({months:months.map((m,k)=>k===1?{...m,invoices:0}:m),items:pricing.ingredients,purchases:P,cfg});ok(R2.basis==='sales'&&near(R2.rows.find(r=>r.id==='DET').now,1),'basis falls back to % of sales');
ok(!R.heads.some(h=>h.id==='cons'),'«سایر اقلام مصرفی» hidden when empty');
console.log(`qa_template_consumables (BL-134): ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
