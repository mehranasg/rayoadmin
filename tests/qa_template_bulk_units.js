// QA (BL-128): units of many items in one form — MenuWrite.unitsPlan (preview, errors) and bulkUnits (save): purchase unit,
// pack size, a big unit (کارتن) as a counting unit, use and count unit, the last price kept per base unit or per purchase
// unit, the audit snapshot. Synthetic data only. Run: node qa_template_bulk_units.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js','menu-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const MW=window.MenuWrite;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const ctx=()=>({actor:'qa',at:'2026-12-05T10:00:00Z',reqId:'R1'});
const doc=()=>({lists:{},ingredientPriceHistory:[],ingredients:[
 {id:'COLA',code:'1',name:'نوشابه',recipeUnit:'عدد',purchaseUnit:'عدد',packageQuantity:1,lastPurchasePriceToman:30000,lastPurchaseSource:'manual',countingUnits:[]},
 {id:'OIL',code:'2',name:'روغن',recipeUnit:'گرم',purchaseUnit:'کیلوگرم',packageQuantity:1000,lastPurchasePriceToman:200000,lastPurchaseSource:'supplierInvoice',lastPurchaseInvoiceId:'INV1',countingUnits:[{id:'CU-0003',name:'حلب',factor:16000,active:true}]},
 {id:'SALT',code:'3',name:'نمک',recipeUnit:'گرم',purchaseUnit:'گرم',packageQuantity:1000,lastPurchasePriceToman:5000,countingUnits:[],useUnit:'',countUnit:''},
 {id:'MILK',code:'4',name:'شیر',recipeUnit:'میلی‌لیتر',purchaseUnit:'لیتر',packageQuantity:1000,lastPurchasePriceToman:50000,countingUnits:[]}]});

// purchase unit → کارتن of 24 cans, price per can kept (base mode)
let d=doc(),p=MW.unitsPlan(d,{rows:[{id:'COLA',purchaseUnit:'کارتن',packageQuantity:24,countUnit:'کارتن'}]})[0];
ok(!p.errors.length&&p.newPrice===720000&&Math.abs(p.perBefore-p.perAfter)<1e-9,'base mode: price rescaled to the carton (720000), cost per can the same');
ok(p.changes.some(c=>/واحد خرید/.test(c))&&p.changes.some(c=>/واحد شمارش/.test(c)),'preview lists the changes');
let o=MW.bulkUnits(d,ctx(),{rows:[{id:'COLA',purchaseUnit:'کارتن',packageQuantity:24,countUnit:'کارتن'}]});const c=d.ingredients[0];
ok(o.changed===1&&c.purchaseUnit==='کارتن'&&c.packageQuantity===24&&c.countUnit==='کارتن'&&c.lastPurchasePriceToman===720000&&c.lastPurchaseSource==='manual'&&!d.ingredientPriceHistory.length,'saved; no price-history row in base mode');
const ctx2=ctx();MW.bulkUnits(d,ctx2,{rows:[{id:'COLA'}]});ok(!ctx2.auditExtra.count,'nothing to change → nothing saved');

// unit mode: the price stays as the price of the new purchase unit
d=doc();MW.bulkUnits(d,ctx(),{rows:[{id:'COLA',purchaseUnit:'شل',packageQuantity:6}],priceMode:'unit'});
ok(d.ingredients[0].lastPurchasePriceToman===30000&&d.ingredientPriceHistory.length===1&&d.ingredientPriceHistory[0].packageQuantity===6,'unit mode: price kept, history row with the new pack');

// big unit: a counting unit (factor = per × pack), updates the one of the same name and keeps its id
d=doc();const cx=ctx();MW.bulkUnits(d,cx,{rows:[{id:'OIL',bigName:'حلب',bigPer:18},{id:'COLA',bigName:'کارتن',bigPer:24}]});
const oil=d.ingredients[1];ok(oil.countingUnits.length===1&&oil.countingUnits[0].id==='CU-0003'&&oil.countingUnits[0].factor===18000&&oil.lastPurchaseSource==='supplierInvoice','existing «حلب» updated to 18 kg, id and invoice price source kept');
ok(d.ingredients[0].countingUnits[0].name==='کارتن'&&d.ingredients[0].countingUnits[0].factor===24&&/^CU-/.test(d.ingredients[0].countingUnits[0].id),'new «کارتن» counting unit with an id');
ok(cx.auditExtra.before.length===2&&cx.auditExtra.before.find(b=>b.id==='OIL').countingUnits[0].factor===16000,'audit keeps the old values');

// purchase unit = base unit → 1 (fixes the 1000 default)
d=doc();p=MW.unitsPlan(d,{rows:[{id:'SALT',purchaseUnit:'گرم'}]})[0];ok(p.packageQuantity===1&&p.newPrice===5,'same as base unit → pack 1; base mode keeps the cost per gram (5000/1000 = 5)');
p=MW.unitsPlan(d,{rows:[{id:'SALT',purchaseUnit:'گرم'}],priceMode:'unit'})[0];ok(p.newPrice===5000,'unit mode: 5000 per gram (the «هر واحد خرید = ۱» fix)');

// errors
d=doc();ok(/کیلوگرم = 1000/.test(MW.unitsPlan(d,{rows:[{id:'OIL',packageQuantity:900}]})[0].errors[0]||''),'standard unit must agree (1 kg = 1000 g)');
ok(MW.unitsPlan(d,{rows:[{id:'OIL',purchaseUnit:'لیتر',packageQuantity:900}]})[0].errors.some(e=>/وزن هر لیتر/.test(e)),'weight ↔ volume needs the density');
ok(MW.unitsPlan(d,{rows:[{id:'COLA',countUnit:'جعبه'}]})[0].errors.some(e=>/از واحدهای این قلم نیست/.test(e)),'count unit must be a unit of the item');
ok(MW.unitsPlan(d,{rows:[{id:'COLA',bigName:'عدد',bigPer:2}]})[0].errors.length===1,'big unit cannot be the base unit');
ok(MW.unitsPlan(d,{rows:[{id:'COLA',bigName:'کارتن'}]})[0].errors.length===1,'big unit needs its size');
throws(()=>MW.bulkUnits(d,ctx(),{rows:[{id:'COLA',purchaseUnit:'کارتن',packageQuantity:24},{id:'OIL',packageQuantity:900}]}),/روغن/,'one bad row stops the whole save');
ok(d.ingredients[0].purchaseUnit==='عدد','nothing changed after the failed save');
// an old use/count unit that disappears goes back to the default
d=doc();d.ingredients[0].purchaseUnit='کارتن';d.ingredients[0].packageQuantity=24;d.ingredients[0].countUnit='کارتن';
p=MW.unitsPlan(d,{rows:[{id:'COLA',purchaseUnit:'عدد'}]})[0];ok(!p.errors.length&&p.countUnit===''&&p.changes.some(x=>/پیش‌فرض می‌شود/.test(x)),'old count unit no longer a unit → default');
ok(MW.unitsPlan(d,{rows:[{id:'NOPE'}]})[0].errors[0]==='قلم پیدا نشد','unknown item');
console.log(`qa_template_bulk_units (BL-128): ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
