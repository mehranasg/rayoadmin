// QA: one-off period reconciliation (BL-136) — app/core/js/period-recon.js
//  range of the period from the two counts (morning / night), Excel count and purchase tables (header aliases, code /
//  name matching, unit conversion, errors), and the variance with counts, sales and purchases from files or from the app.
// Run: node qa_template_period_recon.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','period-recon.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const E=window.InvEngine,R=window.PeriodRecon;
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};const near=(a,b)=>a!==null&&b!==null&&Math.abs(a-b)<1e-6;

// 1. range
{let r=R.range({openDate:'1405/04/10',openAt:'START',closeDate:'1405/08/01',closeAt:'START'});ok(r.from==='1405/04/10'&&r.to==='1405/07/30','morning → morning: sales up to the day before the closing count');
 r=R.range({openDate:'1405/04/10',openAt:'END',closeDate:'1405/08/01',closeAt:'END'});ok(r.from==='1405/04/11'&&r.to==='1405/08/01','night → night');
 ok(!!R.range({openDate:'1405/08/01',closeDate:'1405/04/10'}).err&&!!R.range({openDate:'',closeDate:'1405/04/10'}).err,'bad ranges refused')}

const pricing={ingredients:[{id:'i1',code:'101',name:'شکر',status:'فعال',recipeUnit:'کیلوگرم',lastPurchasePriceToman:100},{id:'i2',code:'102',name:'شیر',status:'فعال',recipeUnit:'لیتر',purchaseUnit:'پاکت',packageQuantity:1,lastPurchasePriceToman:50},
 {id:'i3',code:'103',name:'قهوه',status:'فعال',recipeUnit:'کیلوگرم',lastPurchasePriceToman:1000}],
 menuItems:[{id:'m1',code:'9001',name:'لاته',currentPriceToman:110}],recipes:[{menuItemId:'m1',ingredientId:'i2',quantity:0.2,recipeUnit:'لیتر',wastePercent:0},{menuItemId:'m1',ingredientId:'i3',quantity:0.02,recipeUnit:'کیلوگرم',wastePercent:0}],recipeVersions:[],ingredientPriceHistory:[],preparedItems:[]};

// 2. Excel tables
{const sheets=[['Sheet1',[['شمارش انبار ۱۰ تیر'],['ردیف','کد کالا','نام کالا','واحد','مقدار شمارش'],['1','101','شکر','کیلوگرم','۱۲٫۵'],['2','','شیر','','20'],['3','102','','پاکت','4'],['4','999','ناشناس','','1'],['5','103','قهوه','گرم','500'],['6','101','','عدد','3'],['7','','نامعلوم','','x']]]];
 const t=R.readTable(sheets,'count');ok(!t.missing.length&&t.rows.length===7,'header found under a title row');
 const m=R.matchItems(t.rows,pricing.ingredients);ok(m.lines.length===4,'four rows matched: '+m.lines.length);
 ok(near(m.lines[0].qty,12.5)&&m.lines[1].id==='i2'&&near(m.lines[2].qty,4)&&near(m.lines[3].qty,0.5),'Persian digits, name match, pack → litre, grams → kg');
 ok(m.bad.length===3&&/پیدا نشد/.test(m.bad[0].reason)&&/تبدیل نمی‌شود/.test(m.bad[1].reason)&&/عدد نیست/.test(m.bad[2].reason),'unknown code, unknown unit and text quantity refused');
 ok(R.readTable([['x',[['a','b'],['1','2']]]],'count').missing.length>0,'a sheet without the columns is refused');
 const p=R.readTable([['x',[['تاریخ','کد کالا','مقدار'],['1405/05/01','103','2']]]],'purchase');ok(p.rows[0].date==='1405/05/01'&&p.rows[0].qty===2,'purchase file with a date')}

