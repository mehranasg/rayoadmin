/* =========================================================
   CAROS — period-recon.js (BL-136)
   One-off reconciliation of a long period between two full counts (e.g. 1405/04/10 → 1405/08/01), when part of the
   data is not in the app: each input comes from the app's data or from an Excel file.
     opening count + purchases − recipe use of the sold items − waste − closing count = variance (− = shortage)
   It reuses InvEngine.analyze on a copy of the data model (M) whose counts, sales and receipts are replaced by the
   chosen inputs. Read-only: nothing is saved.
   Inputs
     open / close : {mode:'system'} (stocktakes in the app) | {mode:'file', lines:[{id,qty}]} (a full count in Excel)
                    close.zeroMissing: items not in the closing file but expected in stock count as 0
     sales        : {mode:'system'} | {mode:'file', periods:[{from,to,lines:[{menuItemId,quantity,saleAmountToman}]}]}
                    (periods from SalesWrite.build of the Sepidz / Snapp «تعداد فروش کالا» files)
     purchases    : {mode:'system'|'file'|'both', lines:[{id,qty,date}]} — system = stock receipts of the app
     waste        : true = waste and staff use recorded in the app count; false = left out
     currentRecipes: true = every sale uses today's recipe (not the recipe version of the sale day)
   ========================================================= */
