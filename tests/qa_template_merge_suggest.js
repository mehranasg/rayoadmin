// QA: merge suggestions in the catalog clean-up (MenuWrite.mergeScore / mergeSuggestions). Synthetic data only.
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js','menu-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const MW=window.MenuWrite;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const S=MW.mergeScore;
// the same material
ok(S('موزارلا توپی','پنیر موزارلا توپی')>0,'«موزارلا توپی» in «پنیر موزارلا توپی»');
ok(S('کره تکنفره','کره یکنفره صبحانه پرسنل')>0,'one-letter slip and two more words');
ok(S('خیار شورر','خیار شور')>0&&S('توئیست دارچین','توییست دارچین')>0,'typos');
ok(S('کره‌حیوانی','کره حیوانی')===3,'same name without spaces / ZWNJ');
// different things
ok(S('ظرف ماکروویوی 1200','ظرف ماکروویوی 160')===0,'different sizes');
ok(S('کیسه زباله 70*90','کیسه زباله 120*140')===0,'different dimensions');
ok(S('ادویه مرغ','ادویه استیک مرغ')===0,'words not next to each other');
ok(S('تنباکو آدامس محمود','تنباکو آدامس دارچین محمود')===0,'another flavour in the middle');
ok(S('آرد','آرد سوخاری')===0,'a one-word name is not suggested');
ok(S('کره حیوانی','کره گیاهی')===0,'different second word');
ok(S('قاشق سوپ خوری فلورانس','قاشق غذاخوری فلورانس')===0,'different item of a set');
// suggestions: candidates only (no active recipe), same group and unit family, one row per pair
const pricing={ingredients:[
 {id:'A',code:'1',name:'موزارلا توپی',category:'لبنیات',recipeUnit:'کیلوگرم',status:'فعال'},
 {id:'B',code:'2',name:'پنیر موزارلا توپی',category:'لبنیات',recipeUnit:'گرم',status:'فعال'},
 {id:'C',code:'3',name:'کره حیوانی',category:'لبنیات',recipeUnit:'کیلوگرم',status:'فعال'},
 {id:'D',code:'4',name:'کره حیوانی',category:'لبنیات',recipeUnit:'عدد',status:'فعال'},
 {id:'F',code:'5',name:'فیله گوساله',category:'گوشت',recipeUnit:'کیلوگرم',status:'فعال'},
 {id:'G',code:'6',name:'فیله گوساله برزیلی',category:'گوشت',recipeUnit:'کیلوگرم',status:'فعال'},
 {id:'H',code:'7',name:'موزارلا توپی',category:'لبنیات',recipeUnit:'کیلوگرم',status:'غیرفعال',isArchived:true}],
 menuItems:[{id:'M1',name:'پیتزا',status:'فعال'},{id:'M2',name:'استیک',status:'فعال'}],recipes:[{menuItemId:'M1',ingredientId:'B',quantity:100},{menuItemId:'M2',ingredientId:'F',quantity:0.2}],recipeVersions:[],preparedItems:[]};
const inv={stocktakes:[],stockReceipts:[],inventoryMovements:[],wasteRecords:[],consumptionRecords:[],salesPeriods:[],purchaseInvoices:[],beverageDailyControls:[]};
const sug=MW.mergeSuggestions(pricing,inv,{onHand:new Map([['A',2],['G',9]])}),ids=sug.map(x=>x.id).sort();
ok(JSON.stringify(ids)===JSON.stringify(['A','G']),'rows: A (no recipe, stock) and G; B and F are in active recipes; archived H left out → '+ids);
const a=sug.find(x=>x.id==='A');ok(a.matches[0].id==='B'&&a.onHand===2&&a.action==='keep','A → B (kg ↔ g same family); stock blocks the clean-up');
ok(!sug.some(x=>x.matches.some(m=>m.id==='D'||m.id==='C')),'kg and «عدد» are not the same family');
// a pair where both are candidates shows once, on the item with less use
const p2=JSON.parse(JSON.stringify(pricing));p2.recipes=[];const s2=MW.mergeSuggestions(p2,inv,{onHand:new Map([['A',2]])}),pair=s2.filter(x=>x.id==='A'||x.id==='B');
ok(pair.length===1,'A ↔ B listed once');
console.log(`qa_template_merge_suggest: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
