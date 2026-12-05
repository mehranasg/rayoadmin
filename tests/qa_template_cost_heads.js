// QA: BL-108 — cost heads with target bands (ReportCore.costHeads / headOf / headValues / bandLevel), saving them
// (FinanceWrite.saveCostHeads), the trust check of the material cost (ReportCore.materialCheck) and counts probably typed
// in grams for a kg item (InvEngine.analyze issue «suspectCount»). Synthetic data only. Run: node qa_template_cost_heads.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','finance-write.js','report-core.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const E=window.InvEngine,RC=window.ReportCore,FW=window.FinanceWrite;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};const near=(a,b)=>Math.abs(a-b)<1e-6;
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};

// 1. defaults and the old single targets
{const c=RC.costHeads({settings:{}}),m=c.heads.find(h=>h.id==='materials');ok(m.min===28&&m.max===35&&!c.saved&&c.sums.profit.up&&c.sums.prime.max===65,'defaults');
 const o=RC.costHeads({settings:{costTargets:{materials:30,payroll:27,total:88}}});ok(o.heads.find(h=>h.id==='materials').max===30&&o.heads.find(h=>h.id==='payroll').max===27&&o.sums.total.max===88,'old targets give the upper bounds until heads are saved');
 ok(c.heads.at(-1).id==='reserve'&&c.heads.at(-1).noTarget,'reserve last, without a band')}
// 2. head of a category: by name, the owner's map wins, unknown → other
{const c=RC.costHeads({settings:{}});const h=x=>RC.headOf(c,x);
 ok(h('اجاره')==='rent'&&h('اجاره تابلو')==='rent'&&h('آب')==='energy'&&h('برق')==='energy'&&h('قبض گاز')==='energy','rent and energy');
 ok(h('چاپ و تبلیغات')==='marketing'&&h('بسته‌بندی و یک‌بارمصرف')==='packaging'&&h('شوینده و بهداشتی')==='cleaning'&&h('تنخواه: بهداشتی و شوینده')==='cleaning','marketing, packaging, cleaning (petty too)');
 ok(h('بیمه')==='payroll'&&h('غذای پرسنل')==='staffMeal'&&h('کارمزد بانکی')==='fees'&&h('تعمیر و نگهداری')==='repair','payroll, staff meal, fees, repair');
 ok(h('تنخواه: میوه و تره‌بار')==='materials'&&h('لبنیات و نان')==='materials','petty produce → materials');
 ok(h('شهرداری')==='other'&&h('آبمیوه‌گیری')==='other'&&h('پوشاک کارکنان')==='other','unknown → other (no partial-word match for آب and نان)');
 const m=RC.costHeads({settings:{costHeads:{heads:[],map:{'بیمه':'other','x':'nope'},prime:{min:50,max:60},total:{min:80,max:90},profit:{min:10,max:20}}}});
 ok(RC.headOf(m,'بیمه')==='other'&&!('x' in m.map),'owner map wins; unknown head ignored')}
// 3b. BL-131: waste is its own head (materials without waste); the % base is the sales without VAT
{const c=RC.costHeads({settings:{}}),FWp=global.window&&window.FinanceWrite;
 ok(c.heads[1].id==='waste'&&c.heads[0].src==='materialsNet','waste head after materials');
 const v=RC.headValues({sales:1100,salesExVat:1000,materials:330,materialsNet:300,waste:30,payroll:250,expenses:[]},c);ok(v.sales===1000&&v.v.materials===300&&v.v.waste===30&&v.prime===580,'waste apart; prime keeps it; base = sales without VAT');
 const t=RC.sumPnl([{k:'a',r:{grossSales:1100,sales:1100,vat:0,vatShare:100,salesExVat:1000,vatPercent:10,profit:100}},{k:'b',r:{grossSales:2200,sales:2200,vat:0,vatShare:200,salesExVat:2000,vatPercent:10,profit:300}}]);
 ok(t.salesExVat===3000&&t.vatShare===300&&Math.round(t.pct(t.profit))===13&&t.vatPercent===10&&t.months[1].margin===15,'period sum: base without VAT')}
