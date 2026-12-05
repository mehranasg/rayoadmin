// QA (BL-138): taking one item out of the catalog — MenuWrite.retirePlan / removeFromRecipes / retireIngredient (destinations
// none / petty / asset, blockers: active recipe, recipe of the item alone, active prepared item, stock, negative stock).
// Synthetic data only. Run: node qa_template_retire_item.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js','menu-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const MW=window.MenuWrite;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const ctx=()=>({actor:'owner',at:'2026-12-05T10:00:00Z',reqId:'R1'});
const ing=(id,code,name,x={})=>({id,code,name,status:'فعال',itemType:'MENU_INGREDIENT',recipeCapable:true,recipeUnit:'عدد',purchaseUnit:'عدد',packageQuantity:1,wastePercent:0,...x});
const doc=()=>({ingredients:[ing('A','1','دستمال'),ing('B','2','قهوه'),ing('C','3','نمک'),ing('D','4','لیوان'),ing('E','5','سس'),ing('F','6','تکی')],
 menuItems:[{id:'M1',name:'اسپرسو',status:'فعال'},{id:'M2',name:'لاته',status:'فعال'},{id:'M3',name:'تک',status:'فعال'}],
 recipes:[{id:'R1',menuItemId:'M1',ingredientId:'A',quantity:1},{id:'R2',menuItemId:'M1',ingredientId:'B',quantity:18},{id:'R3',menuItemId:'M2',ingredientId:'A',quantity:2},{id:'R4',menuItemId:'M2',ingredientId:'B',quantity:18},{id:'R5',menuItemId:'M3',ingredientId:'F',quantity:1}],
 preparedItems:[{id:'P1',name:'سس آماده',status:'فعال',components:[{ingredientId:'E',quantity:1}]}],recipeVersions:[],ingredientPriceHistory:[],settings:{}});
const inv={stocktakes:[{id:'S1',date:'1405/09/01',type:'END',lines:[{ingredientId:'D',actual:5}]}],stockReceipts:[],inventoryMovements:[]};
const on=o=>new Map(Object.entries(o));
let d=doc(),p=MW.retirePlan(d,inv,'A',{onHand:on({})});
ok(p.direct.length===2&&p.block.length===1&&/رسپی ۲|رسپی 2/.test(p.block[0]),'in two active recipes → blocked until removeRecipes: '+p.block);
p=MW.retirePlan(d,inv,'A',{onHand:on({}),removeRecipes:true});ok(!p.block.length&&p.action==='archive','with removeRecipes: no blocker; archived (recipe versions keep its history)');
ok(/آماده‌سازی/.test(MW.retirePlan(d,inv,'E',{onHand:on({})}).block[0]||''),'active prepared item blocks');
ok(/فقط همین قلم/.test(MW.retirePlan(d,inv,'F',{onHand:on({}),removeRecipes:true}).block[0]||''),'recipe of the item alone blocks');
ok(/موجودی 5/.test(MW.retirePlan(d,inv,'D',{onHand:on({D:5})}).block[0]||''),'stock blocks');
ok(/منفی/.test(MW.retirePlan(d,inv,'D',{onHand:on({D:-2})}).block[0]||''),'negative stock: fix the counts');
// none + recipes removed
let c=ctx(),o=MW.retireIngredient(d,c,{id:'A',inv,onHand:on({}),dest:'none',removeRecipes:true,reason:'خرید تنخواه'});const A1=d.ingredients.find(i=>i.id==='A');
ok(o.action==='archive'&&A1.isArchived&&A1.status==='غیرفعال'&&A1.retiredTo==='none'&&A1.retireReason==='خرید تنخواه','archived with reason');
ok(!d.recipes.some(r=>r.ingredientId==='A')&&d.recipes.filter(r=>r.menuItemId==='M1').length===1&&o.menus.length===2,'removed from both recipes, other lines kept');
ok(d.recipeVersions.filter(v=>v.menuItemId==='M1').length>=1&&c.auditExtra.before.id==='A'&&c.auditExtra.menus.length===2,'recipe versions written; audit before + menus');
// petty: stays active as NON_STOCK
d=doc();o=MW.retireIngredient(d,ctx(),{id:'C',inv,onHand:on({}),dest:'petty',reason:'خرید تنخواه'});const C1=d.ingredients.find(i=>i.id==='C');
ok(o.action==='petty'&&C1.itemType==='NON_STOCK'&&C1.inventoryTracked===false&&C1.recipeCapable===false&&C1.status==='فعال'&&!C1.isArchived&&C1.typeBefore==='MENU_INGREDIENT','petty: active, NON_STOCK, type before kept');
// asset: archived with the asset id
d=doc();throws(()=>MW.retireIngredient(d,ctx(),{id:'C',inv,onHand:on({}),dest:'asset',reason:'دارایی'}),/دارایی ساخته نشده/,'asset needs the asset id');
o=MW.retireIngredient(d,ctx(),{id:'C',inv,onHand:on({}),dest:'asset',assetId:'AST-0009',reason:'لیوان شیشه‌ای'});const C2=d.ingredients.find(i=>i.id==='C');
ok(o.action==='archive'&&C2.isArchived&&C2.assetId==='AST-0009'&&/دارایی/.test(C2.archiveReason),'asset: archived, asset id kept');
ok(MW.restoreIngredient(d,ctx(),{id:'C'})&&!d.ingredients.find(i=>i.id==='C').isArchived,'can be restored from the archive');
// none without history → physically deleted, code retired
d=doc();o=MW.retireIngredient(d,ctx(),{id:'C',inv,onHand:on({}),dest:'none',reason:'اشتباه'});ok(o.action==='delete'&&!d.ingredients.some(i=>i.id==='C')&&d.settings.retiredIngredientCodes.includes('3'),'no history → deleted, code not reused');
throws(()=>MW.retireIngredient(doc(),ctx(),{id:'D',inv,onHand:on({D:5}),dest:'petty',reason:'x'}),/موجودی/,'stock refused in the writer too');
throws(()=>MW.retireIngredient(doc(),ctx(),{id:'C',inv,onHand:on({}),dest:'petty',reason:''}),/علت/,'reason required');
console.log(`qa_template_retire_item (BL-138): ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