(function(){
'use strict';
const E=window.InvEngine,A=x=>Array.isArray(x)?x:[],S=x=>String(x??'').trim();
const en=s=>String(s??'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const NUM=v=>{if(typeof v==='number')return v;const t=en(v).replace(/٫/g,'.').replace(/[٬,،\s]/g,'');if(!/\d/.test(t))return NaN;const n=Number(t.replace(/[^\d.-]/g,''));return Number.isFinite(n)?n:NaN};
const norm=v=>S(v).replace(/‌/g,' ').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\sـ_\-\/\\()\[\]،,:؛.]/g,'').toLowerCase();
const code=v=>en(S(v)).replace(/\.0+$/,'');

/* ---------- Excel tables (count and purchase files) ---------- */
const SPEC={
 count:{code:{a:['کد کالا','کد قلم','کد'],w:3},name:{a:['نام کالا','نام قلم','شرح','نام'],w:2},qty:{a:['مقدار شمارش','موجودی','شمارش','مقدار','تعداد'],req:1,w:4},unit:{a:['واحد']}},
 purchase:{code:{a:['کد کالا','کد قلم','کد'],w:3},name:{a:['نام کالا','نام قلم','شرح','نام'],w:2},qty:{a:['مقدار','تعداد'],req:1,w:4},unit:{a:['واحد']},date:{a:['تاریخ']}}};
const COLUMNS={count:['کد کالا','نام کالا','مقدار شمارش','واحد'],purchase:['تاریخ','کد کالا','نام کالا','مقدار','واحد']};
// sheets: [[name, rows(array of arrays)]] → {rows:[{code,name,qty,unit,date,line}], missing:[]}
function readTable(sheets,kind){const spec=SPEC[kind];let best=null;
 for(const [,rows] of A(sheets))for(let r=0;r<Math.min(30,rows.length);r++){const hs=A(rows[r]).map(norm),map={},missing=[];let score=0;
  for(const [k,c] of Object.entries(spec)){const as=c.a.map(norm),i=hs.findIndex(h=>h&&as.some(a=>h===a||h.startsWith(a)));map[k]=i;if(i>=0)score+=c.w||1;else if(c.req)missing.push(c.a[0])}
  if(map.code<0&&map.name<0)missing.push('کد کالا یا نام کالا');const cand={rows,r,map,score,missing};if(!best||(!cand.missing.length&&best.missing.length)||(cand.missing.length===best.missing.length&&cand.score>best.score))best=cand}
 if(!best||best.missing.length)return{rows:[],missing:best?best.missing:['جدول']};
 const g=(row,k)=>best.map[k]>=0?row[best.map[k]]:'';
 return{rows:best.rows.slice(best.r+1).map((row,i)=>({code:code(g(row,'code')),name:S(g(row,'name')),qty:NUM(g(row,'qty')),unit:S(g(row,'unit')),date:E.D(g(row,'date'))||'',line:best.r+i+2})).filter(x=>x.code||x.name||Number.isFinite(x.qty)),missing:[]}}
/* rows → catalog items (pricing.ingredients): by code, else by a unique name; a unit other than the base unit is converted
   (E.convertQty) or refused. Same item twice = added up (a count in two places). */
function matchItems(rows,ingredients,{dateRequired=false}={}){const list=A(ingredients),lines=[],bad=[];
 for(const x of rows){const why=t=>bad.push({...x,reason:t});
  if(!Number.isFinite(x.qty)){why('مقدار عدد نیست');continue}if(x.qty<0){why('مقدار منفی است');continue}
  let it=x.code?list.filter(i=>code(i.code)===x.code):[];if(it.length>1&&x.name)it=it.filter(i=>norm(i.name)===norm(x.name));
  if(!it.length&&x.name){const byName=list.filter(i=>norm(i.name)===norm(x.name));if(byName.length>1){const act=byName.filter(i=>S(i.status)!=='غیرفعال');it=act.length===1?act:byName}else it=byName}
  if(it.length!==1){why(it.length?'نام یا کد به چند قلم می‌خورد':x.code?'کد در کالاها پیدا نشد':'نام در کالاها پیدا نشد');continue}
  const i=it[0];let q=x.qty;if(x.unit&&!E.sameUnit(i,x.unit)){const c=E.convertQty(i,x.qty,x.unit,i.recipeUnit);if(c.value===null){why(`واحد «${x.unit}» به ${i.recipeUnit} تبدیل نمی‌شود`);continue}q=c.value}
  if(dateRequired&&!x.date){why('تاریخ ندارد');continue}
  lines.push({id:i.id,name:i.name,code:S(i.code),unit:S(i.recipeUnit),qty:q,date:x.date,line:x.line})}
 return{lines,bad}}
const sumBy=lines=>{const m=new Map;for(const l of A(lines))m.set(l.id,(m.get(l.id)||0)+(Number(l.qty)||0));return m};

/* ---------- the period ---------- */
// a count «صبح» (START) is before that day's sales; «شب» (END) after them. Sales run from the opening to the closing count.
function range(o){const a=E.D(o.openDate),b=E.D(o.closeDate);if(!a||!b)return{err:'تاریخ شمارش ابتدا و انتها را وارد کنید (مثال ۱۴۰۵/۰۴/۱۰)'};
 const f=E.CAL.i(a)+(o.openAt==='END'?1:0),t=E.CAL.i(b)-(o.closeAt==='END'?0:1);if(!(t>=f))return{err:'شمارش پایانی باید بعد از شمارش ابتدا باشد'};return{from:E.CAL.k(f),to:E.CAL.k(t),days:t-f+1}}

function model(M,o){const f=E.CAL.i(o.from),t1=E.CAL.i(o.to)+1,pt=(at,date,boundary,qty)=>({at,date,boundary,qty,statuses:new Set(['approved']),ids:['FILE'],unitIssue:false,opening:boundary==='START',lines:1});
 const points=new Map;
 for(const [id,list] of M.points){const keep=A(list).filter(p=>(o.open?.mode==='file'?p.at>f:true)&&(o.close?.mode==='file'?p.at<=f:true));if(keep.length)points.set(id,keep)}
 const add=(id,p)=>{const l=points.get(id)||[];l.push(p);l.sort((x,y)=>x.at-y.at);points.set(id,l)};
 if(o.open?.mode==='file')for(const [id,q] of sumBy(o.open.lines))add(id,pt(f,o.from,'START',q));
 if(o.close?.mode==='file'){for(const [id,q] of sumBy(o.close.lines))add(id,pt(t1,o.to,'END',q));for(const id of A(o.zeroIds))if(!A(points.get(id)).some(p=>p.at===t1))add(id,pt(t1,o.to,'END',0))}
 const sales=o.sales?.mode==='file'?A(o.sales.periods).map((p,i)=>({id:'FILE-S'+i,from:p.from,to:p.to,a:E.CAL.i(p.from),b:E.CAL.i(p.to),src:p.source||'SEPIDZ',lines:A(p.lines)})).filter(s=>s.a!==null&&s.b!==null):M.sales;
 const fileRec=A(o.purchases?.lines).map((l,i)=>{const d=E.D(l.date)||o.from;return{kind:'receipt',id:'FILE-R'+i,item:l.id,day:E.CAL.i(d),date:d,qty:Number(l.qty)||0,unit:l.unit,note:'فایل خرید',by:'',raw:null}}).filter(x=>x.day!==null);
 const pm=o.purchases?.mode||'system',receipts=pm==='file'?fileRec:pm==='both'?[...M.receipts,...fileRec]:M.receipts;
 const today=E.CAL.today,recipeAt=o.currentRecipes?(mid=>M.recipeAt(mid,today)):M.recipeAt;
 return{...M,points,sales,receipts,wastes:o.waste===false?[]:M.wastes,recipeAt}}

function run(M,o){const opts={fixUnits:o.fixUnits!==false};let P=E.analyze(model(M,o),o.from,o.to,opts),zeroIds=[];
 if(o.close?.mode==='file'&&o.close.zeroMissing){zeroIds=P.items.filter(r=>r.close===null&&r.expected!==null&&r.expected>1e-9).map(r=>r.id);if(zeroIds.length)P=E.analyze(model(M,{...o,zeroIds}),o.from,o.to,opts)}
 const vat=Number.isFinite(+o.vatPercent)?+o.vatPercent:10,items=P.items,sum=f=>items.reduce((s,r)=>s+(f(r)||0),0);
 const counted=items.filter(r=>r.varianceV!==null),variance=sum(r=>r.varianceV),short=sum(r=>r.varianceV<0?r.varianceV:0),surplus=sum(r=>r.varianceV>0?r.varianceV:0);
 const std=P.tot.sales,waste=P.tot.waste,staff=P.tot.staff,salesAmount=P.salesAmount,salesExVat=salesAmount/(1+vat/100);
 // material cost of the period = standard use + waste + staff use + shortage (a surplus lowers it)
 const actual=std+waste+staff-variance,gross=salesExVat-actual,pct=v=>salesExVat?v/salesExVat*100:null;
 const notCounted=items.filter(r=>r.close===null&&r.expected!==null&&Math.abs(r.expected)>1e-9),noCost=items.filter(r=>r.cost===null&&(r.variance||r.sales));
 return{P,from:o.from,to:o.to,days:P.days,vat,zeroIds,summary:{salesAmount,salesExVat,vatAmount:salesAmount-salesExVat,std,waste,staff,variance,short,surplus,actual,gross,counted:counted.length,coverage:P.coverage,
  open:sum(r=>r.openV),receipt:sum(r=>r.receiptV),close:sum(r=>r.closeV)},pct,notCounted,noCost,issues:P.issues}}

window.PeriodRecon={SPEC,COLUMNS,readTable,matchItems,range,model,run,NUM};
})();
