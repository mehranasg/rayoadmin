/* Rayo — management reports over a period of months (read only, pure; no DOM, nothing is saved).
   Used by js/pages/reports-real.js («گزارش‌ها»: خلاصهٔ مالک، سود و زیان دوره، آمار فروش، روند محصولات، حقوق و پرسنل).
   - span / prevKey / nextKey: month keys ('1405/08') of a period that ends in a month.
   - sumPnl: the profit and loss of several months added up (each month from FinanceWrite.pnl; rules in
     BUSINESS_RULES «سود و زیان»). Percentages are of the net sales of the whole period.
   - salesMonths: item sales of the imported sales files inside each calendar month. A file that covers several days
     is spread evenly over its days (same per-day rule as the inventory engine); the material cost of an item is its
     recipe of that day × the cost of that day.
   - groupOf: the report group of a menu category (آشپزخانه، بار، نوشیدنی سرد، کیک و دسر، قلیان، سایر) from its name.
   - payrollPeriod / payrollForecast: salary of the months of the period (PayrollCore rows) and the contract forecast
     of a month. Tips are outside the salary and reported next to it. */
(function(){
'use strict';
const A=x=>Array.isArray(x)?x:[],S=x=>String(x??'').trim(),N=v=>{const n=Number(v);return Number.isFinite(n)?n:0},pad=n=>String(n).padStart(2,'0');
const prevKey=k=>{let [y,m]=k.split('/').map(Number);m--;if(m<1){m=12;y--}return y+'/'+pad(m)};
const nextKey=k=>{let [y,m]=k.split('/').map(Number);m++;if(m>12){m=1;y++}return y+'/'+pad(m)};
const span=(end,n)=>{const out=[];let k=end;for(let i=0;i<n;i++){out.unshift(k);k=prevKey(k)}return out};
/* change of a value against its base, in percent; null when the base is zero */
const growth=(now,base)=>N(base)?(N(now)-N(base))/Math.abs(N(base))*100:null;

/* ---------- profit and loss of a period ----------
   rows: [{k, r}] — r is the month's FinanceWrite.pnl result. */
const PNL_SUMS=['grossSales','vat','vatShare','salesExVat','sales','waste','materialsNet','otherIncome','income','materials','staffMeal','payroll','expenseTotal','costs','beforeReserve','reserve','profit'];
function sumPnl(rows){const t={};for(const f of PNL_SUMS)t[f]=rows.reduce((s,o)=>s+N(o.r?.[f]),0);
 t.materialParts={std:0,waste:0,shortage:0};const by=new Map;
 for(const o of rows){for(const p of ['std','waste','shortage'])t.materialParts[p]+=N(o.r?.materialParts?.[p]);for(const e of A(o.r?.expenses))by.set(e.category,(by.get(e.category)||0)+N(e.amount))}
 t.expenses=[...by].map(([category,amount])=>({category,amount})).sort((a,b)=>b.amount-a.amount);
 t.gross=t.sales-t.materials;t.totalCost=t.costs+t.reserve;t.pct=a=>t.salesExVat?a/t.salesExVat*100:null;t.vatPercent=N(rows.find(o=>o.r?.vatPercent)?.r?.vatPercent);
 t.months=rows.map(o=>{const r=o.r||{},cost=N(r.costs)+N(r.reserve);return{k:o.k,sales:N(r.sales),salesExVat:N(r.salesExVat),materials:N(r.materials),payroll:N(r.payroll),staffMeal:N(r.staffMeal),other:N(r.expenseTotal),reserve:N(r.reserve),cost,profit:N(r.profit),margin:N(r.salesExVat)?N(r.profit)/N(r.salesExVat)*100:null,flags:A(r.flags),noSales:!(N(r.grossSales)>0)}});
 t.withSales=t.months.filter(m=>!m.noSales).length;t.flagged=t.months.filter(m=>m.noSales||m.flags.length).length;t.complete=t.flagged===0;
 return t}

/* ---------- item sales of each month ----------
   M: InvEngine.build model; E: InvEngine; keys: month keys.
   → {items: Map(menuItemId → {name, qty:{k}, amt:{k}, cost:{k}, noCost}), days:{k: days covered by a sales file}} */
function salesMonths(M,E,keys){const CAL=E.CAL,rng=keys.map(k=>{const r=E.monthRange(k);return{k,a:CAL.i(r.from),b:CAL.i(r.to)}}).filter(g=>g.a!==null&&g.b!==null),items=new Map,cover=new Map(rng.map(g=>[g.k,new Set])),cc=new Map;
 // material cost of one unit of a menu item on a day (null = no recipe or no cost)
 const unit=(id,d)=>{const ck=id+'|'+d;if(cc.has(ck))return cc.get(ck);const day=CAL.k(d);let sum=0,any=false;for(const rl of M.recipeAt(id,day)){if(M.recipeDeducts&&!M.recipeDeducts(rl.ingredientId,day))continue;const g=M.gross(M.ing.get(rl.ingredientId),rl,1),c=M.costAt(rl.ingredientId,day);if(Number.isFinite(g)&&c!==null&&c!==undefined){sum+=g*c;any=true}}const v=any?sum:null;cc.set(ck,v);return v};
 for(const s of A(M.sales))for(const l of A(s.lines)){const ld=l.date?CAL.i(l.date):null,a=ld??s.a,b=ld??s.b,n=b-a+1,q=N(l.quantity),amt=N(l.saleAmountToman);if(!(n>0))continue;
  for(const g of rng){const lo=Math.max(a,g.a),hi=Math.min(b,g.b);if(hi<lo)continue;const part=(hi-lo+1)/n;let o=items.get(l.menuItemId);if(!o)items.set(l.menuItemId,o={name:S(l.sourceName),qty:{},amt:{},cost:{},noCost:false});
   o.qty[g.k]=(o.qty[g.k]||0)+q*part;o.amt[g.k]=(o.amt[g.k]||0)+amt*part;const set=cover.get(g.k);
   for(let d=lo;d<=hi;d++){set.add(d);const u=unit(l.menuItemId,d);if(u===null)o.noCost=true;else o.cost[g.k]=(o.cost[g.k]||0)+u*q/n}}}
 const days={};for(const [k,set] of cover)days[k]=set.size;return{items,days}}

/* ---------- report groups of the menu ---------- */
const GROUPS=[{id:'kitchen',label:'آشپزخانه',icon:'chef-hat'},{id:'bar',label:'بار و نوشیدنی‌ها',icon:'coffee'},{id:'cold',label:'نوشیدنی‌های سرد',icon:'cup-soda'},{id:'dessert',label:'کیک و دسر',icon:'cake-slice'},{id:'hookah',label:'قلیان',icon:'wind'},{id:'other',label:'سایر',icon:'package'}];
const norm=s=>S(s).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[‌‏]/g,' ').replace(/\s+/g,' ');
function groupOf(category){const c=norm(category);if(/قلیان/.test(c))return'hookah';if(/کیک|دسر|شیرینی/.test(c))return'dessert';if(/نوشیدنی.{0,6}سرد|نوشابه/.test(c))return'cold';
 if(/اسپرسو|قهوه|دمنوش|چای|نوشیدنی|سردنوش|ماکت|موکت|اسموتی|شیک|میوه|(^| )بار( |$)/.test(c))return'bar';if(/غذا|سالاد|پیتزا|پاستا|ساندویچ|صبحانه|برگر|پیشنهاد|جونیور|سوپ|استیک|خوراک/.test(c))return'kitchen';return'other'}
/* totals of the period by group, category and item. menu: Map(id → menu item) */
function salesSummary(sm,menu,keys){const groups=new Map(GROUPS.map(g=>[g.id,{...g,qty:0,amt:0,cost:0,byMonth:{},cats:new Map}])),rows=[];
 for(const [id,o] of sm.items){const m=menu.get(id),cat=S(m?.category)||'بدون دسته',g=groups.get(groupOf(cat));let q=0,a=0,c=0;
  for(const k of keys){const qk=o.qty[k]||0,ak=o.amt[k]||0;if(!qk&&!ak)continue;q+=qk;a+=ak;c+=o.cost[k]||0;const bm=g.byMonth[k]||(g.byMonth[k]={qty:0,amt:0});bm.qty+=qk;bm.amt+=ak}
  if(!q&&!a)continue;g.qty+=q;g.amt+=a;g.cost+=c;const ct=g.cats.get(cat)||{name:cat,qty:0,amt:0};ct.qty+=q;ct.amt+=a;g.cats.set(cat,ct);rows.push({id,name:S(m?.name)||o.name||id,category:cat,group:g.id,qty:q,amt:a,cost:c,noCost:o.noCost})}
 const list=[...groups.values()].filter(g=>g.qty||g.amt).map(g=>({...g,cats:[...g.cats.values()].sort((x,y)=>y.qty-x.qty)}));
 return{groups:list,rows:rows.sort((x,y)=>y.qty-x.qty),qty:list.reduce((s,g)=>s+g.qty,0),amt:list.reduce((s,g)=>s+g.amt,0),cost:list.reduce((s,g)=>s+g.cost,0)}}
/* monthly series of one entity: 'g:<group id>', 'c:<category>', 'i:<menu item id>' or 'all' */
function entitySeries(sm,menu,ent,keys){const kind=ent==='all'?'all':ent.slice(0,1),val=ent.slice(2),q=keys.map(()=>0),a=keys.map(()=>0),c=keys.map(()=>0);let noCost=false,n=0;
 for(const [id,o] of sm.items){const cat=S(menu.get(id)?.category)||'بدون دسته';if(kind==='i'?id!==val:kind==='c'?cat!==val:kind==='g'?groupOf(cat)!==val:false)continue;let used=false;
  keys.forEach((k,i)=>{if(o.qty[k]||o.amt[k])used=true;q[i]+=o.qty[k]||0;a[i]+=o.amt[k]||0;c[i]+=o.cost[k]||0});if(used){n++;if(o.noCost)noCost=true}}
 return{qty:q,amt:a,cost:c,gross:a.map((v,i)=>v-c[i]),items:n,noCost}}

/* ---------- salary of a period ----------
   PC: PayrollCore; hr: personnel doc; today: 'YYYY/MM/DD'. A month before the start month or in the future has no rows. */
const PAY_F=['base','overtime','undertime','additions','deductions','menu','net','advance','paid','balance'];
const groupName=p=>S(p?.personnelGroup)||S(p?.section)||'سایر';
function payrollPeriod(PC,hr,keys,today){const byId=new Map(A(hr?.personnel).map(p=>[p.id,p])),people=new Map,groups=new Map,total=Object.fromEntries(PAY_F.map(f=>[f,0]));total.tips=0;
 const months=keys.map(k=>{const [y,m]=k.split('/').map(Number),state=PC.monthState(hr,y,m,today),o={k,state,people:0,hourly:0,fixed:0,tips:0,groups:{},flagged:0};for(const f of PAY_F)o[f]=0;
  o.tips=(PC.allTipGroups?PC.allTipGroups(hr):A(hr?.tipGroups)).filter(g=>!PC.isVoid(g)&&PC.D(g.receiveDate).slice(0,7)===k).reduce((s,g)=>s+N(g.totalAmount),0);total.tips+=o.tips;
  if(state==='before'||state==='future')return o;
  for(const r of PC.monthRows(hr,y,m)){const p=byId.get(r.personnelId),g=groupName(p);o.people++;if(r.contract?.type==='hourly')o.hourly++;else if(r.contract?.type==='fixed')o.fixed++;if(A(r.flags).length)o.flagged++;
   for(const f of PAY_F){o[f]+=N(r[f]);total[f]+=N(r[f])}o.groups[g]=(o.groups[g]||0)+N(r.net);groups.set(g,(groups.get(g)||0)+N(r.net));
   const x=people.get(r.personnelId)||{id:r.personnelId,name:S(p?.name)||r.personnelId,group:g,months:0,net:0,advance:0,paid:0,balance:0,additions:0,deductions:0,menu:0};x.months++;for(const f of ['net','advance','paid','balance','additions','deductions','menu'])x[f]+=N(r[f]);people.set(r.personnelId,x)}
  return o});
 const counted=months.filter(m=>m.state!=='before'&&m.state!=='future');
 return{months,total,counted:counted.length,avgPeople:counted.length?counted.reduce((s,m)=>s+m.people,0)/counted.length:0,groups:[...groups].map(([name,net])=>({name,net})).sort((a,b)=>b.net-a.net),people:[...people.values()].sort((a,b)=>b.net-a.net)}}
/* contract forecast of a month for the people who are active now: fixed = monthly salary, hourly = rate × contract
   hours, both prorated by the days employed in that month (PayrollCore.forecast) */
function payrollForecast(PC,hr,y,m){const first=`${y}/${pad(m)}/01`,rows=A(hr?.personnel).filter(p=>S(p.status)==='فعال').map(p=>{const c=PC.contractOf(p,y,m),hours=c.type==='hourly'?N(c.monthlyHours)||N(c.agreedShifts)*N(c.hoursPerShift):0,start=PC.D(p.startDate);
  return{id:p.id,name:S(p.name)||p.id,group:groupName(p),type:c.type,hourly:c.type==='hourly'?N(c.hourly):0,hours,amount:Math.max(0,Math.round(PC.forecast(hr,p,y,m))),isNew:!!start&&start>=prevKey(`${y}/${pad(m)}`)+'/01',late:!!start&&start>first}}).sort((a,b)=>b.amount-a.amount);
 const sum=t=>rows.filter(r=>r.type===t).reduce((s,r)=>s+r.amount,0),groups=new Map;for(const r of rows)groups.set(r.group,(groups.get(r.group)||0)+r.amount);
 return{rows,total:rows.reduce((s,r)=>s+r.amount,0),hourly:sum('hourly'),fixed:sum('fixed'),nHourly:rows.filter(r=>r.type==='hourly').length,nFixed:rows.filter(r=>r.type==='fixed').length,noContract:rows.filter(r=>r.type==='none').length,noHours:rows.filter(r=>r.type==='hourly'&&!r.hours).length,groups:[...groups].map(([name,amount])=>({name,amount})).sort((a,b)=>b.amount-a.amount)}}

/* ---------- BL-035: same period last year, cost targets, weekly cash plan of next month ---------- */
// the same months one year earlier: 1405/08 → 1404/08
const yoyKeys=keys=>A(keys).map(k=>{const [y,m]=S(k).split('/');return`${Number(y)-1}/${m}`});
/* cost targets (finance.settings.costTargets, % of net sales): materials, payroll and total cost. Level per value:
   ok ≤ target; warning up to target + tolerance (the larger of 2 points and 10% of the target); over beyond it. */
const COST_TARGETS={materials:35,payroll:25,total:90},TARGET_LABELS={materials:'بهای مواد',payroll:'حقوق و دستمزد',total:'کل هزینه'};
function costTargets(fin){const t=fin?.settings?.costTargets||{},out={};for(const k of Object.keys(COST_TARGETS)){const v=Number(t[k]);out[k]=Number.isFinite(v)&&v>0&&v<=100?v:COST_TARGETS[k]}out.saved=!!fin?.settings?.costTargets;return out}
function targetLevel(pct,target){if(pct===null||pct===undefined||!Number.isFinite(pct))return'na';const tol=Math.max(2,target*0.1);return pct<=target?'ok':pct<=target+tol?'warning':'over'}
/* BL-108: cost heads (سرفصل) with a target band, % of net sales. Expense categories fall into a head by the owner's map
   (finance.settings.costHeads.map), else by name (HEAD_RULES), else «سایر». Defaults are common restaurant rules of
   thumb, not an official standard; the owner sets them. Before costHeads is saved, the old single targets (costTargets)
   give the upper bound of materials, payroll and total cost. */
const COST_HEADS=[{id:'materials',label:'بهای مواد',min:28,max:35,src:'materialsNet'},{id:'waste',label:'پرت و ضایعات',min:1,max:2,src:'waste'},{id:'payroll',label:'حقوق، دستمزد و بیمه',min:25,max:32,src:'payroll'},{id:'staffMeal',label:'غذای پرسنل',min:1,max:2,src:'staffMeal'},
 {id:'rent',label:'اجاره',min:6,max:10},{id:'energy',label:'انرژی (آب، برق، گاز)',min:2,max:5},{id:'repair',label:'تعمیر و نگهداری',min:1,max:2},{id:'marketing',label:'تبلیغات و بازاریابی',min:2,max:4},
 {id:'packaging',label:'بسته‌بندی و یک‌بارمصرف',min:1,max:3},{id:'cleaning',label:'شوینده و بهداشتی',min:0.5,max:1.5},{id:'fees',label:'کارمزد فروش آنلاین و بانکی',min:0,max:5},{id:'other',label:'سایر هزینه‌ها',min:0,max:5},
 {id:'reserve',label:'ذخیرهٔ مالیات عملکرد',min:null,max:null,src:'reserve',noTarget:1}];
const HEAD_SUMS={prime:{label:'مواد + حقوق (هزینهٔ اصلی)',min:55,max:65},total:{label:'کل هزینه',min:85,max:90},profit:{label:'سود خالص',min:10,max:15,up:1}};
const W_=x=>`(^|[\\s:،])(${x})($|[\\s،])`;
const HEAD_RULES=[[/غذای پرسنل/,'staffMeal'],[/حقوق|دستمزد|پاداش|عیدی|بیمه/,'payroll'],[/اجاره/,'rent'],[new RegExp(W_('آب|برق|گاز')+'|انرژی|سوخت|قبض'),'energy'],[/شوینده|بهداشت|نظافت/,'cleaning'],
 [/تعمیر|نگهداری|سرویس/,'repair'],[/تبلیغ|بازاریابی|چاپ/,'marketing'],[/بسته[‌\s]?بندی|یک[‌\s]?بار|ظروف یک/,'packaging'],[/کارمزد|کمیسیون|اسنپ|پلتفرم/,'fees'],[new RegExp(W_('میوه')+'|^میوه|تره[‌\\s]?بار|لبنیات|مواد اولیه|'+W_('نان')),'materials']];
const pctNum=(v,d)=>{if(v===''||v===null||v===undefined)return d;const n=Number(String(v).replace(/[۰-۹]/g,x=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(x)).replace(/٫/g,'.'));return Number.isFinite(n)&&n>=0&&n<=100?n:d};
function costHeads(fin){const s=fin?.settings?.costHeads||{},old=s.heads?null:fin?.settings?.costTargets||null,saved=new Map(A(s.heads).map(h=>[S(h.id),h]));
 const heads=COST_HEADS.map(h=>{if(h.noTarget)return{...h};const x=saved.get(h.id)||{},omax=old&&N(old[h.id])>0?N(old[h.id]):h.max,max=pctNum(x.max,omax);return{id:h.id,label:h.label,src:h.src||'',min:Math.min(pctNum(x.min,h.min),max),max}});
 for(const x of A(s.heads))if(x.custom&&S(x.id)&&S(x.label)&&!heads.some(h=>h.id===S(x.id))){const max=pctNum(x.max,0);heads.splice(heads.findIndex(h=>h.id==='other'),0,{id:S(x.id),label:S(x.label),min:Math.min(pctNum(x.min,0),max),max,custom:1})}
 const sums={};for(const [k,d] of Object.entries(HEAD_SUMS)){const x=s[k]||{},omax=k==='total'&&old&&N(old.total)>0?N(old.total):d.max,max=pctNum(x.max,omax);sums[k]={label:d.label,min:Math.min(pctNum(x.min,d.min),max),max,up:!!d.up}}
 const map={};for(const [c,id] of Object.entries(s.map||{}))if(heads.some(h=>h.id===id&&!h.noTarget))map[S(c)]=id;
 return{heads,sums,map,saved:!!fin?.settings?.costHeads}}
// the head of an expense category: the owner's choice, else by its name, else «سایر»
function headOf(cfg,category){const c=S(category);if(cfg.map[c])return cfg.map[c];for(const [re,id] of HEAD_RULES)if(re.test(c)&&cfg.heads.some(h=>h.id===id))return id;return'other'}
// amounts per head of one month (LedgerReal.monthPnl) or a period sum (sumPnl); prime = materials + payroll heads
function headValues(r,cfg){const v={},cats={};for(const h of cfg.heads)v[h.id]=0;for(const h of cfg.heads)if(h.src)v[h.id]+=h.src==='materialsNet'&&!(r&&'materialsNet' in r)?N(r?.materials):N(r?.[h.src]);
 for(const e of A(r?.expenses)){const id=headOf(cfg,e.category);v[id]=(v[id]||0)+N(e.amount);(cats[id]=cats[id]||[]).push(S(e.category))}
 // sales = the base of the % (sales without VAT, BL-131); prime = materials + waste + payroll
 const total=cfg.heads.reduce((s,h)=>s+v[h.id],0);return{sales:r&&'salesExVat' in r?N(r.salesExVat):N(r?.sales),v,cats,prime:v.materials+N(v.waste)+v.payroll,total,profit:N(r?.profit)}}
/* level of a % against a band: ok inside (or below, «low», for a cost), warning up to the larger of 1 point and 10% of
   the bound past it, over beyond; for profit (up) the bound is the minimum */
function bandLevel(pct,b){if(pct===null||pct===undefined||!Number.isFinite(pct)||!b||b.max===null||b.max===undefined)return'na';
 if(b.up){const tol=Math.max(1,b.min*0.2);return pct>=b.min?'ok':pct>=b.min-tol?'warning':'over'}const tol=Math.max(1,b.max*0.1);return pct>b.max+tol?'over':pct>b.max?'warning':pct<b.min?'low':'ok'}
/* BL-108: can the material cost % of a month be trusted? x: {sales, materials, std (null = not computed), q (DashboardReal
   matQ: sales-file days, counts opened before the month, counts probably in grams)}. Reasons with flag:1 also go to the
   «کامل نیست» line of the profit and loss. fmt formats money. */
function materialCheck(x,fmt=v=>String(Math.round(v))){const sales=N(x?.sales),mat=N(x?.materials),q=x?.q||null,out=[];if(!sales)return{level:'na',reasons:[]};
 const pct=mat/sales*100,add=(level,code,text,flag=1)=>out.push({level,code,text,flag});
 if(x.std===null||x.std===undefined)add('bad','noStd','مصرف رسپی فروش حساب نشد (فایل فروش یا رسپی نیست)',0);
 if(q&&q.suspect)add('bad','unit',`شمارش ${q.suspect} کالا احتمالاً با واحد اشتباه (گرم به‌جای کیلو) ثبت شده${A(q.suspectNames).length?' ('+q.suspectNames.join('، ')+(q.suspect>q.suspectNames.length?'، …':'')+')':''}؛ اثر حدود ${fmt(q.suspectV)}`);
 if(q&&q.openOld&&Math.abs(N(q.openOldV))>=sales*0.01)add(Math.abs(N(q.openOldV))>Math.max(mat,1)*0.1?'bad':'warn','old',`شمارش ابتدای ${q.openOld} کالا پیش از این ماه است${q.openFrom?' (از '+q.openFrom+')':''}؛ مصرف ماه‌های قبلِ آن‌ها هم در کسری این ماه آمده (${fmt(q.openOldV)})`);
 if(q&&q.salesDays>0&&q.salesDays<q.days*0.9)add('warn','sales',`فایل فروش آیتم‌ها ${q.salesDays} از ${q.days} روز را دارد؛ مصرف بقیهٔ روزها به‌جای «مصرف رسپی» در «کسری انبار» آمده`);
 if(pct>60)add('bad','high',`بهای مواد ${Math.round(pct)}٪ فروش است؛ بالاتر از ۶۰٪ تقریباً همیشه خطای داده است`);
 else if(pct<10&&x.std!==null&&x.std!==undefined)add('warn','low',`بهای مواد فقط ${Math.round(pct)}٪ فروش است؛ احتمالاً مصرف کامل حساب نشده`);
 return{level:out.some(r=>r.level==='bad')?'bad':out.length?'warn':'ok',reasons:out,pct}}
function targetCheck(c,targets){const val={materials:c.materials,payroll:c.payroll,total:c.totalCost};return Object.keys(COST_TARGETS).map(k=>{const pct=c.sales?val[k]/c.sales*100:null;return{key:k,label:TARGET_LABELS[k],value:val[k],pct,target:targets[k],level:targetLevel(pct,targets[k]),gap:pct===null?null:pct-targets[k]}})}
/* weekly cash plan. Days are CAL indices; weeks run Saturday to Friday (index 0 = 2020/03/01 = Sunday, so Saturday-based
   weekday = (i+1) % 7). Rows: «تا پایان این ماه» (tomorrow → end of this month, items already overdue go here too), then each
   week of next month. dated: [{date, amount, dir 'in'|'out', kind, label}] at their day (before the plan → first row,
   after it → left out); spread: [{amount, dir, kind, label, from, to}] estimates shared per day over [from, to] by day count.
   Each row: known in/out, estimated in/out, net and the balance at its end, starting from the cash balance today. */
function cashPlan({CAL,today,start=0,dated=[],spread=[]}){const t=CAL.i(today),[y,m]=today.slice(0,7).split('/').map(Number),nk=nextKey(today.slice(0,7)),nf=CAL.i(nk+'/01'),after=nextKey(nk),nt=CAL.i(after+'/01')-1;
 const rows=[{key:'rest',label:'تا پایان این ماه',a:t+1,b:nf-1}];for(let d=nf;d<=nt;){const dow=(d+1)%7,e=Math.min(nt,d+(6-dow));rows.push({key:'w'+rows.length,label:'هفتهٔ '+rows.length,a:d,b:e});d=e+1}
 for(const r of rows)Object.assign(r,{from:CAL.k(r.a),to:CAL.k(r.b),in:0,out:0,estIn:0,estOut:0,items:[]});
 const rowOf=i=>i<=rows[0].b?rows[0]:rows.find(r=>i>=r.a&&i<=r.b)||null;let outside=0;
 for(const x of A(dated)){const i=CAL.i(x.date),r=i===null?null:rowOf(i);if(!r){outside++;continue}const v=Math.max(0,N(x.amount));if(x.dir==='in')r.in+=v;else r.out+=v;r.items.push({...x,amount:v})}
 for(const x of A(spread)){const a=Math.max(t+1,CAL.i(x.from)??t+1),b=Math.min(nt,CAL.i(x.to)??nt),days=b-a+1;if(!(days>0))continue;const per=Math.max(0,N(x.amount))/days;for(const r of rows){const n=Math.max(0,Math.min(r.b,b)-Math.max(r.a,a)+1);if(!n)continue;if(x.dir==='in')r.estIn+=per*n;else r.estOut+=per*n}}
 let bal=N(start);for(const r of rows){r.net=r.in+r.estIn-r.out-r.estOut;r.open=bal;bal+=r.net;r.end=bal;r.negative=r.end<0}
 return{rows,start:N(start),end:bal,month:nk,outside,firstNegative:rows.find(r=>r.negative)||null}}
/* ---------- beverage shortage (InvEngine.beverageDaily days) ----------
   Shortage of a line = its daily shortage (expected − night count, when positive) + its overnight shortage (this morning's
   count below last night's); value = units × the item's cost that day. bevShort sums days in [from, to]; bevBuckets groups
   them by week (Saturday–Friday) or month; bevItems ranks the beverages; trendOf gives the direction of the last buckets
   (least-squares slope as % of their average per bucket: rising > 5, falling < −5, else steady). */
function bevLine(l){const d=N(l.daily)>0?N(l.daily):0,o=l.overnight!==null&&l.overnight!==undefined&&N(l.overnight)<0?-N(l.overnight):0,c=Number.isFinite(l.cost)?l.cost:null;return{units:d+o,daily:d,overnight:o,value:c===null?null:(d+o)*c,priced:c!==null}}
function bevShort(days,from,to){const t={units:0,value:0,daily:0,overnight:0,days:0,unpriced:0};for(const d of A(days)){if(d.date<from||d.date>to)continue;t.days++;for(const l of A(d.lines)){const x=bevLine(l);t.units+=x.units;t.daily+=x.daily;t.overnight+=x.overnight;if(x.priced)t.value+=x.value;else if(x.units)t.unpriced++}}return t}
function bevBuckets(days,{CAL,from,to,by='week'}){const a=CAL.i(from),b=CAL.i(to),out=[];if(a===null||b===null)return out;
 if(by==='month'){for(let k=from.slice(0,7);k<=to.slice(0,7);k=nextKey(k)){const r={from:k+'/01',to:CAL.k(CAL.i(nextKey(k)+'/01')-1),key:k};out.push(r)}}
 else{let d=a-((a+1)%7);for(;d<=b;d+=7)out.push({from:CAL.k(d),to:CAL.k(d+6),key:CAL.k(d)})}
 return out.map(r=>({...r,...bevShort(days,r.from<from?from:r.from,r.to>to?to:r.to)}))}
function bevItems(days,from,to){const by=new Map;for(const d of A(days)){if(d.date<from||d.date>to)continue;for(const l of A(d.lines)){const x=bevLine(l);if(!x.units)continue;const o=by.get(l.id)||{id:l.id,name:l.name,units:0,value:0,days:0};o.units+=x.units;if(x.priced)o.value+=x.value;o.days++;by.set(l.id,o)}}return[...by.values()].sort((p,q)=>q.value-p.value||q.units-p.units)}
/* beverage × day (or week, month) sheet (BL-096): one row per beverage, one column per day of [from, to] (every day,
   recorded or not, so a missing record shows) or per week / month bucket. A cell sums the lines of its days: shortage
   (bevLine: daily shortage + overnight shortage, as everywhere else) and net (daily − overnight: + shortage, − surplus),
   in units and value; n = recorded lines (0 = no record). Rows sorted by shortage value, then units. */
function bevMatrix(days,{CAL,from,to,by='day',trim=false}){const a=CAL.i(from),b=CAL.i(to);if(a===null||b===null||b<a)return{cols:[],rows:[],tot:null};
 const cols=by==='day'?Array.from({length:b-a+1},(_,j)=>{const k=CAL.k(a+j);return{key:k,from:k,to:k,wd:(a+j+1)%7}}):bevBuckets([],{CAL,from,to,by}).map(r=>({key:r.key,from:r.from<from?from:r.from,to:r.to>to?to:r.to}));
 const at=new Map;cols.forEach((c,j)=>{for(let d=CAL.i(c.from);d<=CAL.i(c.to);d++)at.set(CAL.k(d),j)});
 const z=()=>({units:0,value:0,daily:0,overnight:0,net:0,netValue:0,n:0,unpriced:0}),add=(o,l)=>{const x=bevLine(l),net=N(l.daily)-(l.overnight===null||l.overnight===undefined?0:N(l.overnight));o.units+=x.units;o.daily+=x.daily;o.overnight+=x.overnight;o.net+=net;o.n++;if(x.priced){o.value+=x.value;o.netValue+=net*l.cost}else if(x.units||net)o.unpriced++};
 const rows=new Map,colTot=cols.map(()=>({...z(),recorded:0})),tot=z();
 for(const d of A(days)){const j=at.get(d.date);if(j===undefined)continue;colTot[j].recorded++;for(const l of A(d.lines)){let r=rows.get(l.id);if(!r){r={id:l.id,name:l.name||l.id,cells:cols.map(z),...z(),days:0};rows.set(l.id,r)}add(r.cells[j],l);add(r,l);if(bevLine(l).units)r.days++;add(colTot[j],l);add(tot,l)}}
 cols.forEach((c,j)=>Object.assign(c,colTot[j]));
 // trim: a day sheet starts at the first recorded day (days before the control started are not «missing»)
 const j0=trim&&by==='day'?Math.max(0,cols.findIndex(c=>c.recorded)):0;if(j0>0){cols.splice(0,j0);for(const r of rows.values())r.cells.splice(0,j0)}
 return{cols,rows:[...rows.values()].sort((p,q)=>q.value-p.value||q.units-p.units||String(p.name).localeCompare(String(q.name),'fa')),tot}}
/* stocktake ↔ daily fridge control (BL-098). The nightly beverage count covers only the fridges; a stocktake counts the
   whole stock (main storeroom + fridges). For each approved whole count of a beverage, over its period (base count → count,
   both night counts, days d with base < d ≤ count):
     total     = the stocktake shortage (expected − actual; + = shortage), purchases and sales from the sales file inside
     fridge    = Σ (day variance + night variance) of the daily records — what was lost in the fridges
     recDiff   = (manual sales + other out in the daily records) − (sales-file sales + waste in stock): a difference in what was
                 recorded, not a loss (manual sales lower than the file → the fridges look short by that much)
     storeroom = total − fridge − recDiff — what is left for the main storeroom (its loss, or transfers to the fridges
                 recorded wrong); only when every day of the period has a daily record (complete). */
function bevReconcile(stocktakes,days,{CAL,from,to,ids,item=''}){const out=[],byDate=new Map(A(days).map(d=>[d.date,d]));
 for(const s of A(stocktakes)){if(s.inventoryScope&&s.inventoryScope!=='RAYO')continue;if(s.status!=='approved'||s.baselineBoundary==='START'||s.isArchived)continue;const dd=String(s.date||'').replace(/-/g,'/');if(dd<from||dd>to)continue;
  for(const l of A(s.lines)){if(!ids.has(l.ingredientId)||(item&&l.ingredientId!==item)||l.variance===null||l.variance===undefined||l.variance==='')continue;const bd=String(l.baseDate||'').replace(/-/g,'/'),a=CAL.i(bd),b=CAL.i(dd);if(a===null||b===null||b<=a)continue;
   const r={date:dd,base:bd,id:l.ingredientId,name:l.itemNameSnapshot||'',span:b-a,n:0,start:N(l.baseQuantity),purchases:N(l.purchaseQty),fileSales:N(l.salesConsumption),waste:N(l.wasteQty)+N(l.otherOutQty),expected:N(l.expected),actual:N(l.actual),total:-N(l.variance),fridge:0,manualSales:0,nonSale:0,inflow:0};
   for(let k=a+1;k<=b;k++){const d=byDate.get(CAL.k(k)),x=d&&A(d.lines).find(z=>z.id===l.ingredientId);if(!x)continue;r.n++;if(!r.name)r.name=x.name;r.fridge+=N(x.daily)-(x.overnight===null||x.overnight===undefined?0:N(x.overnight));r.manualSales+=N(x.sales);r.nonSale+=N(x.nonSale);r.inflow+=N(x.inflow)}
   r.complete=r.n>=r.span;r.recDiff=r.manualSales+r.nonSale-r.fileSales-r.waste;r.storeroom=r.complete?r.total-r.fridge-r.recDiff:null;
   // likely causes, so the numbers are read right: missing sales file, transfers to the fridges not recorded, days missing
   r.flags=[...(r.manualSales>0&&r.fileSales<r.manualSales*0.5?['sales']:[]),...(r.inflow===0&&r.fridge<-0.5?['inflow']:[]),...(r.complete?[]:['days'])];out.push(r)}}
 return out.sort((x,y)=>y.date.localeCompare(x.date)||String(x.name).localeCompare(String(y.name),'fa'))}
/* closed storeroom split (BL-087) for the whole count of one date: per controlled item, its stocktake line (period from the
   item's base count to this count, both end-of-day unless the base is an opening START count) split by count place:
     store: start + purchases − issues − end   (+ = shortage in the storeroom)
     prod : start + issues − sales by recipe − waste and authorized use − end   (+ = more used than recipes and records)
   store part of a count = its countParts in storePlaces; production = the rest (prepared food included). A line without
   places at either end cannot be split (flag 'places'). Purchases all go to the storeroom, waste all to production
   (assumptions of the light model). The two add up to the stocktake shortage. */
function storeSplit(inv,{date,itemIds,storePlaces,startDate=''}){const ids=new Set(A(itemIds)),sp=new Set(A(storePlaces)),dd=s=>S(s).replace(/-/g,'/'),ok=s=>s&&s.status==='approved'&&!s.isArchived&&(!s.inventoryScope||s.inventoryScope==='RAYO');
 const at=(d,id,start)=>{for(const s of A(inv?.stocktakes)){if(!ok(s)||dd(s.date)!==d)continue;if(start!==undefined&&(s.baselineBoundary==='START')!==start)continue;const l=A(s.lines).find(x=>x.ingredientId===id&&x.actual!==null&&x.actual!==undefined&&x.actual!=='');if(l)return{l,start:s.baselineBoundary==='START'}}return null};
 const part=l=>{const a=N(l.actual);if(!A(l.countParts).length)return Math.abs(a)<1e-9?{store:0,prod:0}:null;const st=A(l.countParts).filter(p=>sp.has(S(p.place))).reduce((t,p)=>t+N(p.base),0);return{store:st,prod:a-st}};
 const issues=A(inv?.inventoryMovements).filter(m=>m&&m.movementType==='STORE_ISSUE'&&m.status!=='void'&&!m.isArchived),out=[];
 for(const id of ids){const end=at(date,id,false);if(!end)continue;const l=end.l,bd=dd(l.baseDate),base=bd?(at(bd,id,false)||at(bd,id,true)):null,inclBase=!!base?.start;
  const r={id,name:S(l.itemNameSnapshot),unit:S(l.unitSnapshot),cost:N(l.unitCost),base:bd,purchases:N(l.purchaseQty),sales:N(l.salesConsumption),waste:N(l.wasteQty)+N(l.otherOutQty),total:-N(l.variance),flags:[]};
  r.issues=issues.filter(m=>m.ingredientId===id&&(inclBase?dd(m.date)>=bd:dd(m.date)>bd)&&dd(m.date)<=date).reduce((t,m)=>t+N(m.quantity),0);
  const e=part(l),b=base?part(base.l):null;if(startDate&&bd&&bd<startDate)r.flags.push('before');if(!e||!b)r.flags.push('places');
  if(e&&b){r.storeStart=b.store;r.prodStart=b.prod;r.storeEnd=e.store;r.prodEnd=e.prod;r.store=b.store+r.purchases-r.issues-e.store;r.prod=b.prod+r.issues-r.sales-r.waste-e.prod}else{r.store=null;r.prod=null}
  r.storeValue=r.store===null?null:r.store*r.cost;r.prodValue=r.prod===null?null:r.prod*r.cost;out.push(r)}
 return out.sort((x,y)=>Math.abs(N(y.storeValue)+N(y.prodValue))-Math.abs(N(x.storeValue)+N(x.prodValue))||String(x.name).localeCompare(String(y.name),'fa'))}
/* on-hand of the main storeroom at the end of a date, per controlled item (closed storeroom, mode decided 1405/09/10):
   the storeroom share of the item's latest count from the start date on (its count parts in the storeroom places)
   + receipts − issues after that count, up to the date. A latest count without places cannot be split (qty null). */
function storeOnHand(inv,{date,itemIds,storePlaces,startDate=''}){const sp=new Set(A(storePlaces)),dd=s=>S(s).replace(/-/g,'/'),ok=s=>s&&s.status==='approved'&&!s.isArchived&&(!s.inventoryScope||s.inventoryScope==='RAYO'||s.inventoryScope==='STORE');
 const cnt=new Map;for(const s of A(inv?.stocktakes)){const d=dd(s.date);if(!ok(s)||d>date||(startDate&&d<startDate))continue;const start=s.baselineBoundary==='START',key=d+(start?'|0':'|1');
  for(const l of A(s.lines)){if(l.actual===null||l.actual===undefined||l.actual==='')continue;const o=cnt.get(l.ingredientId),store=s.inventoryScope==='STORE';if(!o||key>o.key||key===o.key&&store)cnt.set(l.ingredientId,{key,d,start,l,store})}}
 const rec=A(inv?.stockReceipts).filter(x=>x&&x.status!=='void'&&!x.isArchived),iss=A(inv?.inventoryMovements).filter(m=>m&&m.movementType==='STORE_ISSUE'&&m.status!=='void'&&!m.isArchived);
 const after=(x,b)=>{const d=dd(x.date);return d<=date&&(b.start?d>=b.d:d>b.d)};
 return A(itemIds).map(id=>{const b=cnt.get(id),r={id,name:S(b?.l.itemNameSnapshot),unit:S(b?.l.unitSnapshot),count:null,countDate:b?.d||'',receipts:0,issues:0,qty:null,cost:N(b?.l.unitCost),flag:''};
  if(!b){r.flag='noCount';return r}const a=N(b.l.actual);if(b.store)r.count=a;else if(A(b.l.countParts).length)r.count=A(b.l.countParts).filter(x=>sp.has(S(x.place))).reduce((t,x)=>t+N(x.base),0);else if(Math.abs(a)<1e-9)r.count=0;else{r.flag='places';return r}
  r.receipts=rec.filter(x=>S(x.ingredientId)===id&&after(x,b)).reduce((t,x)=>t+N(x.quantity),0);r.issues=iss.filter(m=>S(m.ingredientId)===id&&after(m,b)).reduce((t,m)=>t+N(m.quantity),0);
  r.qty=r.count+r.receipts-r.issues;if(r.qty<-1e-6)r.flag='negative';return r})}
/* closed storeroom, each part on its own count days (BL-130): the main storeroom and production are compared each with its own
   previous count, so they can be counted on different days.
   Points of a part: a part count (stocktake inventoryScope STORE / PRODUCTION) or a whole count split by places (countParts:
   storeroom places = storeroom, the rest = production; a whole count of 0 = 0 in both). A part count wins over a whole count of
   the same moment. Window between the last two points up to «to» ([p0, p1), morning = the day's index, night = +1):
     storeroom: start + receipts − issues − end            production: start + issues − recipe use − waste − staff use − end
   positive = shortage. M = InvEngine.build of the same data (receipts, sales, waste, costs). */
function storeParts(inv,M,{itemIds,storePlaces,startDate='',to}){const E=window.InvEngine,CAL=E.CAL,sp=new Set(A(storePlaces)),ids=new Set(A(itemIds)),dd=s=>S(s).replace(/-/g,'/'),T1=CAL.i(dd(to)||CAL.today)+1;
 const pts={STORE:new Map,PRODUCTION:new Map},add=(k,id,at,date,qty,part)=>{const m=pts[k],l=m.get(id)||[],i=l.findIndex(p=>p.at===at);if(i>=0){if(part||!l[i].part)l[i]={at,date,qty,part}}else l.push({at,date,qty,part});m.set(id,l)};
 for(const s of A(inv?.stocktakes)){if(!s||s.status!=='approved'||s.isArchived)continue;const d=dd(s.date),di=CAL.i(d);if(di===null||(startDate&&d<startDate))continue;const at=di+(s.baselineBoundary==='START'?0:1),sc=S(s.inventoryScope);if(at>T1)continue;
  for(const l of A(s.lines)){if(!ids.has(l.ingredientId)||l.actual===null||l.actual===undefined||l.actual==='')continue;const a=N(l.actual);
   if(sc==='STORE'||sc==='PRODUCTION')add(sc,l.ingredientId,at,d,a,true);else if(!sc||sc==='RAYO'){const parts=A(l.countParts);if(parts.length){const st=parts.filter(p=>sp.has(S(p.place))).reduce((t,p)=>t+N(p.base),0);add('STORE',l.ingredientId,at,d,st,false);add('PRODUCTION',l.ingredientId,at,d,a-st,false)}else if(Math.abs(a)<1e-9){add('STORE',l.ingredientId,at,d,0,false);add('PRODUCTION',l.ingredientId,at,d,0,false)}}}}
 const iss=A(inv?.inventoryMovements).filter(m=>m&&m.movementType==='STORE_ISSUE'&&m.status!=='void'&&!m.isArchived).map(m=>({id:S(m.ingredientId),day:CAL.i(dd(m.date)),q:N(m.quantity)})).filter(m=>m.day!==null);
 const issuesIn=(id,a,b)=>iss.filter(m=>m.id===id&&m.day>=a&&m.day<b).reduce((t,m)=>t+m.q,0),last2=(k,id)=>{const l=A(pts[k].get(id)).slice().sort((x,y)=>x.at-y.at);return l.length>=2?l.slice(-2):null},lab=p=>({date:p.date,night:p.at>CAL.i(p.date),part:!!p.part});
 const out=[];for(const id of ids){const i=M?.ing?.get(id),r={id,name:S(i?.name)||id,unit:S(i?.recipeUnit),store:null,prod:null,storeCounts:A(pts.STORE.get(id)).length,prodCounts:A(pts.PRODUCTION.get(id)).length};
  const s2=last2('STORE',id);if(s2){const [p0,p1]=s2,rec=E.flowsBetween(M,[id],p0.at,p1.at).get(id).receipt,is=issuesIn(id,p0.at,p1.at),short=p0.qty+rec-is-p1.qty,c=M.costAt(id,CAL.k(p1.at-1));r.store={from:lab(p0),to:lab(p1),start:p0.qty,receipts:rec,issues:is,end:p1.qty,short,value:c===null?null:short*c}}
  const p2=last2('PRODUCTION',id);if(p2){const [p0,p1]=p2,f=E.flowsBetween(M,[id],p0.at,p1.at).get(id),is=issuesIn(id,p0.at,p1.at),short=p0.qty+is-f.sales-f.waste-f.staff-p1.qty,c=M.costAt(id,CAL.k(p1.at-1));r.prod={from:lab(p0),to:lab(p1),start:p0.qty,issues:is,sales:f.sales,waste:f.waste+f.staff,end:p1.qty,short,value:c===null?null:short*c}}
  if(r.store||r.prod||r.storeCounts||r.prodCounts)out.push(r)}
 return out.sort((x,y)=>Math.abs(N(y.store?.value)+N(y.prod?.value))-Math.abs(N(x.store?.value)+N(x.prod?.value))||String(x.name).localeCompare(String(y.name),'fa'))}
function trendOf(vals){const v=A(vals).map(N),n=v.length;if(n<3)return{dir:'na',pct:null};const mx=(n-1)/2,my=v.reduce((s,x)=>s+x,0)/n;let num=0,den=0;v.forEach((y,i)=>{num+=(i-mx)*(y-my);den+=(i-mx)**2});const slope=den?num/den:0,pct=my?slope/my*100:null;
 return{dir:pct===null?(slope>0?'up':'steady'):pct>5?'up':pct<-5?'down':'steady',pct,slope}}
/* BL-134: general consumables (itemType OPERATIONAL_CONSUMABLE: detergent, bin bags, napkins…). They are not in recipes and are
   rarely counted, so a month's use = its purchases: final invoice lines (line total) + direct receipts with no invoice (their price,
   else the item's cost on the day, marked est). A receipt made by or linked to an invoice is that invoice line. */
const CONS_TYPES=['OPERATIONAL_CONSUMABLE'];
// item names of the cleaning head that the expense rules do not catch (HEAD_RULES are for expense groups)
const CONS_RULES=[[/زباله|دستمال|دستکش|سفیدکننده|سفید کننده|جرم[‌\s]?گیر|مایع|پودر|اسکاچ|تی |جارو|کاغذ توالت|حوله/,'cleaning'],[/لیوان|نی |ظرف|کاسه|درب|ساک|کیسه فریزر|فویل|سلفون|جعبه|پاکت/,'packaging']];
const finalInv=x=>!!x&&!['void','draft','pending','rejected','cancelled','لغوشده'].includes(x.status)&&!x.isArchived;
function consumablePurchases(inv,pricing,{from,to,costAt}={}){const D=window.InvEngine.D,ing=new Set(A(pricing?.ingredients).filter(i=>CONS_TYPES.includes(i.itemType)).map(i=>i.id)),out=[],a=from||'0000/00/00',b=to||'9999/99/99';
 for(const x of A(inv?.purchaseInvoices)){if(!finalInv(x))continue;const d=D(x.date);if(!d||d<a||d>b)continue;for(const l of A(x.lines))if(ing.has(l.ingredientId))out.push({itemId:l.ingredientId,date:d,value:N(l.lineTotalToman),src:'invoice',ref:x.id})}
 for(const r of A(inv?.stockReceipts)){if(!r||['void','rejected'].includes(r.status)||S(r.invoiceId)||!ing.has(r.ingredientId))continue;const d=D(r.date);if(!d||d<a||d>b)continue;const own=N(r.totalPriceToman)||N(r.unitCostToman)*N(r.quantity);
  out.push({itemId:r.ingredientId,date:d,value:own||(costAt?N(costAt(r.ingredientId,d))*N(r.quantity):0),src:'receipt',ref:r.id,est:!own})}
 return out}
/* Each item falls in a cost head by its group, then its name (HEAD_RULES: «شوینده و بهداشتی», «بسته‌بندی و یک‌بارمصرف»), else
   «سایر اقلام مصرفی» (no band). months = [{key,label,from,to,sales (without VAT),invoices}] oldest → newest; the last is the one
   shown. Per head and item: value, % of sales against the head's band (bandLevel), cost per sales receipt, and the month against
   the average of up to 3 months before it — on cost per receipt when every month has cash reports on at least 80% of its days (coverage), else on % of sales (a month in
   progress is compared fairly); dev % at warn / critical (the «بی‌رسپی» limits of «مدیریت مصرف»). */
function consumables({months,items,purchases,cfg,warn=15,critical=25}){const ms=A(months),K=ms.length,cur=K-1;
 const heads=[...['cleaning','packaging'].map(id=>A(cfg?.heads).find(h=>h.id===id)).filter(Boolean).map(h=>({id:h.id,label:h.label,min:h.min,max:h.max})),{id:'cons',label:'سایر اقلام مصرفی',min:null,max:null}];
 const headOfItem=i=>{for(const t of [i.category,i.name])for(const [re,id] of [...HEAD_RULES,...CONS_RULES])if((id==='cleaning'||id==='packaging')&&re.test(S(t))&&heads.some(h=>h.id===id))return id;return'cons'};
 const basis=ms.length&&ms.every(m=>N(m.invoices)>0&&(m.coverage===undefined||N(m.coverage)>=0.8))?'invoice':'sales',kOf=d=>ms.findIndex(m=>d>=m.from&&d<=m.to);
 const unit=(v,m)=>basis==='invoice'?(N(m.invoices)>0?v/N(m.invoices):null):(N(m.sales)>0?v/N(m.sales)*100:null);
 const judge=vals=>{const per=vals.map((v,k)=>unit(v,ms[k])),prev=per.slice(Math.max(0,cur-3),cur).filter(x=>x!==null),avg=prev.length?prev.reduce((a,b)=>a+b,0)/prev.length:null,now=per[cur]??null;
  const dev=avg>0&&now!==null?(now/avg-1)*100:null,level=avg===null||now===null?'na':avg===0?(now>0?'warning':'ok'):dev>=critical?'critical':dev>=warn?'warning':'ok';return{per,avg,now,dev,level,months:prev.length}};
 const byItem=new Map(A(items).filter(i=>CONS_TYPES.includes(i.itemType)).map(i=>[i.id,{id:i.id,name:S(i.name),code:S(i.code),category:S(i.category),head:headOfItem(i),values:Array(K).fill(0),n:0,est:0}]));
 for(const p of A(purchases)){const r=byItem.get(p.itemId),k=kOf(p.date);if(!r||k<0)continue;r.values[k]+=N(p.value);if(k===cur){r.n++;if(p.est)r.est++}}
 const rows=[...byItem.values()].map(r=>({...r,...judge(r.values),value:r.values[cur]||0}));
 const hs=heads.map(h=>{const values=Array(K).fill(0);rows.filter(r=>r.head===h.id).forEach(r=>r.values.forEach((v,k)=>values[k]+=v));const pct=values.map((v,k)=>N(ms[k]?.sales)>0?v/N(ms[k].sales)*100:null);
  return{...h,values,value:values[cur]||0,pct:pct[cur]??null,pcts:pct,band:bandLevel(pct[cur],h.min===null?null:h),...judge(values),items:rows.filter(r=>r.head===h.id).length}});
 const tv=Array(K).fill(0);hs.forEach(h=>h.values.forEach((v,k)=>tv[k]+=v));const m=ms[cur]||{};
 return{basis,heads:hs.filter(h=>h.items||h.value),rows:rows.sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'fa')),total:{values:tv,value:tv[cur]||0,pct:N(m.sales)>0?tv[cur]/N(m.sales)*100:null,perInvoice:N(m.invoices)>0?tv[cur]/N(m.invoices):null,...judge(tv)},months:ms}}

window.ReportCore={CONS_TYPES,consumablePurchases,consumables,COST_HEADS,HEAD_SUMS,costHeads,headOf,headValues,bandLevel,materialCheck,storeSplit,storeOnHand,storeParts,bevLine,bevShort,bevBuckets,bevItems,bevMatrix,bevReconcile,trendOf,yoyKeys,COST_TARGETS,costTargets,targetLevel,targetCheck,cashPlan,prevKey,nextKey,span,growth,sumPnl,salesMonths,GROUPS,groupOf,salesSummary,entitySeries,payrollPeriod,payrollForecast,groupName};
})();
