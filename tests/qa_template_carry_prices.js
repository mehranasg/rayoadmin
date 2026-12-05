// QA: last purchase price carried from the old data to items without one — MenuWrite.carryPricePlan / carryPrices (match by id
// then code, old price or its latest history row, moved to the current purchase unit, base unit must match, audit).
// Synthetic data only. Run: node qa_template_carry_prices.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js','menu-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const MW=window.MenuWrite;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const ctx=()=>({actor:'owner',at:'2026-12-05T10:00:00Z',reqId:'R1'});
const old={ingredients:[
 {id:'A',code:'1',recipeUnit:'عدد',purchaseUnit:'عدد',packageQuantity:1,lastPurchasePriceToman:30000,lastPurchaseDate:'1405/07/01',lastPurchaseSource:'supplierInvoice'},
 {id:'B-OLD',code:'2',recipeUnit:'گرم',purchaseUnit:'کیلوگرم',packageQuantity:1000,lastPurchasePriceToman:400000,lastPurchaseDate:'1405/07/02'},
 {id:'C',code:'3',recipeUnit:'گرم',purchaseUnit:'کیلوگرم',packageQuantity:1000,lastPurchasePriceToman:0},
 {id:'D',code:'4',recipeUnit:'کیلوگرم',purchaseUnit:'کیلوگرم',packageQuantity:1,lastPurchasePriceToman:90000},
 {id:'F',code:'6',recipeUnit:'لیتر',purchaseUnit:'لیتر',packageQuantity:1,lastPurchasePriceToman:0}],
 ingredientPriceHistory:[{ingredientId:'F',date:'1405/06/01',priceToman:70000,packageQuantity:1,purchaseUnit:'لیتر',recipeUnit:'لیتر'},{ingredientId:'F',date:'1405/06/20',priceToman:80000,packageQuantity:1,purchaseUnit:'لیتر',recipeUnit:'لیتر'},{ingredientId:'F',date:'1405/07/01',priceToman:99999,isVoided:true}]};
const doc=()=>({ingredients:[
 {id:'A',code:'1',name:'نوشابه',status:'فعال',recipeUnit:'عدد',purchaseUnit:'کارتن',packageQuantity:24,lastPurchasePriceToman:0},
 {id:'B',code:'2',name:'پنیر',status:'فعال',recipeUnit:'گرم',purchaseUnit:'کیلوگرم',packageQuantity:1000},
 {id:'C',code:'3',name:'نمک',status:'فعال',recipeUnit:'گرم',purchaseUnit:'کیلوگرم',packageQuantity:1000},
 {id:'D',code:'4',name:'گوشت',status:'فعال',recipeUnit:'گرم',purchaseUnit:'کیلوگرم',packageQuantity:1000},
 {id:'E',code:'5',name:'تازه',status:'فعال',recipeUnit:'عدد',purchaseUnit:'عدد',packageQuantity:1},
 {id:'F',code:'6',name:'شیر',status:'غیرفعال',recipeUnit:'لیتر',purchaseUnit:'لیتر',packageQuantity:1},
 {id:'G',code:'7',name:'قیمت‌دار',status:'فعال',recipeUnit:'عدد',purchaseUnit:'عدد',packageQuantity:1,lastPurchasePriceToman:5},
 {id:'H',code:'8',name:'آرشیو',status:'فعال',isArchived:true,recipeUnit:'عدد',purchaseUnit:'عدد',packageQuantity:1}]});
let d=doc();const p=MW.carryPricePlan(d,old),by=id=>p.find(r=>r.id===id);
ok(p.length===6&&!by('G')&&!by('H'),'only items without a price, archived skipped');
ok(by('A').status==='ok'&&by('A').price===720000&&by('A').converted,'per can 30000 → carton of 24 = 720000');
ok(by('B').status==='ok'&&by('B').byCode&&by('B').price===400000&&!by('B').converted,'matched by code, same unit');
ok(by('C').status==='noPrice'&&by('D').status==='unit'&&by('E').status==='noOld','no old price / different base unit / not in the old data');
ok(by('F').status==='ok'&&by('F').price===80000&&/history/.test(by('F').old.source)&&!by('F').active,'latest non-void history row; inactive item listed');
let c=ctx(),o=MW.carryPrices(d,c,{ids:['A','B','C','E'],old});const A=d.ingredients[0];
ok(o.changed===2&&o.skipped===2&&A.lastPurchasePriceToman===720000&&A.lastPurchaseSource==='carry'&&A.lastPurchaseDate==='1405/07/01'&&A.carriedFrom.price===30000,'saved two; source carry, old date and values kept');
ok(c.auditExtra.before.length===2&&c.auditExtra.before[0].lastPurchasePriceToman===0,'audit before');
const cost=MW.unitCost(A,{ingredientPriceHistory:[]});ok(Math.abs(cost.v-30000)<1e-6,'unit cost from the carried price = 30000 per can: '+cost.v);
throws(()=>MW.carryPrices(d,ctx(),{ids:['A'],old}),/دیگر بی‌قیمت نیست/,'second time: already priced');
throws(()=>MW.carryPrices(d,ctx(),{ids:[],old}),/انتخاب نشده/,'nothing picked');
console.log(`qa_template_carry_prices: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