// 3. values per head of a month
{const c=RC.costHeads({settings:{}}),r={sales:1000,materials:300,payroll:250,staffMeal:15,reserve:25,profit:200,expenses:[{category:'اجاره',amount:80},{category:'برق',amount:20},{category:'آب',amount:10},{category:'بیمه',amount:50},{category:'شهرداری',amount:50}]};
 const v=RC.headValues(r,c);ok(v.v.rent===80&&v.v.energy===30&&v.v.payroll===300&&v.v.other===50&&v.v.reserve===25,'grouped');ok(v.prime===600&&v.total===800&&v.profit===200&&v.cats.energy.join()==='برق,آب','prime, total, profit, categories')}
// 4. levels
{const b={min:28,max:35};ok(RC.bandLevel(30,b)==='ok'&&RC.bandLevel(20,b)==='low'&&RC.bandLevel(37,b)==='warning'&&RC.bandLevel(40,b)==='over'&&RC.bandLevel(null,b)==='na','cost band');
 const p={min:10,max:15,up:true};ok(RC.bandLevel(12,p)==='ok'&&RC.bandLevel(9,p)==='warning'&&RC.bandLevel(3,p)==='over','profit band: below the minimum is bad');
 ok(RC.bandLevel(5,{min:null,max:null})==='na','no band')}
// 5. save
{const f={settings:{}},c={actor:'o',at:'x'};
 const o=FW.saveCostHeads(f,c,{heads:[{id:'materials',label:'بهای مواد',min:'۲۸',max:'۳۲٫۵'},{id:'',label:'موسیقی و عوارض',custom:true,min:0,max:1},{id:'',label:'',custom:true,min:1,max:2}],map:{'بیمه':'other','x':'nope'},prime:{min:55,max:65},total:{min:85,max:90},profit:{min:10,max:15}});
 ok(o.heads.length===2&&o.heads[0].max===32.5&&o.heads[1].custom&&/^h/.test(o.heads[1].id)&&o.map['بیمه']==='other'&&!('x' in o.map),'saved: Persian decimal, new custom head with id, empty custom dropped, unknown head ignored');
 ok(c.auditExtra.before===null&&c.auditExtra.after===o,'audit before/after');
 const cfg=RC.costHeads(f);ok(cfg.saved&&cfg.heads.find(h=>h.id===o.heads[1].id)?.label==='موسیقی و عوارض'&&cfg.heads.findIndex(h=>h.id===o.heads[1].id)===cfg.heads.findIndex(h=>h.id==='other')-1,'custom head read back, before «سایر»');
 throws(()=>FW.saveCostHeads(f,c,{heads:[{id:'rent',label:'اجاره',min:12,max:10}],prime:{min:55,max:65},total:{min:85,max:90},profit:{min:10,max:15}}),/حداقل/,'min above max refused');
 throws(()=>FW.saveCostHeads(f,c,{heads:[{id:'rent',label:'اجاره',min:'',max:10}],prime:{min:55,max:65},total:{min:85,max:90},profit:{min:10,max:15}}),/بین ۰ و ۱۰۰/,'empty bound refused');
 throws(()=>FW.saveCostHeads(f,c,{heads:[{id:'a',label:'الف',min:1,max:2},{id:'b',label:'الف',min:1,max:2,custom:true}],prime:{min:55,max:65},total:{min:85,max:90},profit:{min:10,max:15}}),/تکراری/,'duplicate label refused');
 const same=JSON.parse(JSON.stringify(f.settings.costHeads));throws(()=>FW.saveCostHeads(f,c,{...same}),/تغییری/,'no change refused')}
