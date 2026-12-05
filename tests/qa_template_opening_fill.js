// QA (BL-140): completing the opening count from a sheet — InvWrite.addOpeningLines / openingInfo (many items in one save,
// parts in other units added up into the base unit, an item already there replaced with its old line in the history,
// empty entries skipped, no opening → error). Synthetic data only. Run: node qa_template_opening_fill.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const W=window.InvWrite;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const pricing={ingredients:[
 {id:'MILK',code:'1',name:'شیر',status:'فعال',itemType:'MENU_INGREDIENT',recipeUnit:'لیتر',purchaseUnit:'جعبه',packageQuantity:12,countingUnits:[{id:'CU-1',name:'جعبه',factor:12,active:true}],lastPurchasePriceToman:600000},
 {id:'EGG',code:'2',name:'تخم‌مرغ',status:'فعال',itemType:'MENU_INGREDIENT',recipeUnit:'عدد',purchaseUnit:'عدد',packageQuantity:1,lastPurchasePriceToman:5000},
 {id:'SUG',code:'3',name:'شکر',status:'فعال',itemType:'MENU_INGREDIENT',recipeUnit:'کیلوگرم',purchaseUnit:'کیلوگرم',packageQuantity:1,lastPurchasePriceToman:80000}],ingredientPriceHistory:[]};
const doc=()=>({locations:[{id:'L1',name:'انبار',isMain:true}],settings:{},stockReceipts:[],inventoryMovements:[],wasteRecords:[],consumptionRecords:[],salesPeriods:[],
 stocktakes:[{id:'ST-OPEN',date:'1405/08/01',status:'approved',inventoryScope:'RAYO',baselineBoundary:'START',isOpeningBaseline:true,lines:[{ingredientId:'EGG',actual:30,isOpeningBaseline:true}]},
  {id:'ST-0901',date:'1405/09/01',status:'approved',inventoryScope:'RAYO',baselineBoundary:'END',lines:[{ingredientId:'MILK',actual:20}]}]});
const ctx=()=>({actor:'owner',at:'2026-12-05T10:00:00Z',reqId:'R1',pricing});
let d=doc();const inf=W.openingInfo(d,'1405/08/01');ok(inf.counted.size===1&&inf.counted.has('EGG')&&!inf.later.length,'openingInfo: the lines already in the opening');
let c=ctx(),o=W.addOpeningLines(d,c,{date:'1405/08/01',entries:[{itemId:'MILK',parts:[{place:'انبار',quantity:'2',unit:'جعبه'},{place:'یخچال',quantity:'5',unit:'لیتر'}]},{itemId:'EGG',quantity:'24',unit:'عدد'},{itemId:'SUG',quantity:'',unit:'کیلوگرم'}]});
const op=d.stocktakes[0],milk=op.lines.find(l=>l.ingredientId==='MILK'),egg=op.lines.find(l=>l.ingredientId==='EGG');
ok(o.added===1&&o.replaced===1&&o.skipped===1,'one added, one replaced, empty skipped: '+JSON.stringify(o));
ok(milk&&milk.actual===29&&milk.isOpeningBaseline,'2 boxes × 12 + 5 L = 29 L in the base unit');
ok(egg.actual===24&&op.revisionHistory.some(r=>r.replaced&&r.replaced.some(l=>l.ingredientId==='EGG'&&l.actual===30)),'egg replaced; the old 30 kept in the revision history');
ok(c.auditExtra.added===1&&c.auditExtra.items.length===3,'audit');
const M=window.InvEngine.build({inventory:d,pricing}),pts=M.points.get('MILK');ok(pts&&pts.some(p=>p.boundary==='START'&&p.date==='1405/08/01'&&Math.abs(p.qty-29)<1e-9),'engine sees the opening point');
throws(()=>W.addOpeningLines(doc(),ctx(),{date:'1405/07/01',entries:[{itemId:'MILK',quantity:'1',unit:'لیتر'}]}),/افتتاحیه ثبت نشده/,'no opening on that date');
throws(()=>W.addOpeningLines(doc(),ctx(),{date:'1405/08/01',entries:[{itemId:'SUG',quantity:'',unit:'کیلوگرم'}]}),/حداقل یک مقدار/,'nothing filled');
throws(()=>W.addOpeningLines(doc(),ctx(),{date:'1405/08/01',entries:[{itemId:'MILK',quantity:'-1',unit:'لیتر'}]}),/نامنفی/,'negative refused');
console.log(`qa_template_opening_fill (BL-140): ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