// 3. the variance: counts, sales and purchases from files (nothing of it in the app)
{const inv={meta:{initialized:true},settings:{},locations:[],stocktakes:[],stockReceipts:[{id:'R0',date:'1405/05/05',ingredientId:'i3',quantity:9,status:'active'}],wasteRecords:[{id:'W1',date:'1405/05/10',itemId:'i2',quantity:1,reason:'ریخت',status:'active'}],consumptionRecords:[],salesPeriods:[],inventoryMovements:[],periodClosures:[],changeLog:[]};
 const M=E.build({inventory:inv,pricing}),rg=R.range({openDate:'1405/04/10',openAt:'START',closeDate:'1405/08/01',closeAt:'START'});
 const o={...rg,open:{mode:'file',lines:[{id:'i2',qty:10},{id:'i3',qty:1},{id:'i1',qty:5}]},close:{mode:'file',lines:[{id:'i2',qty:5},{id:'i3',qty:0.5}]},
  sales:{mode:'file',periods:[{from:rg.from,to:rg.to,lines:[{menuItemId:'m1',quantity:20,saleAmountToman:2200}]}]},purchases:{mode:'file',lines:[{id:'i2',qty:4,date:'1405/06/01'},{id:'i3',qty:1}]},waste:true};
 let x=R.run(M,o),r=id=>x.P.items.find(i=>i.id===id);
 // milk: 10 + 4 − 20×0.2 − 1 waste − 5 = −4 → shortage of 4 L = −200; coffee: 1 + 1 − 0.4 − 0.5 = 1.1 short → −1100
 ok(near(r('i2').variance,-4)&&near(r('i3').variance,-1.1),'variance per item from the files');
 ok(r('i3').receipt===1,'app receipts not used in «file» mode');ok(near(x.summary.variance,-1300)&&near(x.summary.short,-1300),'variance value');
 ok(r('i1').close===null&&x.notCounted.some(i=>i.id==='i1'),'item missing from the closing file: not counted, listed');
 ok(near(x.summary.salesExVat,2000)&&near(x.summary.vatAmount,200),'sales without VAT');
 // standard use: milk 4 L × 50 + coffee 0.4 × 1000 = 600; waste 50; material cost = 600 + 50 + 1300 = 1950; gross = 2000 − 1950
 ok(near(x.summary.std,600)&&near(x.summary.waste,50)&&near(x.summary.actual,1950)&&near(x.summary.gross,50)&&near(x.pct(x.summary.variance),-65),'material cost, gross profit and % of sales');
 x=R.run(M,{...o,close:{...o.close,zeroMissing:true}});ok(x.zeroIds.join()==='i1'&&near(x.P.items.find(i=>i.id==='i1').variance,-5),'«missing = 0» counts the sugar as gone');
 x=R.run(M,{...o,purchases:{mode:'both',lines:o.purchases.lines}});ok(x.P.items.find(i=>i.id==='i3').receipt===10,'«both» adds the app receipts');
 x=R.run(M,{...o,waste:false});ok(near(x.P.items.find(i=>i.id==='i2').variance,-5),'waste left out')}

// 4. counts from the app; a count in the app outside the file side is not mixed in
{const inv={meta:{initialized:true},settings:{},locations:[],stockReceipts:[],wasteRecords:[],consumptionRecords:[],salesPeriods:[{id:'S1',from:'1405/06/01',to:'1405/06/30',status:'approved',lines:[{menuItemId:'m1',quantity:10}]}],inventoryMovements:[],periodClosures:[],changeLog:[],
  stocktakes:[{id:'A',date:'1405/06/01',baselineBoundary:'START',status:'approved',lines:[{ingredientId:'i2',actual:8}]},{id:'B',date:'1405/06/30',status:'approved',lines:[{ingredientId:'i2',actual:5}]}]};
 const M=E.build({inventory:inv,pricing}),rg=R.range({openDate:'1405/06/01',openAt:'START',closeDate:'1405/06/30',closeAt:'END'});
 let x=R.run(M,{...rg,open:{mode:'system'},close:{mode:'system'},sales:{mode:'system'},purchases:{mode:'system'},waste:true});ok(near(x.P.items.find(i=>i.id==='i2').variance,-1),'all from the app: 8 − 2 − 5 = −1');
 x=R.run(M,{...rg,open:{mode:'file',lines:[{id:'i2',qty:9}]},close:{mode:'system'},sales:{mode:'system'},purchases:{mode:'system'}});ok(near(x.P.items.find(i=>i.id==='i2').variance,-2),'opening from the file replaces the app count');
 ok(inv.stocktakes.length===2&&M.points.get('i2').length===2,'the data model is not changed')}

console.log(`period reconciliation (BL-136): ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