// 6. material check
{const q={days:30,salesDays:30,openOld:0,openOldV:0,suspect:0,suspectV:0,suspectNames:[]};
 ok(RC.materialCheck({sales:1000,materials:320,std:300,q}).level==='ok','clean month');
 const u=RC.materialCheck({sales:1000,materials:1750,std:30,q:{...q,suspect:4,suspectV:7000,suspectNames:['گل گاوزبان','به لیمو','گل پنیرک']}});ok(u.level==='bad'&&u.reasons.some(r=>r.code==='unit'&&/گاوزبان/.test(r.text)&&/، …/.test(r.text))&&u.reasons.some(r=>r.code==='high'),'counts in grams + 175% → bad');
 const o=RC.materialCheck({sales:1000,materials:400,std:300,q:{...q,openOld:12,openOldV:-150,openFrom:'1405/06/01'}});ok(o.level==='bad'&&o.reasons[0].code==='old'&&/1405\/06\/01/.test(o.reasons[0].text),'old opening counts carrying a large share → bad');
 ok(RC.materialCheck({sales:1000,materials:400,std:300,q:{...q,openOld:3,openOldV:-15}}).level==='warn','small share → warn');
 ok(RC.materialCheck({sales:1000,materials:400,std:300,q:{...q,openOld:3,openOldV:-5}}).level==='ok','below 1% of sales → ignored');
 ok(RC.materialCheck({sales:1000,materials:320,std:10,q:{...q,salesDays:1}}).reasons.some(r=>r.code==='sales'&&/1 از 30/.test(r.text)),'partial sales files');
 const n=RC.materialCheck({sales:1000,materials:3,std:null,q:{...q,salesDays:0}});ok(n.level==='bad'&&n.reasons.find(r=>r.code==='noStd').flag===0&&!n.reasons.some(r=>r.code==='low'),'no recipe cost: bad, not repeated in the flags, no «low»');
 ok(RC.materialCheck({sales:0,materials:5}).level==='na','no sales')}
// 7. engine: a count typed in grams for a kg item
{const T=E.CAL.today,day=k=>E.CAL.k(E.CAL.i(T)-k);
 const pricing={ingredients:[{id:'B',name:'گل گاوزبان',category:'دمنوش',recipeUnit:'کیلوگرم',status:'فعال',itemType:'MENU_INGREDIENT',lastPurchasePriceToman:9000,packageQuantity:1},{id:'S',name:'شکر',category:'خشکبار',recipeUnit:'کیلوگرم',status:'فعال',itemType:'MENU_INGREDIENT',lastPurchasePriceToman:100,packageQuantity:1},{id:'R',name:'ران',category:'گوشت',recipeUnit:'کیلوگرم',status:'فعال',itemType:'MENU_INGREDIENT',lastPurchasePriceToman:1000,packageQuantity:1}]};
 const inv={stocktakes:[{id:'A',date:day(20),status:'approved',inventoryScope:'RAYO',baselineBoundary:'END',lines:[{ingredientId:'B',actual:600},{ingredientId:'S',actual:25},{ingredientId:'R',actual:0}]},{id:'C',date:day(2),status:'approved',inventoryScope:'RAYO',baselineBoundary:'END',lines:[{ingredientId:'B',actual:0.07},{ingredientId:'S',actual:0.2},{ingredientId:'R',actual:500.5}]}],
  stockReceipts:[{id:'r1',date:day(10),ingredientId:'S',quantity:0.5,status:'active'}],wasteRecords:[{id:'w1',date:day(9),itemId:'S',quantity:10,reason:'مصرف',status:'active'}]};
 const M=E.build({inventory:inv,pricing,cashreport:{}}),a=E.analyze(M,E.CAL.k(E.CAL.i(day(20))+1),day(2)),sc=a.issues.filter(i=>i.type==='suspectCount');
 const b=sc.find(i=>i.item==='B'),r=sc.find(i=>i.item==='R');
 ok(b&&b.side==='open'&&near(b.fix,0.6)&&b.impact<0&&a.items.find(x=>x.id==='B').flags.has('suspectCount'),'600 kg → 0.07 kg: opening count suspect, fix 0.6, fake shortage');
 ok(r&&r.side==='close'&&r.impact>0,'0 → 500.5 kg without inflow: closing count suspect, fake surplus');
 ok(!sc.some(i=>i.item==='S'),'25 kg → 0.2 kg with 10 kg recorded use: not suspect');
 const B=a.items.find(x=>x.id==='B');ok(near(B.close,0.07)&&near(B.open,600),'counts are not changed')}
console.log(`cost heads (BL-108): ${pass} passed, ${fail} failed`);if(fail)process.exit(1);
