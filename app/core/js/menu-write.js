/* =========================================================
   Rayo UI Template — menu-write.js
   Menu cost model and menu entries from the new panel onto the live pricing module (stage 4).
   Same rules and record shapes as the current panel:
     cost     → js/45 menuMetrics (current recipe lines pricing.recipes, net unit cost, manual cost without lines)
     recipe   → pricing.recipes lines (js/08 pcSaveRecipeLine) + a dated version in pricing.recipeVersions when the
                lines changed (js/32 snapshotRecipe; an item's first version applies from the start, '0000/00/00')
     price    → pricing.priceHistory row + menuItems[].currentPriceToman (js/08 pcConfirmAppliedPrice)
     settings → settings.categoryTargets / priceIncrementToman (js/45 savePricingSettings) / labelPriceCategories
   Saving goes through InvWrite.edit (fresh Load → change a copy → audit row → Save → reload and compare) with
   module 'pricing'. Nothing else is written; inventory is never touched here.
   ========================================================= */
(function(){
'use strict';
const E=()=>window.InvEngine;
// an amount (toman) in the panel's unit for messages; plain toman outside the panel (tests)
const AMT=t=>window.P?.mt?`${window.P.mt(t)} ${window.P.unitName()}`:`${Number(t).toLocaleString('fa-IR')} تومان`;
const A=x=>Array.isArray(x)?x:[];
const S=x=>String(x??'').trim();
const N=v=>{const n=Number(String(v??'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g,'.').replace(/[٬,\s]/g,''));return Number.isFinite(n)?n:NaN};
const Z=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
const clone=x=>JSON.parse(JSON.stringify(x));
const FAM={kg:'mass',g:'mass',l:'vol',ml:'vol'};
const pcUid=(prefix,rows)=>{let m=0;A(rows).forEach(x=>{const q=S(x.id).match(/(\d+)$/);if(q)m=Math.max(m,+q[1])});return `${prefix}-${String(m+1).padStart(4,'0')}`};
const uid6=(prefix,rows)=>{let m=0;A(rows).forEach(x=>{const q=S(x.id).match(/(\d+)$/);if(q)m=Math.max(m,+q[1])});return `${prefix}-${String(m+1).padStart(6,'0')}`};

/* ---------- cost model ---------- */
// js/08 pcGrossCatalogCost: when the last price came from a supplier invoice, that invoice's own package and unit are used
let historyIndex={src:null,map:null};
function invoiceHistory(doc,i){if(!doc)return null;if(historyIndex.src!==doc.ingredientPriceHistory){historyIndex={src:doc.ingredientPriceHistory,map:new Map};for(const h of A(doc.ingredientPriceHistory)){if(h.isVoided===true||!h.invoiceId)continue;const k=h.ingredientId+'|'+h.invoiceId,o=historyIndex.map.get(k);if(!o||S(h.date)>S(o.date)||(S(h.date)===S(o.date)&&S(h.createdAt)>S(o.createdAt)))historyIndex.map.set(k,h)}}return historyIndex.map.get(i.id+'|'+i.lastPurchaseInvoiceId)||null}
function unitCost(i,doc){if(!i)return{v:NaN,why:'ماده در کاتالوگ نیست'};
 if(i.lastPurchaseSource==='supplierInvoice'&&i.lastPurchaseInvoiceId&&doc){const h=invoiceHistory(doc,i);if(!h)return{v:NaN,why:'قیمت فاکتور آخر پیدا نشد'};if(!E().sameUnit(i,h.recipeUnit||i.recipeUnit))return{v:NaN,why:'واحد فاکتور با واحد مصرف فرق دارد'};i={...i,...h,lastPurchasePriceToman:h.priceToman,purchaseUnit:h.purchaseUnit||i.purchaseUnit,packageQuantity:h.packageQuantity,wastePercent:i.wastePercent}}
 const pk=Number(i.packageQuantity),price=Number(i.lastPurchasePriceToman),pu=E().UK(i.purchaseUnit),ru=E().UK(i.recipeUnit),w=Number(i.wastePercent)||0,y=1-w/100;
 if(!pu||!ru||(FAM[pu]&&FAM[ru]&&FAM[pu]!==FAM[ru]&&!(Number(i.densityKgPerLiter)>0)))return{v:NaN,why:'واحد خرید و مصرف ناسازگار'};if(!(pk>0))return{v:NaN,why:'مقدار بسته نامعتبر'};if(!(price>0))return{v:NaN,why:'بدون قیمت خرید'};if(!(y>0))return{v:NaN,why:'افت نامعتبر'};return{v:price/pk/y,why:''}}
const recipeLines=(doc,menuId)=>A(doc.recipes).filter(r=>r.menuItemId===menuId);
/* sub-recipe line (prepared item, quantity in its count unit): cost of one unit from its formula (gross ingredient
   quantities × purchase price per recipe unit, the formula already holds the loss) */
function prepUnitCost(doc,ing,p){if(!p)return{v:NaN,why:'قلم آماده‌سازی پیدا نشد'};const cv=E().prepConvert(doc,p,1,p.countUnit);if(!cv.complete)return{v:NaN,why:cv.reason};let v=0;
 for(const c of cv.contributions){const i=ing.get(c.ingredientId),u=unitCost(i,doc);if(!(Number.isFinite(u.v)&&u.v>0))return{v:NaN,why:`«${i?.name||c.ingredientId}»: ${u.why}`};v+=c.quantity*u.v*(1-(Number(i.wastePercent)||0)/100)}return{v,why:''}}
function prepRow(doc,ing,l){const p=A(doc.preparedItems).find(x=>x.id===l.preparedItemId),u=prepUnitCost(doc,ing,p),qty=Z(l.quantity),ok=Number.isFinite(u.v)&&u.v>0&&qty>0;return{l,i:null,prep:p||null,qty,unit:u.v,cost:ok?u.v*qty:null,why:ok?'':qty<=0?'مقدار صفر یا خالی':u.why}}
function metrics(doc,m,ingMap){const ing=ingMap||new Map(A(doc.ingredients).map(i=>[i.id,i])),lines=recipeLines(doc,m.id);
 const rows=lines.map(l=>{if(l.preparedItemId)return prepRow(doc,ing,l);const i=ing.get(l.ingredientId),u=unitCost(i,doc),qty=Z(l.quantity),ok=Number.isFinite(u.v)&&u.v>0&&qty>0;return{l,i,qty,unit:u.v,cost:ok?u.v*qty:null,why:ok?'':qty<=0?'مقدار صفر یا خالی':u.why}});
 let cost=rows.reduce((a,r)=>a+(r.cost||0),0),manual=false;const missing=rows.filter(r=>r.cost===null).length;
 if(!lines.length&&m.manualCostEnabled!==false&&Z(m.manualCostToman)>0){cost=Z(m.manualCostToman);manual=true}
 const s=doc.settings||{},price=Z(m.currentPriceToman),target=Z(m.customTargetCostPercent)||Z(s.categoryTargets?.[m.category])||35,complete=cost>0&&missing===0,step=priceStep(doc),fixedBy=labelPriced(doc,m),fixed=!!fixedBy,ratio=price>0&&cost>0?cost/price*100:null;
 return{rows,cost,manual,missing,complete,price,target,step,ratio,fixed,fixedBy,over:!fixed&&complete&&ratio!==null&&ratio>target,margin:complete&&price>0?price-cost:null,suggested:!fixed&&complete&&target>0?Math.ceil(cost/(target/100)/step)*step:0,state:!lines.length?(manual?'manual':'none'):missing?'incomplete':'complete'}}
/* label-priced (corporate) items are sold only at the price printed on the product (DECISIONS 2026-10-18), so the
   cost-percent target and the price suggestion never apply: the item flag, a category marked in the pricing settings
   (settings.labelPriceCategories), or — only for an item that never had the flag saved — the known corporate drink names */
const LABEL_NAMES=new Set(['کوکا','کوکاکولا','کوکا کولا','کوکا زیرو','کوکاکولا زیرو','فانتا','اسپرایت','آب معدنی']);
const labelCats=doc=>A(doc?.settings?.labelPriceCategories).map(S).filter(Boolean);
function labelPriced(doc,m){if(!m)return '';if(m.labelPriceOnly===true)return 'item';if(labelCats(doc).includes(S(m.category)))return 'category';if(m.labelPriceOnly===undefined&&LABEL_NAMES.has(S(m.name).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\s+/g,' ')))return 'name';return ''}
const priceStep=doc=>Math.max(1000,Z(doc.settings?.priceIncrementToman)||10000);
const recipeCapable=i=>!!i&&['MENU_INGREDIENT','MENU_CONSUMABLE'].includes(i.itemType||'MENU_INGREDIENT');
function versionsOf(doc,menuId){return A(doc.recipeVersions).filter(v=>v.menuItemId===menuId).sort((a,b)=>S(b.effectiveFrom).localeCompare(S(a.effectiveFrom))||S(b.createdAt).localeCompare(S(a.createdAt)))}
// same comparison as js/32 sameRecipe
function sameRecipe(a,b){const norm=rows=>A(rows).map(x=>`${x.ingredientId||'P:'+x.preparedItemId}|${Z(x.quantity)}|${x.locationId||''}|${S(x.notes)}|${x.wastePercent??''}|${x.recipeUnit||''}`).sort();const x=norm(a),y=norm(b);return x.length===y.length&&x.every((v,i)=>v===y[i])}
function snapshotLines(doc,menuId){const ing=new Map(A(doc.ingredients).map(i=>[i.id,i]));return recipeLines(doc,menuId).map(r=>{if(r.preparedItemId){if(!(Z(r.quantity)>0))throw Error('نسخهٔ رسپی ناقص است؛ مقدار قلم آماده را بررسی کنید');return{...clone(r),id:r.id||'',quantity:Z(r.quantity),notes:r.notes||'',locationId:r.locationId||''}}const i=ing.get(r.ingredientId),w=Number(i?.wastePercent)||0;if(!i||!(Z(r.quantity)>0)||!(w>=0&&w<100))throw Error('نسخهٔ رسپی ناقص است؛ مقدار و افت مواد را بررسی کنید');return{...clone(r),id:r.id||'',quantity:Z(r.quantity),notes:r.notes||'',locationId:r.locationId||'',wastePercent:w,recipeUnit:i.recipeUnit}})}
// does the current recipe (pricing.recipes) match the version effective today?
// (ingredient and quantity only: migrated versions carry no loss/unit snapshot)
function versionDrift(doc,menuId){const v=versionsOf(doc,menuId).find(v=>(E().D(v.effectiveFrom)||'0000/00/00')<=E().CAL.today),cur=recipeLines(doc,menuId);if(!v)return cur.length?'no-version':'';const k=rows=>A(rows).map(x=>`${x.ingredientId||'P:'+x.preparedItemId}|${Z(x.quantity)}`).sort().join(';');return k(v.lines)===k(cur)?'':'differs'}

/* ---------- recipe edit ---------- */
function saveRecipe(doc,ctx,{menuId,lines,effectiveFrom,note}){const m=A(doc.menuItems).find(x=>x.id===menuId);if(!m)throw Error('آیتم منو پیدا نشد');const ing=new Map(A(doc.ingredients).map(i=>[i.id,i])),today=E().CAL.today;
 const preps=new Map(A(doc.preparedItems).map(p=>[p.id,p]));
 const rows=A(lines).map((x,k)=>{if(S(x.preparedItemId)){const p=preps.get(S(x.preparedItemId));if(!p)throw Error(`سطر ${k+1}: قلم آماده‌سازی پیدا نشد`);if(p.status==='غیرفعال'&&!recipeLines(doc,menuId).some(r=>r.preparedItemId===p.id))throw Error(`«${p.name}» غیرفعال است`);const q=N(x.quantity);if(!(q>0))throw Error(`سطر ${k+1} (${p.name}): مقدار مثبت لازم است`);const cv=E().prepConvert(doc,p,q,p.countUnit);if(!cv.complete)throw Error(`«${p.name}»: ${cv.reason}`);return{p,key:'P:'+p.id,quantity:Math.round(q*1e6)/1e6,notes:S(x.notes)}}
  const i=ing.get(S(x.ingredientId));if(!recipeCapable(i))throw Error(`سطر ${k+1}: مادهٔ رسپی (مادهٔ اولیه یا ملزوم منو) را انتخاب کنید`);if(i.status==='غیرفعال'&&!recipeLines(doc,menuId).some(r=>r.ingredientId===i.id))throw Error(`«${i.name}» غیرفعال است`);const q=N(x.quantity);if(!(q>0))throw Error(`سطر ${k+1} (${i.name}): مقدار مثبت لازم است`);const w=Number(i.wastePercent)||0;if(!(w>=0&&w<100))throw Error(`افت «${i.name}» نامعتبر است`);
  const eu=S(x.entryUnit),eq=N(x.entryQuantity),entry=eu&&eu!==S(i.recipeUnit)&&eq>0?{entryUnit:eu,entryQuantity:Math.round(eq*1e6)/1e6}:null;return{i,key:i.id,quantity:Math.round(q*1e6)/1e6,notes:S(x.notes),entry}});
 if(!rows.length)throw Error('رسپی دست‌کم یک ماده لازم دارد');if(new Set(rows.map(r=>r.key)).size!==rows.length)throw Error('یک ماده یا قلم آماده دو بار در رسپی آمده است');
 const latest=versionsOf(doc,menuId)[0];let from=E().D(effectiveFrom)||today;if(E().CAL.i(from)===null)throw Error('تاریخ اثر معتبر نیست');if(from>today)throw Error('تاریخ اثر نمی‌تواند در آینده باشد');
 if(latest&&latest.effectiveFrom!=='0000/00/00'&&from<E().D(latest.effectiveFrom))throw Error(`تاریخ اثر نمی‌تواند قبل از آخرین نسخه (${latest.effectiveFrom}) باشد`);
 // current lines: keep the id of an ingredient already in the recipe
 doc.recipes=A(doc.recipes);const old=recipeLines(doc,menuId),keep=doc.recipes.filter(r=>r.menuItemId!==menuId),next=[];
 // entryUnit / entryQuantity: how the line was typed (e.g. ۱۵۰ گرم for a کیلوگرم item) — display only, quantity stays the base unit
 const withEntry=(r,x)=>{const o={...r};delete o.entryUnit;delete o.entryQuantity;return x.entry?{...o,...x.entry}:o};
 for(const x of rows){const o=x.p?old.find(r=>r.preparedItemId===x.p.id):old.find(r=>r.ingredientId===x.i.id);if(x.i){next.push(withEntry(o?{...o,quantity:x.quantity,notes:x.notes}:{id:pcUid('REC',[...doc.recipes,...next]),menuItemId:menuId,ingredientId:x.i.id,quantity:x.quantity,notes:x.notes},x));continue}next.push(o?{...o,quantity:x.quantity,notes:x.notes}:x.p?{id:pcUid('REC',[...doc.recipes,...next]),menuItemId:menuId,preparedItemId:x.p.id,quantity:x.quantity,unit:x.p.countUnit,notes:x.notes}:{id:pcUid('REC',[...doc.recipes,...next]),menuItemId:menuId,ingredientId:x.i.id,quantity:x.quantity,notes:x.notes})}
 const changed=!(old.length===next.length&&old.every(o=>{const n=next.find(z=>z.id===o.id);return n&&Z(n.quantity)===Z(o.quantity)&&S(n.notes)===S(o.notes)&&S(n.entryUnit)===S(o.entryUnit)}));
 doc.recipes=[...keep,...next];
 const snap=snapshotLines(doc,menuId).map(r=>({...r,id:r.id||uid6('RVL',[])}));let version=null;
 if(!latest||!sameRecipe(latest.lines,snap)){const eff=latest?from:'0000/00/00';doc.recipeVersions=A(doc.recipeVersions);version={id:uid6('RV',doc.recipeVersions),menuItemId:menuId,effectiveFrom:eff,createdAt:ctx.at,createdBy:ctx.actor,source:'ui-template-recipe-edit',...(S(note)?{notes:S(note)}:{}),lines:snap};doc.recipeVersions.push(version);
  doc.changeLog=A(doc.changeLog);doc.changeLog.unshift({at:ctx.at,action:'RECIPE_VERSION_CREATED',entityId:menuId,effectiveFrom:eff,createdBy:ctx.actor})}
 if(!changed&&!version)throw Error('تغییری در رسپی داده نشده است');
 ctx.auditExtra={entityId:menuId,before:{lines:clone(old)},effectiveFrom:version?.effectiveFrom||''};
 return{menuId,changed,version}}

/* ---------- price change ---------- */
function changePrice(doc,ctx,{menuId,price,note}){const m=A(doc.menuItems).find(x=>x.id===menuId);if(!m)throw Error('آیتم منو پیدا نشد');const p=N(price);if(!(p>0))throw Error('قیمت جدید معتبر وارد کنید');if(p%1000)throw Error(`قیمت باید مضرب ${AMT(1000)} باشد`);const old=Z(m.currentPriceToman);if(p===old)throw Error('قیمت جدید با قیمت فعلی یکی است');
 const x=metrics(doc,m);doc.priceHistory=A(doc.priceHistory);const row={id:pcUid('PRICE',doc.priceHistory),menuItemId:m.id,itemCode:m.code,itemName:m.name,oldPriceToman:old,newPriceToman:p,costToman:Math.round(x.cost),targetCostPercent:x.target,changedAt:ctx.at,notes:(S(note)||'تغییر قیمت با تأیید مدیر')+(x.suggested&&p===x.suggested?' — مطابق پیشنهاد سیستم':' — ورود دستی')+' (پنل جدید)'};
 doc.priceHistory.unshift(row);m.currentPriceToman=p;m.lastPriceChangeAt=ctx.at;ctx.auditExtra={entityId:m.id,before:{currentPriceToman:old}};return row}
/* ---------- sale prices from the online menu (rayocafe.ir/api/data/DineInItems, SalesWrite.onlineMenu) ----------
   The online menu has its own ids and names, not the Sepidz code, so items are matched by name: «exact» = the same name
   once Arabic ی/ک, digits, spaces and punctuation are normalised; otherwise the closest name is only a suggestion (never
   selected by default — e.g. «شیک انبه» is not the hookah «انبه»). Each picked price goes through changePrice (a
   priceHistory row each, note «منوی آنلاین»). */
const onKey=v=>S(v).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
const ON_SYN={iced:'سرد',ice:'سرد','آیس':'سرد','البالو':'آلبالو','چیکن':'مرغ','استروگانف':'استروگانوف'};
const onTokens=v=>S(v).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[ً-ْ]/g,'').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x=>x&&!['و','با','ها','های'].includes(x)).map(x=>x.length>=5&&x.endsWith('ها')?x.slice(0,-2):x.length>=5&&x.endsWith('ای')?x.slice(0,-1):x).map(x=>ON_SYN[x]||x);
/* «same name with category» (BL-100): the site shows one item with sizes or kinds (پیتزا فول چیز: بزرگ / جونیور; آلفردو: مرغ /
   گوساله / میگو), but its rows are separate and their titles leave out what the category says — «فول چیز جونیور» in «پیتزا
   جونیور (23 سانت)» under «پیتزا ها», «آلفردو(مرغ)» in «پاستاها و نودل», «برگر رایو» in «ساندویچ». A row fits a panel item when
   every word of the row title is in the panel name and every word of the panel name is in the row title, its category or its
   group. So «پیتزا فول چیز جونیور» fits only the junior row, «پاستا آلفردو با میگو» only «آلفردو(میگو)», and «شیک انبه» never
   the hookah «انبه» (no «شیک» there). */
function onlineFamily(name,list){const P=new Set(onTokens(name));if(!P.size)return[];
 return list.filter(o=>{const T=onTokens(o.title);if(!T.length||!T.every(x=>P.has(x)))return false;const F=new Set([...T,...onTokens(o.category),...onTokens(o.group)]);return[...P].every(x=>F.has(x))})}
function onlineSuggest(name,list){const a=new Set(onTokens(name));if(!a.size)return null;let best=null,second=0;
 for(const o of list){const b=new Set(onTokens(o.title));if(!b.size)continue;let c=0;a.forEach(x=>{if(b.has(x))c++});if(!c)continue;const score=c/(a.size+b.size-c)+(c===a.size&&c===b.size?1:0);if(!best||score>best.score){second=best?best.score:0;best={o,score}}else if(score>second)second=score}
 return best&&best.score>=0.34&&best.score>second?best.o:null}
/* The same name can appear twice online with different prices (BL-099: «کاپوچینو» coffee 365 and «کاپوچینو» hookah 1450,
   «سیمیت…» sandwich and breakfast). Each online row gets a unique `label` («name — category» when the name repeats) that the
   form shows and picks by; a repeated name with different prices is never an «exact» match, only a suggestion to check. */
function onlinePricePlan(doc,online){const list=A(online).filter(o=>S(o.title)&&Z(o.priceToman)>0).map(o=>({title:S(o.title),priceToman:Math.round(Z(o.priceToman)),category:S(o.category),group:S(o.group),enabled:o.enabled!==false})),byKey=new Map;
 for(const o of list){const k=onKey(o.title);if(!k)continue;if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(o)}
 for(const g of byKey.values())g.forEach((o,i)=>{o.label=g.length>1?`${o.title} — ${o.category||'ردیف '+(i+1)}`:o.title});
 const seenL=new Map;for(const o of list){const n=(seenL.get(o.label)||0)+1;seenL.set(o.label,n);if(n>1)o.label+=` (${n})`}
 const rows=A(doc?.menuItems).filter(m=>m.status!=='غیرفعال').map(m=>{const cur=Z(m.currentPriceToman),ex=byKey.get(onKey(m.name))||[],g=ex.length?ex:onlineFamily(m.name,list),one=g.length&&g.every(o=>o.priceToman===g[0].priceToman);
  const o=g.length?g[0]:onlineSuggest(m.name,list),kind=g.length&&one?(ex.length?'exact':'family'):o?'suggest':'none';
  return{menuId:m.id,code:S(m.code),name:S(m.name),category:S(m.category),current:cur,kind,ambiguous:g.length>1&&!one,title:o?.label||'',onlineCategory:o?.category||'',online:o?.priceToman||0,diff:o?o.priceToman-cur:0}});
 const used=new Set(rows.filter(r=>r.kind==='family').map(r=>r.title));for(const r of rows)if(r.kind==='exact')(byKey.get(onKey(r.name))||[]).forEach(o=>used.add(o.label));
 return{rows,list,unused:list.filter(o=>!used.has(o.label)),summary:{items:rows.length,exact:rows.filter(r=>r.kind==='exact').length,exactChanged:rows.filter(r=>r.kind==='exact'&&r.diff).length,family:rows.filter(r=>r.kind==='family').length,familyChanged:rows.filter(r=>r.kind==='family'&&r.diff).length,suggest:rows.filter(r=>r.kind==='suggest').length,none:rows.filter(r=>r.kind==='none').length}}}
// picks [{menuId, price, title}] — rows whose price already equals the pick are skipped, not an error
function applyOnlinePrices(doc,ctx,{picks}){const out=[],same=[];const seen=new Set;
 for(const p of A(picks)){const id=S(p.menuId);if(seen.has(id))throw Error('یک آیتم دو بار انتخاب شده است');seen.add(id);const m=A(doc.menuItems).find(x=>x.id===id);if(!m)throw Error('آیتم منو پیدا نشد: '+id);
  const price=Math.round(Z(p.price));if(!(price>0))throw Error(`قیمت آنلاین «${m.name}» معتبر نیست`);if(price===Z(m.currentPriceToman)){same.push(id);continue}
  const c={...ctx};out.push(changePrice(doc,c,{menuId:id,price,note:`منوی آنلاین${S(p.title)&&S(p.title)!==S(m.name)?` («${S(p.title)}»)`:''}`}))}
 if(!out.length)throw Error('قیمتی برای تغییر نیست؛ همهٔ انتخاب‌ها با قیمت فعلی یکی‌اند');
 ctx.auditExtra={source:'online-menu',changed:out.length,unchanged:same.length,items:out.map(r=>({menuId:r.menuItemId,from:r.oldPriceToman,to:r.newPriceToman}))};return{changed:out,same}}

/* ---------- pricing settings ---------- */
function saveSettings(doc,ctx,{targets,step,labelCategories}){doc.settings=doc.settings&&typeof doc.settings==='object'?doc.settings:{};const snap=()=>({categoryTargets:clone(doc.settings.categoryTargets||{}),priceIncrementToman:doc.settings.priceIncrementToman,labelPriceCategories:labelCats(doc)}),before=snap();const cats=new Set([...A(doc.lists?.menuCategories),...A(doc.menuItems).map(m=>m.category),...Object.keys(doc.settings.categoryTargets||{})].filter(Boolean));
 doc.settings.categoryTargets=doc.settings.categoryTargets||{};for(const [c,v] of Object.entries(targets||{})){if(!cats.has(c))throw Error(`دستهٔ «${c}» در منو نیست`);const n=N(v);if(!(n>=1&&n<=100))throw Error(`هدف «${c}» باید بین ۱ و ۱۰۰ درصد باشد`);doc.settings.categoryTargets[c]=Math.round(n*10)/10}
 if(step!==undefined&&S(step)!==''){const s=N(step);if(!(s>=1000))throw Error(`گام قیمت دست‌کم ${AMT(1000)} است`);doc.settings.priceIncrementToman=Math.ceil(s/1000)*1000}
 if(Array.isArray(labelCategories)){const l=[...new Set(labelCategories.map(S).filter(Boolean))];for(const c of l)if(!cats.has(c))throw Error(`دستهٔ «${c}» در منو نیست`);doc.settings.labelPriceCategories=l.sort((a,b)=>a.localeCompare(b,'fa'))}
 if(JSON.stringify(before)===JSON.stringify(snap()))throw Error('تغییری داده نشده است');ctx.auditExtra={before};return doc.settings}

const validPricing=doc=>!!doc&&typeof doc==='object'&&Array.isArray(doc.menuItems)&&Array.isArray(doc.ingredients)&&Array.isArray(doc.recipes);

/* ---------- catalog definitions (migration stage 2): ingredient and menu item ----------
   Same record shapes as js/08 pcSaveIngredient / pcSaveMenuItem and js/45 deleteMenu, with these owner decisions:
   - an existing code never changes (Sepidz code and the key of history); a new ingredient takes the next number of the
     numeric series; a new menu item needs its Sepidz code unless settings.requireMenuSalesCode is false (owner only)
   - names are unique after normalisation (ی/ک, spaces, ZWNJ); the stock (recipe) unit of an existing item is locked
   - the price of an existing menu item changes only through «تغییر قیمت» (changePrice)
   - an inactive menu item cannot be shown on the site; an item with sales or recipe versions is deactivated, not deleted */
const NORM=s=>S(s).normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[‌‎‏]/g,' ').replace(/\s+/g,' ').toLowerCase();
const ITEM_TYPES={MENU_INGREDIENT:'ماده اولیه منو',MENU_CONSUMABLE:'ملزومات مستقیم منو',OPERATIONAL_CONSUMABLE:'مصرفی عملیاتی',GENERAL_INVENTORY:'کالای عمومی / قطعه',NON_STOCK:'خدمت / هزینه غیرموجودی'};
const DRIVERS={GUESTS:'تعداد مهمان',CHECKS:'تعداد فاکتور',OPEN_DAYS:'روز کاری',SHIFTS:'تعداد شیفت',WASH_CYCLES:'دفعات شست‌وشو'};
const UNITS_DEFAULT=['بسته','عدد','لیتر','کیلوگرم','گرم'];
/* ---------- unit list (pricing.lists.units) ----------
   The names offered for base, purchase and other units of every item. Units already used by an item are always listed
   (even if not in the list yet) and cannot be removed; the standard kinds (گرم/کیلوگرم، میلی‌لیتر/لیتر) convert by themselves. */
function unitUsage(doc){const n=new Map,add=u=>{u=S(u);if(u)n.set(u,(n.get(u)||0)+1)};
 for(const i of A(doc?.ingredients)){add(i.recipeUnit);if(S(i.purchaseUnit)!==S(i.recipeUnit))add(i.purchaseUnit);for(const u of A(i.countingUnits))add(u?.name)}
 for(const x of A(doc?.preparedItems))add(x.countUnit);return n}
function unitList(doc){const base=A(doc?.lists?.units).length?A(doc.lists.units).map(S).filter(Boolean):[...UNITS_DEFAULT],out=[];
 for(const u of [...base,...unitUsage(doc).keys()])if(!out.some(x=>NORM(x)===NORM(u)))out.push(u);return out}
function saveUnitList(doc,ctx,{units}){const used=unitUsage(doc),out=[];
 for(const u0 of A(units)){const u=S(u0).replace(/\s+/g,' ');if(!u)continue;if(u.length>40)throw Error(`نام واحد «${u.slice(0,20)}…» بیش از حد بلند است`);if(!out.some(x=>NORM(x)===NORM(u)))out.push(u)}
 const gone=[...used.keys()].filter(u=>!out.some(x=>NORM(x)===NORM(u)));if(gone.length)throw Error(`این واحدها در اقلام استفاده شده‌اند و حذف نمی‌شوند: ${gone.join('، ')}`);
 if(!out.length)throw Error('دست‌کم یک واحد لازم است');doc.lists=doc.lists&&typeof doc.lists==='object'?doc.lists:{};const before=A(doc.lists.units).slice();
 if(JSON.stringify(before)===JSON.stringify(out))throw Error('تغییری در واحدها نیست');doc.lists.units=out;ctx.auditExtra={before,after:out};return{units:out,added:out.filter(u=>!before.includes(u)),removed:before.filter(u=>!out.includes(u))}}

function duplicateNames(doc){const by=new Map;for(const i of A(doc.ingredients)){const k=NORM(i.name);if(!k)continue;const l=by.get(k)||[];l.push(i.id);by.set(k,l)}return new Map([...by].filter(([,l])=>l.length>1))}
function nextIngredientCode(doc){let m=0;for(const c0 of [...A(doc.ingredients).map(i=>i.code),...A(doc.settings?.retiredIngredientCodes)]){const c=S(c0);if(/^\d+$/.test(c))m=Math.max(m,+c)}return m?String(m+1):pcUid('INGCODE',doc.ingredients)}
const fam=u=>FAM[E().UK(u)]||'';
// active menu items whose current recipe uses the ingredient (shown before deactivating it)
function ingredientUsage(doc,id){const viaPrep=new Set(A(doc.preparedItems).filter(p=>A(p.components).some(c=>c.ingredientId===id)).map(p=>p.id)),ms=new Set(A(doc.recipes).filter(r=>r.ingredientId===id||(r.preparedItemId&&viaPrep.has(r.preparedItemId))).map(r=>r.menuItemId));return A(doc.menuItems).filter(m=>ms.has(m.id)&&m.status!=='غیرفعال')}
/* ---------- catalog clean-up: unused items ----------
   ingredientRefs: where an item is used — recipes of active / inactive menu items, prepared items, recipe versions, and its
   history in inventory (counts, receipts, movements, waste, beverage controls, invoices, opening balances) and purchase
   prices from invoices. cleanupIngredients removes items with no reference at all (the removed rows go into the audit row
   as a backup; zero-only count lines are removed from the counts first, InvWrite.removeZeroCountLines) and archives (inactive + isArchived) items whose only references are inactive menu items or history; an
   item in an active recipe, an active prepared item or with stock on hand (onHand map from InvEngine.positions) is refused. Codes are never reused: removed codes are kept in
   doc.settings.retiredIngredientCodes and nextIngredientCode counts them. */
const INV_HISTORY=['stocktakes','stockReceipts','inventoryMovements','wasteRecords','wasteShiftDeclarations','consumptionRecords','beverageDailyControls','purchaseInvoices','openingBalances','salesPeriods'];
// a record refers to the item through its own fields; its revision / recalculation history (removed lines) does not count
const NO_HIST=(k,v)=>k==='revisionHistory'||k==='varianceRecalcHistory'?undefined:v;
/* opening-only (allowOpening, owner deleting one item): an item whose only trace is a line of the opening count (START /
   isOpeningBaseline) — no recipe, prepared item, receipt, movement, waste, sale or later count — is a duplicate or a
   mistake; its opening line goes with it (kept in the count's revisionHistory) and its opening stock does not block. */
const isOpeningCount=s=>s?.isOpeningBaseline===true||s?.baselineBoundary==='START';
function ingredientRefs(doc,inv,id,{allowOpening=false}={}){const hit=x=>JSON.stringify(x,NO_HIST).includes('"'+id+'"'),menus=new Map(A(doc.menuItems).map(m=>[m.id,m])),prepIds=new Set(A(doc.preparedItems).filter(p=>A(p.components).some(c=>c.ingredientId===id)).map(p=>p.id));
 const recipeMenus=[...new Set(A(doc.recipes).filter(r=>r.ingredientId===id||(r.preparedItemId&&prepIds.has(r.preparedItemId))).map(r=>r.menuItemId))].map(k=>menus.get(k)).filter(Boolean);
 // a count where the item was only ever recorded as 0 (counted and not there) is not history: such lines go with the item
 const stLines=A(inv?.stocktakes).flatMap(s=>A(s.lines).filter(l=>l.ingredientId===id)),zeroOnly=stLines.length>0&&stLines.every(l=>Number(l.actual)===0&&!A(l.preparedContributions).length);
 const stAll=A(inv?.stocktakes).filter(s=>A(s.lines).some(l=>l.ingredientId===id)),openingOnly=!zeroOnly&&stAll.length>0&&stAll.every(isOpeningCount)&&stLines.every(l=>!A(l.preparedContributions).length);
 const history={};for(const k of INV_HISTORY){if(k==='stocktakes'&&(zeroOnly||(allowOpening&&openingOnly)))continue;const n=A(inv?.[k]).filter(hit).length;if(n)history[k]=n}const zeroCounts=zeroOnly?stLines.length:0,openingLines=openingOnly?stLines.length:0,openingQty=openingOnly?stLines.reduce((a,l)=>a+Number(l.actual||0),0):0;const ver=A(doc.recipeVersions).filter(hit).length,inv$=A(doc.ingredientPriceHistory).filter(h=>h.ingredientId===id&&S(h.source)==='supplierInvoice').length;
 const prepared=A(doc.preparedItems).filter(p=>prepIds.has(p.id)),activePrep=prepared.filter(p=>p.status!=='غیرفعال'&&!p.isArchived);
 return{zeroCounts,openingOnly,openingLines,openingQty,activeMenus:recipeMenus.filter(m=>m.status!=='غیرفعال'),inactiveMenus:recipeMenus.filter(m=>m.status==='غیرفعال'),prepared,activePrep,recipeVersions:ver,invoicePrices:inv$,history,hasHistory:Object.keys(history).length>0||ver>0||inv$>0}}
function cleanupPlan(doc,inv,id,{onHand,allowOpening=false}={}){const r=ingredientRefs(doc,inv,id,{allowOpening}),q=onHand?Number(onHand.get(id))||0:0;r.onHand=q;const fromOpening=allowOpening&&r.openingOnly&&!r.hasHistory&&!r.inactiveMenus.length&&!r.prepared.length;r.withOpening=fromOpening;if(r.activeMenus.length||r.activePrep.length||(Math.abs(q)>1e-6&&!fromOpening))return{id,action:'keep',refs:r};return{id,action:r.inactiveMenus.length||r.prepared.length||r.hasHistory?'archive':'delete',refs:r}}
/* merge suggestions in the clean-up (owner request 1405/09/10): an item that is a clean-up candidate (no active recipe or
   prepared item; it may still have stock, which blocks the clean-up) and is probably the same material as another active
   item of the same group and unit family: the same name without spaces, a near typo of it, or a name of two or more words
   that all appear (allowing a one-letter slip) in the other name with at most two more words («موزارلا توپی» → «پنیر
   موزارلا توپی», «کره تکنفره» → «کره یکنفره صبحانه پرسنل»). A one-word name or a different second word (flavours,
   sizes) is not suggested. Merging moves its stock and history to the other item instead of archiving it. */
const mgTok=s=>NORM(s).replace(/(\d)\s*\*\s*(\d)/g,'$1x$2').replace(/[()\-_/.,،+:*]/g,' ').split(' ').filter(Boolean);
const lev=(a,b)=>{if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return m||n;let pr=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const cur=[i];for(let j=1;j<=n;j++)cur[j]=Math.min(pr[j]+1,cur[j-1]+1,pr[j-1]+(a[i-1]===b[j-1]?0:1));pr=cur}return pr[n]};
const unitFam=u=>({kg:'w',g:'w',l:'v',ml:'v'})[E().UK(u)]||E().UK(u);
function mergeScore(a,b){const ta=mgTok(a),tb=mgTok(b),num=t=>t.filter(w=>/\d/.test(w)).sort().join('|');if(!ta.length||!tb.length||num(ta)!==num(tb))return 0;const na=ta.join(''),nb=tb.join('');if(na===nb)return 3;
 if(Math.min(na.length,nb.length)>=5&&(lev(na,nb)<=1||1-lev(na,nb)/Math.max(na.length,nb.length)>=0.9))return 2.5;
 let [x,y]=[ta,tb];if(x.length>y.length)[x,y]=[y,x];if(x.length<2||y.length-x.length>2)return 0;
 const near=(w,v)=>w===v||(!/\d/.test(w)&&w.length>=4&&v.length>=4&&lev(w,v)<=1);for(let k=0;k+x.length<=y.length;k++)if(x.every((w,j)=>near(w,y[k+j])))return 2;return 0}
function mergeSuggestions(doc,inv,{onHand,limit=3}={}){const all=A(doc.ingredients).filter(i=>i&&!i.isArchived),act=all.filter(i=>i.status!=='غیرفعال');
 const uses=new Map;for(const r of A(doc.recipes))if(r.ingredientId)uses.set(r.ingredientId,(uses.get(r.ingredientId)||0)+1);
 const out=[];for(const x of all){const pl=cleanupPlan(doc,inv,x.id,{onHand});if(pl.action==='keep'&&(pl.refs.activeMenus.length||pl.refs.activePrep.length))continue;
  const m=act.filter(y=>y.id!==x.id&&S(y.category)===S(x.category)&&unitFam(y.recipeUnit)===unitFam(x.recipeUnit)).map(y=>({id:y.id,name:S(y.name),code:S(y.code),unit:S(y.recipeUnit),recipes:uses.get(y.id)||0,score:mergeScore(x.name,y.name)})).filter(y=>y.score>0).sort((a,b)=>b.score-a.score||b.recipes-a.recipes||a.name.localeCompare(b.name,'fa')).slice(0,limit);
  if(m.length)out.push({id:x.id,name:S(x.name),code:S(x.code),unit:S(x.recipeUnit),category:S(x.category),action:pl.action,onHand:Number(pl.refs.onHand)||0,recipes:uses.get(x.id)||0,matches:m})}
 // a pair where both items are candidates shows once: on the row of the item to merge away (fewer recipes, then less stock)
 const by=new Map(out.map(r=>[r.id,r])),drop=new Set;for(const r of out){if(r.matches.length!==1||drop.has(r.id))continue;const o=by.get(r.matches[0].id);if(!o||o.matches.length!==1||o.matches[0].id!==r.id||drop.has(o.id))continue;
  const keepRow=o.recipes<r.recipes||(o.recipes===r.recipes&&(Math.abs(o.onHand)<Math.abs(r.onHand)||(Math.abs(o.onHand)===Math.abs(r.onHand)&&o.name.localeCompare(r.name,'fa')<0)))?o:r;drop.add(keepRow===o?r.id:o.id)}
 for(let k=out.length-1;k>=0;k--)if(drop.has(out[k].id))out.splice(k,1);
 return out.sort((a,b)=>(Math.abs(b.onHand)>1e-6)-(Math.abs(a.onHand)>1e-6)||b.matches[0].score-a.matches[0].score||a.name.localeCompare(b.name,'fa'))}
function cleanupIngredients(doc,ctx,{ids,inv,onHand,allowOpening=false}){const list=A(doc.ingredients),out={deleted:[],archived:[],kept:[]};doc.settings=doc.settings||{};
 for(const id of A(ids)){const i=list.find(x=>x.id===id);if(!i)continue;const p=cleanupPlan(doc,inv,id,{onHand,allowOpening});
  if(p.action==='keep'){out.kept.push(i.code);continue}
  if(p.action==='archive'){Object.assign(i,{status:'غیرفعال',isArchived:true,archivedAt:ctx.at,archivedBy:ctx.actor,archiveReason:'پاک‌سازی کاتالوگ: فقط در آیتم غیرفعال یا دارای سابقه'});out.archived.push(i.code);continue}
  doc.ingredients=A(doc.ingredients).filter(x=>x.id!==id);doc.recipes=A(doc.recipes).filter(r=>r.ingredientId!==id);doc.settings.retiredIngredientCodes=[...new Set([...A(doc.settings.retiredIngredientCodes),S(i.code)])].filter(Boolean);out.deleted.push(JSON.parse(JSON.stringify(i)))}
 ctx.auditExtra={deleted:out.deleted,archivedCodes:out.archived,keptCodes:out.kept};return out}
/* BL-138 taking one item out of the catalog («خارج کردن قلم», owner request 1405/09/14). Three destinations:
   'none' = the clean-up rule (delete without history, archive with it); 'petty' = the item stays active as «خدمت / هزینه
   غیرموجودی» (NON_STOCK): no stock, no recipe, offered in the petty-cash form without the stock warning; 'asset' = archived
   with the id of the asset made from it (asset written first, in the assets module). Blockers the form resolves first:
   active menu recipes (removeRecipes: a new recipe version without the item, effective today; a recipe of this item alone is
   refused), stock (written off with a separate inventory save before this one; negative stock = fix the counts). An active
   prepared item that uses it blocks. */
function retirePlan(doc,inv,id,{onHand,dest='none',removeRecipes=false,allowOpening=false}={}){const i=A(doc.ingredients).find(x=>x.id===id);if(!i)throw Error('قلم پیدا نشد');
 const p=cleanupPlan(doc,inv,id,{onHand,allowOpening}),r=p.refs,direct=r.activeMenus.filter(m=>recipeLines(doc,m.id).some(l=>l.ingredientId===id)),alone=direct.filter(m=>recipeLines(doc,m.id).every(l=>l.ingredientId===id)),q=Number(r.onHand)||0,block=[];
 if(r.activePrep.length)block.push('در قلم آماده‌سازی فعال: '+r.activePrep.map(x=>x.name).join('، ')+' (اول آن را اصلاح کنید)');
 if(alone.length)block.push('رسپی '+alone.map(m=>'«'+m.name+'»').join('، ')+' فقط همین قلم را دارد (اول رسپی را اصلاح کنید)');
 else if(direct.length&&!removeRecipes)block.push('در رسپی '+direct.length+' آیتم فعال');
 if(Math.abs(q)>1e-6&&!(r.withOpening&&dest==='none'))block.push(q<0?'موجودی منفی ('+(+q.toFixed(3))+'؛ شمارش‌ها را اصلاح کنید)':'موجودی '+(+q.toFixed(3))+' (اول صفر شود)');
 const action=dest==='petty'?'petty':dest==='asset'||direct.length||p.action==='archive'||i.isArchived?'archive':'delete';
 return{id,name:S(i.name),code:S(i.code),dest,action,block,direct:direct.map(m=>({id:m.id,name:S(m.name)})),onHand:q,refs:r}}
function removeFromRecipes(doc,ctx,{id,menuIds,note}){const i=A(doc.ingredients).find(x=>x.id===id);if(!i)throw Error('قلم پیدا نشد');const out=[];
 for(const mid of A(menuIds)){const m=A(doc.menuItems).find(x=>x.id===mid),cur=recipeLines(doc,mid);if(!m||!cur.some(r=>r.ingredientId===id))continue;const rest=cur.filter(r=>r.ingredientId!==id);if(!rest.length)throw Error(`رسپی «${m.name}» فقط همین قلم را دارد؛ اول رسپی آن را اصلاح کنید`);
  saveRecipe(doc,{...ctx},{menuId:mid,lines:rest.map(r=>({ingredientId:r.ingredientId,preparedItemId:r.preparedItemId,quantity:r.quantity,notes:r.notes,entryUnit:r.entryUnit,entryQuantity:r.entryQuantity})),note:S(note)||`حذف «${i.name}» از رسپی`});out.push({id:mid,name:S(m.name)})}
 return out}
function retireIngredient(doc,ctx,{id,inv,onHand,dest='none',removeRecipes=false,reason='',assetId='',allowOpening=false}){reason=S(reason);if(!reason)throw Error('علت خارج کردن قلم لازم است');if(!['none','petty','asset'].includes(dest))throw Error('مقصد نامعتبر است');if(dest==='asset'&&!S(assetId))throw Error('دارایی ساخته نشده است');
 const pl=retirePlan(doc,inv,id,{onHand,dest,removeRecipes,allowOpening});if(pl.block.length)throw Error(`«${pl.name}»: `+pl.block.join('؛ '));
 const i=A(doc.ingredients).find(x=>x.id===id),before=clone(i),menus=pl.direct.length?removeFromRecipes(doc,ctx,{id,menuIds:pl.direct.map(m=>m.id),note:`خارج کردن «${i.name}»: ${reason}`}):[];
 const stamp={retiredTo:dest,retiredAt:ctx.at,retiredBy:ctx.actor,retireReason:reason,...(dest==='asset'?{assetId:S(assetId)}:{})};let deleted=null;
 if(pl.action==='petty')Object.assign(i,{itemType:'NON_STOCK',recipeCapable:false,inventoryTracked:false,status:'فعال',typeBefore:S(before.itemType),...stamp,updatedAt:ctx.at});
 else if(pl.action==='archive')Object.assign(i,{status:'غیرفعال',isArchived:true,archivedAt:ctx.at,archivedBy:ctx.actor,archiveReason:(dest==='asset'?'انتقال به دارایی‌ها: ':'')+reason,...stamp});
 else{deleted=clone(i);doc.settings=doc.settings||{};doc.ingredients=A(doc.ingredients).filter(x=>x.id!==id);doc.recipes=A(doc.recipes).filter(r=>r.ingredientId!==id);doc.settings.retiredIngredientCodes=[...new Set([...A(doc.settings.retiredIngredientCodes),S(i.code)])].filter(Boolean)}
 ctx.auditExtra={entityId:id,before,dest,reason,menus:menus.map(m=>m.id),...(deleted?{deleted:[deleted]}:{}),...(dest==='asset'?{assetId:S(assetId)}:{})};
 return{id,code:pl.code,name:pl.name,dest,action:pl.action,menus}}
/* restore an archived catalog item (owner request 1405/09/11): back to active and in the lists, code and history as they were.
   A merged item (mergedInto) is refused: its stock, recipes and prepared items now live in the kept item. A name taken by
   another active item is refused too. The archive stamp moves into archiveHistory so the record shows both steps. */
function restoreIngredient(doc,ctx,{id}){const i=A(doc.ingredients).find(x=>x.id===id);if(!i)throw Error('قلم پیدا نشد');if(!i.isArchived)throw Error(`«${i.name}» آرشیو نیست`);
 if(i.mergedInto){const t=A(doc.ingredients).find(x=>x.id===i.mergedInto);throw Error(`«${i.name}» در «${t?.name||i.mergedInto}» ادغام شده؛ موجودی و رسپی‌هایش آنجاست و برنمی‌گردد`)}
 const dup=A(doc.ingredients).find(x=>x.id!==id&&!x.isArchived&&NORM(x.name)===NORM(i.name));if(dup)throw Error(`نام «${i.name}» برای قلم فعال دیگری (${dup.code||dup.id}) ثبت است`);
 const before=clone(i);i.archiveHistory=[...A(i.archiveHistory),{archivedAt:i.archivedAt||'',archivedBy:i.archivedBy||'',reason:i.archiveReason||'',restoredAt:ctx.at,restoredBy:ctx.actor}];
 for(const k of ['isArchived','archivedAt','archivedBy','archiveReason'])delete i[k];Object.assign(i,{status:'فعال',updatedAt:ctx.at,updatedBy:ctx.actor});
 ctx.auditExtra={entityId:id,before};return{id,code:i.code,name:i.name}}
/* ---------- item merge («ادغام اقلام», decided 1405/08/27) ----------
   Two catalog items that are the same material (two brands, a typo, two pack sizes) become one: the kept item keeps its
   id and code (and may get a general name); each merged item's current recipe lines and prepared-item components point
   to the kept item (quantity × unit factor, lines of the same recipe added up, a recipe version dated today), the item
   is archived (inactive + isArchived + mergedInto) and listed in the kept item's mergedFrom. Past recipe versions,
   purchases, counts and movements keep the old id. The on-hand moves first (InvWrite.mergeStock, inventory save).
   Unit factor: 1 between equal units, kg↔g and l↔ml automatic; otherwise the manager gives «1 merged unit = f kept units». */
const MUF={kg:['mass',1000],g:['mass',1],l:['vol',1000],ml:['vol',1]};
function mergeFactor(from,to){const a=E().UK(from?.recipeUnit),b=E().UK(to?.recipeUnit);if(a===b)return 1;const x=MUF[a],y=MUF[b];return x&&y&&x[0]===y[0]?x[1]/y[1]:null}
function mergePlan(doc,{toId,fromIds,factors={}}){const ing=new Map(A(doc.ingredients).map(i=>[i.id,i])),to=ing.get(toId),errors=[];if(!to)return{to:null,rows:[],errors:['قلم ماندنی پیدا نشد']};
 if(to.isArchived||to.status==='غیرفعال')errors.push(`قلم ماندنی «${to.name}» غیرفعال یا آرشیو است؛ اول فعالش کنید`);
 const menus=new Map(A(doc.menuItems).map(m=>[m.id,m])),rows=[];
 for(const id of [...new Set(A(fromIds))].filter(x=>x!==toId)){const i=ing.get(id);if(!i){errors.push('قلم پیدا نشد: '+id);continue}if(i.isArchived){errors.push(`«${i.name}» قبلاً آرشیو شده است`);continue}
  const auto=mergeFactor(i,to),given=N(factors[id]),factor=auto!==null?auto:given>0?given:null;
  const recs=A(doc.recipes).filter(r=>r.ingredientId===id),ms=[...new Set(recs.map(r=>r.menuItemId))].map(k=>menus.get(k)).filter(Boolean);
  const preps=A(doc.preparedItems).filter(p=>A(p.components).some(c=>c.ingredientId===id));
  if(recs.length&&!recipeCapable(to))errors.push(`«${i.name}» در رسپی است ولی نوع قلم ماندنی «${to.name}» در رسپی نمی‌آید`);
  rows.push({id,item:i,auto,factor,needFactor:auto===null,menus:ms,prepared:preps})}
 if(!rows.length)errors.push('دست‌کم یک قلم دیگر برای ادغام انتخاب کنید');
 for(const r of rows)if(r.factor===null)errors.push(`واحد «${r.item.name}» (${r.item.recipeUnit||'—'}) با «${to.name}» (${to.recipeUnit||'—'}) فرق دارد؛ بنویسید هر ۱ ${r.item.recipeUnit||'واحد'} چند ${to.recipeUnit||'واحد'} است`);
 return{to,rows,errors,price:mergePrice(doc,to,rows)}}
/* the kept item's price after a merge (owner rule 1405/09/03, BL-071): when the last purchase prices differ, the higher one.
   Compared per base unit of the kept item, before preparation loss: unit cost × (1 − loss) of each item ÷ its unit factor.
   If a merged item is dearer, the kept item gets that price for its own purchase unit (× its pack size). */
function mergePrice(doc,to,rows){const raw=i=>{const c=unitCost(i,doc);return Number.isFinite(c.v)?c.v*(1-(Number(i.wastePercent)||0)/100):null};
 const cur=raw(to),cand=[{id:to.id,name:to.name,per:cur,date:S(to.lastPurchaseDate),kept:true},...rows.filter(r=>r.factor>0).map(r=>{const v=raw(r.item);return{id:r.id,name:r.item.name,per:v===null?null:v/r.factor,date:S(r.item.lastPurchaseDate)}})].filter(c=>c.per!==null&&c.per>0);
 if(!cand.length)return{current:cur,best:null,change:false,rows:[]};const best=cand.reduce((a,b)=>b.per>a.per+1e-9?b:a);const pk=Z(to.packageQuantity);
 return{current:cur,best,rows:cand,change:!best.kept&&pk>0,newPrice:!best.kept&&pk>0?Math.round(best.per*pk):null}}
function mergeIngredients(doc,ctx,{toId,fromIds,factors={},newName='',note=''}){const p=mergePlan(doc,{toId,fromIds,factors});if(p.errors.length)throw Error(p.errors[0]);const to=p.to,today=E().CAL.today,fromSet=new Set(p.rows.map(r=>r.id));
 const nn=S(newName);if(nn&&nn!==S(to.name)){const k=NORM(nn),dup=A(doc.ingredients).find(i=>i.id!==to.id&&!fromSet.has(i.id)&&!i.isArchived&&NORM(i.name)===k);if(dup)throw Error(`نام «${nn}» برای قلم دیگری (${dup.code||dup.id}) ثبت است`)}
 const before={to:clone(to),from:p.rows.map(r=>clone(r.item))},fac=new Map(p.rows.map(r=>[r.id,r.factor])),why=`ادغام ${p.rows.map(r=>'«'+r.item.name+'»').join('، ')} در «${nn||to.name}»`+(S(note)?' — '+S(note):'');
 // recipes: every menu item whose current recipe uses a merged item (active or not), one new version each
 const menuIds=[...new Set(A(doc.recipes).filter(r=>fromSet.has(r.ingredientId)).map(r=>r.menuItemId))],recipes=[];
 for(const mid of menuIds){const lines=[],byIng=new Map;for(const r of recipeLines(doc,mid)){if(r.preparedItemId){lines.push({preparedItemId:r.preparedItemId,quantity:r.quantity,notes:r.notes||''});continue}
   const moved=fromSet.has(r.ingredientId),ingId=moved?to.id:r.ingredientId,q=moved?Z(r.quantity)*fac.get(r.ingredientId):Z(r.quantity);
   if(byIng.has(ingId)){const o=byIng.get(ingId);o.quantity=Math.round((Z(o.quantity)+q)*1e6)/1e6;delete o.entryUnit;delete o.entryQuantity;if(S(r.notes)&&!S(o.notes).includes(S(r.notes)))o.notes=[S(o.notes),S(r.notes)].filter(Boolean).join(' · ');continue}
   const o={ingredientId:ingId,quantity:Math.round(q*1e6)/1e6,notes:r.notes||''};if(!moved&&r.entryUnit){o.entryUnit=r.entryUnit;o.entryQuantity=r.entryQuantity}byIng.set(ingId,o);lines.push(o)}
  const m=A(doc.menuItems).find(x=>x.id===mid);try{saveRecipe(doc,ctx,{menuId:mid,lines,effectiveFrom:today,note:why})}catch(e){throw Error(`رسپی «${m?.name||mid}»: ${e.message}`)}recipes.push(m?.name||mid)}
 // prepared items: same family unit stays as is; a component in the merged item's own unit is converted by the factor
 const prepared=[];for(const pi of A(doc.preparedItems)){let hit=false;const pb=clone(pi);for(const c of A(pi.components)){if(!fromSet.has(c.ingredientId))continue;const from=p.rows.find(r=>r.id===c.ingredientId).item,f=fac.get(c.ingredientId),cu=S(c.unit)||S(from.recipeUnit);
   const sameFam=E().UK(cu)===E().UK(to.recipeUnit)||(MUF[E().UK(cu)]&&MUF[E().UK(to.recipeUnit)]&&MUF[E().UK(cu)][0]===MUF[E().UK(to.recipeUnit)][0]);
   if(!sameFam){if(E().UK(cu)!==E().UK(from.recipeUnit))throw Error(`قلم آماده «${pi.name}»: واحد «${cu}» برای «${to.name}» قابل تبدیل نیست؛ اول جزء را اصلاح کنید`);c.quantity=Math.round(Z(c.quantity)*f*1e6)/1e6;c.unit=to.recipeUnit}
   c.ingredientId=to.id;hit=true}
  if(hit){pi.version=(Number(pi.version)||0)+1;pi.updatedAt=ctx.at;pi.updatedBy=ctx.actor;recordPrepVersion(doc,ctx,pi,pb,{effectiveFrom:today,note:why,source:'merge'});prepared.push(pi.name)}}
 // the merged items: archived with a pointer; the kept item lists them and may get the general name
 for(const r of p.rows){Object.assign(r.item,{status:'غیرفعال',isArchived:true,archivedAt:ctx.at,archivedBy:ctx.actor,archiveReason:`ادغام در «${nn||to.name}» (${to.code||to.id})`,mergedInto:to.id,mergedAt:ctx.at,updatedAt:ctx.at})}
 to.mergedFrom=[...A(to.mergedFrom),...p.rows.map(r=>({id:r.id,code:r.item.code||'',name:before.from.find(x=>x.id===r.id).name,factor:r.factor,at:ctx.at,by:ctx.actor}))];
 const renamed=nn&&nn!==S(to.name)?{from:to.name,to:nn}:null;if(renamed)to.name=nn;to.updatedAt=ctx.at;
 // the higher last purchase price (mergePrice); recorded in the price history with source «merge»
 let price=null;if(p.price.change){const old=Z(to.lastPurchasePriceToman);price={from:old,to:p.price.newPrice,of:p.price.best.name};
  Object.assign(to,{lastPurchasePriceToman:price.to,latestPriceToman:price.to,lastPurchaseDate:today,lastPurchaseSource:'merge',lastPurchaseInvoiceId:''});
  doc.ingredientPriceHistory=A(doc.ingredientPriceHistory);doc.ingredientPriceHistory.push({id:pcUid('IPH',doc.ingredientPriceHistory),ingredientId:to.id,date:today,priceToman:price.to,source:'merge',mergedFromId:p.price.best.id,purchaseUnit:to.purchaseUnit,recipeUnit:to.recipeUnit,packageQuantity:Z(to.packageQuantity),createdAt:ctx.at,createdBy:ctx.actor,notes:why})}
 ctx.auditExtra={entityId:to.id,before,recipes,prepared,renamed,price,factors:Object.fromEntries(fac),note:S(note)};
 return{to:to.name,merged:p.rows.map(r=>r.item.name),recipes,prepared,renamed,price}}
/* where a merged (archived) item now lives: the kept item at the end of the mergedInto chain, and the unit factor
   (1 merged unit = factor kept units, from the kept item's mergedFrom). null when the item was not merged. */
function mergedTarget(doc,id){const ing=new Map(A(doc?.ingredients).map(i=>[i.id,i]));let cur=ing.get(id),f=1,seen=new Set;if(!cur||!S(cur.mergedInto))return null;
 while(cur&&S(cur.mergedInto)&&!seen.has(cur.id)){seen.add(cur.id);const nx=ing.get(cur.mergedInto);if(!nx)return null;const m=A(nx.mergedFrom).filter(x=>x.id===cur.id).pop();f*=Z(m?.factor)||1;cur=nx}
 return cur?{item:cur,factor:f}:null}
/* ---------- item types and the standard catalog structure (decided 1405/08/20) ----------
   The five types are behaviours (recipe, inventory, operational consumption, stock only, no stock) and stay fixed; their
   names are editable (pricing.lists.itemTypeLabels). Every group has a default type for new items
   (pricing.lists.ingredientGroupTypes {group: TYPE}). CATALOG_STD = the proposed 16 groups; classifyItem() suggests a group and
   type from an item's name and current group; applyCatalogStructure() applies the reviewed rows once (audit keeps the
   previous group / type of every item). */
const TYPE_STD={MENU_INGREDIENT:'مادهٔ اولیهٔ غذا و نوشیدنی',MENU_CONSUMABLE:'بسته‌بندی و یکبارمصرف سرو',OPERATIONAL_CONSUMABLE:'مصرفی عملیاتی',GENERAL_INVENTORY:'کالای عمومی و تجهیزات کوچک',NON_STOCK:'خدمت و هزینه'};
const typeLabels=doc=>({...ITEM_TYPES,...(doc?.lists?.itemTypeLabels&&typeof doc.lists.itemTypeLabels==='object'?doc.lists.itemTypeLabels:{})});
const groupType=(doc,g)=>{const t=doc?.lists?.ingredientGroupTypes?.[S(g)];return ITEM_TYPES[t]?t:''};
const CATALOG_STD=[['گوشت، مرغ و دریایی','MENU_INGREDIENT'],['لبنیات و تخم‌مرغ','MENU_INGREDIENT'],['نان و خمیر','MENU_INGREDIENT'],['میوه و سبزی تازه','MENU_INGREDIENT'],['غلات، حبوبات و خشکبار','MENU_INGREDIENT'],['سس، چاشنی و ادویه','MENU_INGREDIENT'],['روغن','MENU_INGREDIENT'],['کنسرو، ترشی و غذای نیمه‌آماده','MENU_INGREDIENT'],['نوشیدنی آماده','MENU_INGREDIENT'],['مواد بار و قهوه','MENU_INGREDIENT'],['شیرینی و دسر آماده','MENU_INGREDIENT'],['قلیان','MENU_INGREDIENT'],['بسته‌بندی و یکبارمصرف','MENU_CONSUMABLE'],['ظروف و تجهیزات','GENERAL_INVENTORY'],['شوینده و بهداشتی','OPERATIONAL_CONSUMABLE'],['عمومی، اداری و خدمات','GENERAL_INVENTORY']];
const G=Object.fromEntries(CATALOG_STD.map(([g],i)=>[i,g]));
// name rules, first match wins: [regex, group index, type or '' (= group default)]. Food rules run first for items now in a
// food group, non-food rules first for items in a non-food group (old groups بهداشتی، ظروف، غیره، سایر).
const W=s=>new RegExp('(^|[ (])('+s+')($|[ )])');
const NONFOOD_RULES=[
 [/کرایه|هزینه ارسال|متفرقه\(|خدمات چاپ/,15,'NON_STOCK'],
 [/تنباکو|زغال|ذغال|فویل|لبی قلیون|شلنگ یکبارمصرف قلیان/,11,''],[/قلیان|قلیون|هوکر|سری سیلیکونی/,11,'GENERAL_INVENTORY'],
 [/یکبار ?مصرف|جعبه|ظرف (هات|مایکرو|ماکرو|سالاد|سس|بیرون|فوم|\d)|ظرف مایکروویو|ظرف ماکروویو|ظرف بزرگ شیرینی|نی سایز|نی مک|لیوان (دوجداره|شیک|استارکاپ|سه ?گوش|کاغذی)|در حبابی|پاکت|بطری|سینگل|کیسه فریزر|کیسه دسته|سلفون|محافظ غذا|نایلکس|لیبل|بیرونبر|زیربشقابی|کاغذ (روغنی|مومی)|طلق|قیف|سیخ چوبی|چوب گارنیش|ماکرو ?\d/,12,''],
 [/تی ?شرت|تیشرت|خودکار|دفتر|رول کاغذ|کارت ویزیت|دمپایی|پتو|تشک|پکیج خواب|جاکفشی|قفل|نوار برق|دو ?شاخه|محافظ برق|باتری|فندک|اسپری گاز|باکس|برچسب|تابلو|قوطی \d|ضد ?زنگ|کاور شمعی|روغن سوخته|دینام|جاشلنگی|عود/,15,''],
 [W('مش|قلمو'),15,''],
 [/دستمال|مایع (دستشویی|ظرفشویی|شیشه|ضد|سفید|لباسشویی|ماشین)|اسکاچ|سیم ظرفشویی|کیسه زباله|دستکش|جرم ?گیر|شوینده|پودر (لباسشویی|ماشین)|دامستوس|الکل|ضد ?عفونی|گند ?زدا|کلاه یکبار|شیشه ?شور|کهنه|حشره|مالاتیون|پشه|وایتکس|شامپو فرش|تمیزکننده|سفید ?کننده|پارچه تنظیف|چاه ?باز ?کن|چنته|ابر استیل/,14,''],
 [/جارو|سطل زباله|زمین ?شو|فرچه|یدک|سمپاش|دسته طی|طی حوله|تی نخی|تی چرخشی/,14,'GENERAL_INVENTORY'],[W('سم'),14,''],
 [/کارد|چنگال|قاشق|انبر|دیس|پیش ?دستی|ملامین|قالب (?!ی)|^قالب|وارمر|لیوان شیشه|پمپ سس|سینی|کاتر|ظرف \d/,13,'']];
const FOOD_RULES=[
 [/تنباکو|زغال|ذغال/,11,''],
 [/سیروپ|قهوه|اسپرسو|دم ?نوش|چای (?!دوغزال)|^چای|ماچا|هات ?چاکلت|وایت چاکلت|ثعلب|مونین|تاپینگ|تخم شربتی|خاکشیر|سکنجبین|بهار ?نارنج|گل گاوزبان|به لیمو|غنچه گل|گل (خوراکی|بابونه|پنیرک)|نبات|عرق |گلاب|اسانس|باوارین|بریلو|فوندانت|ورق طلا|کربن|سورل|فیسالیس/,9,''],[W('یخ'),9,''],
 [/کیک|باقلوا|پاناکوتا|رد ولوت|چیز ?کیک|تارت|شیرینی|بیسکو?ئ?یت|ساقه طلایی|توئیست|شکلات|کروسان|دسر|بستنی|ماکارون(?!ی)|کوکی|براونی|تیرامیسو|نوتلا|لوتوس|کرم بروله|میلفوی|پای سیب|کرامبل|ترافل|پتی ?بور|چری تن/,10,''],
 [/کوکا ?کولا|کوکاکولا|فانتا|اسپرایت|نوشابه|آب ?معدنی|ماء ?الشعیر|ماالشعیر|دوغ|لیموناد|سن ?ایچ|آب (میوه|انار|سیب|آلبالو|گوجه|گاز ?دار|آلوورا)|شربت|سودا|تونیک|دلستر|پیناکولادا/,8,''],
 [/تخم ?مرغ|پنیر|شیر (پرچرب|فرا|خشک|کم|تترا)|^شیر$|خامه|^کره(?! بادام)|کره (حیوانی|کاله|تکنفره|یکنفره|گیاهی)|ماست|کشک|موزارلا|پارمسان|گودا|لبنه|ماسکارپونه/,1,''],
 [/روغن(?! سوخته)(?!ی)/,6,''],
 [/ناگت|نودل|سوپ|کنسرو|ترشی|خیار ?شور|رب (گوجه|انار)|^رب|گوجه پوست|کاپاریس|زیتون|هالوپینو|سیب ?زمینی (کاله|تنوری)|منجمد|سبزی پلویی|پولد بیف|گوشت پیتزا|سوسیس|پپرونی|روست بیف|فلافل|کوکتل|مربا|ارده|پیتزا کباب/,7,''],
 [/مایه ?خمیر|بیکینگ پودر|بهبود ?دهنده|جوش ?شیرین|پودر قند/,4,''],
 [/نان|باگت|لوف|چاپاتا|پیتا|تافتون|خمیر|سیمیت|سنگک|ترتیلا|یوفکا/,2,''],
 [/آرد|ماکارونی|اسپاگتی|پنه|لازانیا|برنج|پرک|بادام|گردو|پسته|فندق|فندوق|کشمش|نارگیل|عدس|نخود|لوبیا|قند|شکر|کاکائو|نشاسته|گلوتن|گلت|اسپرولینا/,4,''],[W('جو'),4,''],
 [/سس|ادویه|نمک|فلفل(?! دلمه)|زردچوبه|دارچین|سماق|اورگانو|آرگانو|پاپریکا|پولبیبر|زعفران|عصاره|سرکه|بالزامیک|ورچستر|سویا|آرومات|تندرایزر|خردل|مایونز|کچاپ|باربیکیو|آبلیمو|عسل|وانیل|جوز|گشنیز|سیاه ?دانه|رزماری|آویشن|پودر (زنجبیل|سیر)|کنجد|گلوکز|رنگ (مایع )?خوراکی|ژلاتین|پکتین/,5,''],[W('هل'),5,''],
 [/گوساله|گوسفند|مرغ|بوقلمون|میگو|ماهی|بیکن|سالامی|ژامبون|کالباس|همبرگر|بیرشینگن|استیک|توپوز|کوهان|ریب آی|راسته|فیله|ران مرغ|قلوه|دنبه|گردن|سر سینه|گوشت|بالا ران|کعب/,0,''],[W('ران'),0,'']];
const NONFOOD_OLD=new Set(['بهداشتی','ظروف','غیره','سایر']);
const OLD_GROUP_FALLBACK={'میوه تره بار':3,'کافه بار و قلیون':9,'بهداشتی':14,'ظروف':13,'غیره':15,'سایر':15};
const NORMn=s=>S(s).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/‌/g,' ').replace(/\s+/g,' ');
function classifyItem(i){const n=NORMn(i.name),old=S(i.category);
 if(old==='میوه تره بار'&&!/ترشی|کاله/.test(n))return{group:G[3],type:'MENU_INGREDIENT',sure:true};
 for(const [re,gi,t] of NONFOOD_OLD.has(old)?[...NONFOOD_RULES,...FOOD_RULES]:[...FOOD_RULES,...NONFOOD_RULES])if(re.test(n))return{group:G[gi],type:t||CATALOG_STD[gi][1],sure:true};
 const gi=OLD_GROUP_FALLBACK[old]??7;return{group:G[gi],type:CATALOG_STD[gi][1],sure:false}}
// the plan: per item the suggestion, adjusted so that an item in a recipe keeps a recipe type and an item with stock history stays tracked
function catalogPlan(doc,inv){const inRecipe=new Set([...A(doc.recipes).map(r=>r.ingredientId),...A(doc.preparedItems).flatMap(p=>A(p.components).map(c=>c.ingredientId))].filter(Boolean)),hist=new Set;
 for(const k of ['stocktakes','stockReceipts','inventoryMovements','wasteRecords'])for(const r of A(inv?.[k])){if(r.ingredientId)hist.add(r.ingredientId);for(const l of A(r.lines))if(l.ingredientId)hist.add(l.ingredientId)}
 return A(doc.ingredients).map(i=>{const c=classifyItem(i);let type=c.type,note='';
  if(inRecipe.has(i.id)&&!['MENU_INGREDIENT','MENU_CONSUMABLE'].includes(type)){type=c.group===G[12]||c.group===G[13]?'MENU_CONSUMABLE':'MENU_INGREDIENT';note='در رسپی است'}
  if(type==='NON_STOCK'&&hist.has(i.id)){type='GENERAL_INVENTORY';note='سابقهٔ انبار دارد'}
  return{id:i.id,code:i.code,name:i.name,status:i.status,archived:!!i.isArchived,fromGroup:S(i.category)||'سایر',fromType:i.itemType||'MENU_INGREDIENT',group:c.group,type,sure:c.sure,note}})}
function applyCatalogStructure(doc,ctx,{rows,typeLabels:labels}){doc.lists=doc.lists&&typeof doc.lists==='object'?doc.lists:{};const byId=new Map(A(doc.ingredients).map(i=>[i.id,i])),before=[];
 for(const r of A(rows)){const i=byId.get(r.id);if(!i)continue;const g=S(r.group),t=ITEM_TYPES[r.type]?r.type:'';if(!g||!t)throw Error(`گروه یا نوع «${i.name}» معتبر نیست`);
  if((S(i.category)||'سایر')===g&&(i.itemType||'MENU_INGREDIENT')===t)continue;before.push({id:i.id,category:i.category,itemType:i.itemType});
  Object.assign(i,{category:g,itemType:t,recipeCapable:['MENU_INGREDIENT','MENU_CONSUMABLE'].includes(t),inventoryTracked:t!=='NON_STOCK',updatedAt:ctx.at})}
 const used=[...new Set(A(doc.ingredients).map(i=>S(i.category)||'سایر'))];doc.lists.ingredientCategories=[...CATALOG_STD.map(([g])=>g),...used.filter(g=>!CATALOG_STD.some(([x])=>x===g))];
 doc.lists.ingredientGroupTypes={...Object.fromEntries(CATALOG_STD),...(doc.lists.ingredientGroupTypes||{})};doc.lists.itemTypeLabels={...TYPE_STD,...(labels||{})};doc.lists.catalogStructureVersion='standard-1';
 ctx.auditExtra={before,count:before.length};return{changed:before.length}}
function saveTypeSettings(doc,ctx,{labels,groupTypes}){doc.lists=doc.lists&&typeof doc.lists==='object'?doc.lists:{};const before={labels:doc.lists.itemTypeLabels||null,groupTypes:doc.lists.ingredientGroupTypes||null};
 const L={};for(const k of Object.keys(ITEM_TYPES)){const v=S(labels?.[k]);if(!v)throw Error('نام هر نوع لازم است');L[k]=v}if(new Set(Object.values(L)).size!==5)throw Error('نام دو نوع یکسان است');
 const GT={};for(const [g,t] of Object.entries(groupTypes||{}))if(S(g)&&ITEM_TYPES[t])GT[S(g)]=t;doc.lists.itemTypeLabels=L;doc.lists.ingredientGroupTypes=GT;ctx.auditExtra={before};return{labels:5,groups:Object.keys(GT).length}}
/* bulk actions on catalog items: status (فعال / غیرفعال) and group of many items in one save; codes and history unchanged */
/* packOne (BL-074): an item whose purchase unit is its base unit gets «هر واحد خرید = ۱» (the new-item form kept 1000 when both units were changed) */
function bulkIngredients(doc,ctx,{ids,status,group,packOne}){const set=new Set(A(ids)),items=A(doc.ingredients).filter(i=>set.has(i.id));if(!items.length)throw Error('قلمی انتخاب نشده است');
 if(status!==undefined&&!['فعال','غیرفعال'].includes(status))throw Error('وضعیت معتبر نیست');const g=group===undefined?undefined:S(group);if(g!==undefined&&!g)throw Error('گروه را انتخاب کنید');
 const before=[];for(const i of items){const b={id:i.id,status:i.status,category:i.category,packageQuantity:i.packageQuantity};let ch=false;if(packOne&&S(i.purchaseUnit)&&E().UK(i.purchaseUnit)===E().UK(i.recipeUnit)&&Z(i.packageQuantity)!==1){i.packageQuantity=1;ch=true}if(status!==undefined&&i.status!==status){i.status=status;ch=true}if(g!==undefined&&S(i.category)!==g){i.category=g;ch=true}if(ch){i.updatedAt=ctx.at;before.push(b)}}
 if(g){doc.lists=doc.lists&&typeof doc.lists==='object'?doc.lists:{};doc.lists.ingredientCategories=A(doc.lists.ingredientCategories);if(!doc.lists.ingredientCategories.includes(g))doc.lists.ingredientCategories.push(g)}
 ctx.auditExtra={before,count:before.length};return{changed:before.length,selected:items.length}}
/* Last purchase price carried from the old data (path RayoData, read only) to items of this catalog that have none (after
   «شروع دوباره انبارداری» cleared them, or never had one). Old item by id, else by code. Old price = its last purchase price,
   else its latest price-history row that is not void; the price is per the OLD purchase unit, so it is moved to the item's
   current purchase unit through the base unit (old price ÷ old pack × new pack); a different base unit is not carried.
   Saved as source 'carry' (cost from the item's own fields; no price-history row, so the history before a fresh start stays
   as it was), the old date kept, the old values in carriedFrom; audit before = the item's price fields. */
function carryPricePlan(doc,old){const oi=A(old?.ingredients),byId=new Map(oi.map(i=>[i.id,i])),byCode=new Map(oi.filter(i=>S(i.code)).map(i=>[S(i.code),i]));
 const hist=new Map;for(const h of A(old?.ingredientPriceHistory)){if(!h||h.isVoided===true||!(Z(h.priceToman)>0))continue;const o=hist.get(h.ingredientId);if(!o||S(h.date)>S(o.date)||(S(h.date)===S(o.date)&&S(h.createdAt)>S(o.createdAt)))hist.set(h.ingredientId,h)}
 return A(doc?.ingredients).filter(i=>i&&!i.isArchived&&!(Z(i.lastPurchasePriceToman)>0)).map(i=>{const o=byId.get(i.id)||byCode.get(S(i.code))||null,base={id:i.id,code:S(i.code),name:S(i.name),active:i.status!=='غیرفعال',purchaseUnit:S(i.purchaseUnit),packageQuantity:Z(i.packageQuantity),recipeUnit:S(i.recipeUnit)};
  if(!o)return{...base,status:'noOld'};const h=hist.get(o.id),own=Z(o.lastPurchasePriceToman)>0;
  const src=own?{price:Z(o.lastPurchasePriceToman),date:S(o.lastPurchaseDate),source:S(o.lastPurchaseSource),purchaseUnit:S(o.purchaseUnit),pack:Z(o.packageQuantity),recipeUnit:S(o.recipeUnit)}:h?{price:Z(h.priceToman),date:S(h.date),source:'history:'+S(h.source),purchaseUnit:S(h.purchaseUnit||o.purchaseUnit),pack:Z(h.packageQuantity)||Z(o.packageQuantity),recipeUnit:S(h.recipeUnit||o.recipeUnit)}:null;
  if(!src)return{...base,oldId:o.id,status:'noPrice'};const row={...base,oldId:o.id,old:src,byCode:o.id!==i.id};
  if(E().UK(src.recipeUnit)!==E().UK(base.recipeUnit))return{...row,status:'unit'};if(!(src.pack>0)||!(base.packageQuantity>0))return{...row,status:'pack'};
  const per=src.price/src.pack,price=Math.round(per*base.packageQuantity*100)/100;return{...row,status:'ok',per,price,converted:src.purchaseUnit!==base.purchaseUnit||Math.abs(src.pack-base.packageQuantity)>1e-9}})}
function carryPrices(doc,ctx,{ids,old}){const want=new Set(A(ids));if(!want.size)throw Error('قلمی انتخاب نشده است');const plan=carryPricePlan(doc,old).filter(r=>want.has(r.id)&&r.status==='ok'),ing=new Map(A(doc.ingredients).map(i=>[i.id,i])),before=[];
 for(const r of plan){const i=ing.get(r.id);before.push({id:i.id,...Object.fromEntries(['lastPurchasePriceToman','lastPurchaseDate','lastPurchaseSource','lastPurchaseInvoiceId'].map(k=>[k,i[k]??null]))});
  Object.assign(i,{lastPurchasePriceToman:r.price,lastPurchaseDate:r.old.date,lastPurchaseSource:'carry',lastPurchaseInvoiceId:'',carriedFrom:{path:'RayoData',itemId:r.oldId,price:r.old.price,purchaseUnit:r.old.purchaseUnit,packageQuantity:r.old.pack,source:r.old.source,date:r.old.date,at:ctx.at},updatedAt:ctx.at})}
 if(!before.length)throw Error('هیچ‌کدام از اقلام انتخاب‌شده دیگر بی‌قیمت نیست یا قیمت قبلی ندارد');ctx.auditExtra={before,count:before.length,skipped:want.size-before.length};return{changed:before.length,skipped:want.size-before.length}}
/* BL-128: units of many items in one form. rows = [{id, purchaseUnit, packageQuantity (base units in one purchase unit),
   bigName, bigPer (purchase units in one big unit, e.g. کارتن = ۲۴), useUnit, countUnit}]; a field left undefined keeps the item's value.
   The base unit never changes here. Purchase unit = base unit → 1. A big unit is a counting unit (factor = bigPer × pack), added or
   updated by name. priceMode 'base' (default): the cost of one base unit stays — the last price is rescaled to the new purchase unit;
   'unit': the last price stays as the price of the new purchase unit (manual price; a price-history row is added). An old use or
   count unit that is no longer a unit of the item goes back to the default. */
function unitsPlan(doc,{rows,priceMode='base'}={}){const ing=new Map(A(doc.ingredients).map(i=>[i.id,i])),UW=window.InvWrite,out=[];
 for(const r of A(rows)){const i=ing.get(r.id);if(!i){out.push({id:r.id,name:S(r.id),errors:['قلم پیدا نشد'],changes:[]});continue}
  const errors=[],changes=[],ru=S(i.recipeUnit),oldPu=S(i.purchaseUnit),oldPk=Z(i.packageQuantity),pu=r.purchaseUnit===undefined?oldPu:S(r.purchaseUnit);
  let pk=r.packageQuantity===undefined||S(r.packageQuantity)===''?oldPk:N(r.packageQuantity);if(pu&&E().UK(pu)===E().UK(ru))pk=1;
  if(!pu)errors.push('واحد خرید لازم است');if(!(pk>0))errors.push('مقدار هر واحد خرید باید بیشتر از صفر باشد');
  const dens=Z(i.densityKgPerLiter)||null;if(fam(pu)&&fam(ru)&&fam(pu)!==fam(ru)&&!dens)errors.push('یکی وزن و دیگری حجم است؛ «وزن هر لیتر» را در فرم همین قلم بنویسید');
  const cu=A(i.countingUnits).map(u=>({...u})),bn=S(r.bigName);
  if(bn){const per=N(r.bigPer);if(!(per>0))errors.push(`هر «${bn}» چند ${pu||'واحد خرید'} است؟`);else if(NORM(bn)===NORM(ru)||NORM(bn)===NORM(pu))errors.push(`«${bn}» همان واحد پایه یا واحد خرید است`);else if(pk>0){const fct=Math.round(per*pk*1e9)/1e9,o=cu.find(u=>NORM(u.name)===NORM(bn));
   if(o){if(Math.abs(Z(o.factor)-fct)>1e-9||o.active===false){changes.push(`«${o.name}»: ${+Z(o.factor).toFixed(6)} → ${fct} ${ru}`);Object.assign(o,{factor:fct,active:true,_ch:1})}}else{changes.push(`واحد تازهٔ «${bn}» = ${+per.toFixed(6)} ${pu} (${fct} ${ru})`);cu.push({name:bn,factor:fct,active:true,_new:1})}}}
  if(UW&&pu&&pk>0&&NORM(pu)!==NORM(ru)){const dU=UW.unitsOf({recipeUnit:ru,countingUnits:cu,densityKgPerLiter:dens}).find(u=>u.auto&&E().UK(u.name)===E().UK(pu));if(dU&&Math.abs(pk-dU.factor)>dU.factor*0.005)errors.push(`هر ${pu} = ${+dU.factor.toFixed(6)} ${ru} است، نه ${+pk.toFixed(6)}`)}
  if(cu.some(u=>NORM(u.name)===NORM(pu)&&NORM(pu)!==NORM(oldPu)))errors.push(`«${pu}» از قبل واحد شمارش این قلم است؛ آن را در فرم قلم بردارید یا نام دیگری بدهید`);
  const all=UW?UW.unitsOf({recipeUnit:ru,purchaseUnit:pu,packageQuantity:pk,countingUnits:cu,densityKgPerLiter:dens}).map(u=>u.name):null,has=n=>!all||all.includes(n);
  const pick=(v,old,l)=>{if(v===undefined){const n=S(old);return n&&!has(n)?(changes.push(`${l} «${n}» دیگر واحد این قلم نیست؛ پیش‌فرض می‌شود`),''):n}const n=S(v);if(n&&!has(n))errors.push(`${l} «${n}» از واحدهای این قلم نیست`);return n};
  const useUnit=pick(r.useUnit,i.useUnit,'واحد مصرف'),countUnit=pick(r.countUnit,i.countUnit,'واحد شمارش');
  if(pu!==oldPu)changes.push(`واحد خرید: ${oldPu||'—'} → ${pu}`);if(Math.abs(pk-oldPk)>1e-9)changes.push(`هر واحد خرید: ${+oldPk.toFixed(6)} → ${+pk.toFixed(6)} ${ru}`);
  if(r.useUnit!==undefined&&useUnit!==S(i.useUnit))changes.push(`واحد مصرف: ${S(i.useUnit)||'پیش‌فرض'} → ${useUnit||'پیش‌فرض'}`);if(r.countUnit!==undefined&&countUnit!==S(i.countUnit))changes.push(`واحد شمارش: ${S(i.countUnit)||'پیش‌فرض'} → ${countUnit||'پیش‌فرض'}`);
  const price=Z(i.lastPurchasePriceToman),packCh=pu!==oldPu||Math.abs(pk-oldPk)>1e-9;let newPrice=price;
  if(packCh&&price>0&&priceMode!=='unit'&&oldPk>0)newPrice=Math.round(price*pk/oldPk);
  out.push({id:i.id,name:i.name,code:i.code||'',ru,purchaseUnit:pu,packageQuantity:pk,useUnit,countUnit,countingUnits:cu,errors,changes,packCh,price,newPrice,
   perBefore:price>0&&oldPk>0?price/oldPk:null,perAfter:newPrice>0&&pk>0?newPrice/pk:null,priceMode:priceMode==='unit'?'unit':'base'})}
 return out}
function bulkUnits(doc,ctx,{rows,priceMode='base'}){const plan=unitsPlan(doc,{rows,priceMode}),bad=plan.find(p=>p.errors.length);if(bad)throw Error(`«${bad.name}»: ${bad.errors[0]}`);
 const ing=new Map(A(doc.ingredients).map(i=>[i.id,i])),today=E().CAL.today,before=[];
 for(const p of plan){if(!p.changes.length)continue;const i=ing.get(p.id);before.push({id:i.id,purchaseUnit:i.purchaseUnit,packageQuantity:i.packageQuantity,useUnit:i.useUnit,countUnit:i.countUnit,countingUnits:clone(A(i.countingUnits)),lastPurchasePriceToman:i.lastPurchasePriceToman,lastPurchaseSource:i.lastPurchaseSource,lastPurchaseDate:i.lastPurchaseDate});
  let cuMax=0;A(i.countingUnits).forEach(u=>{const q=S(u.id).match(/(\d+)$/);if(q)cuMax=Math.max(cuMax,+q[1])});
  i.countingUnits=p.countingUnits.map(u=>{const{_ch,_new,...o}=u;if(_new)return{id:`CU-${String(++cuMax).padStart(4,'0')}`,...o,createdAt:ctx.at};if(_ch)o.updatedAt=ctx.at;return o});
  Object.assign(i,{purchaseUnit:p.purchaseUnit,packageQuantity:p.packageQuantity,useUnit:p.useUnit,countUnit:p.countUnit,updatedAt:ctx.at});
  if(p.packCh&&p.price>0){i.lastPurchasePriceToman=p.newPrice;if(p.priceMode==='unit'){Object.assign(i,{lastPurchaseSource:'manual',lastPurchaseInvoiceId:'',lastPurchaseDate:today});doc.ingredientPriceHistory=A(doc.ingredientPriceHistory);doc.ingredientPriceHistory.push({id:pcUid('IPH',doc.ingredientPriceHistory),ingredientId:i.id,date:today,priceToman:p.newPrice,source:'manual',purchaseUnit:p.purchaseUnit,recipeUnit:i.recipeUnit,packageQuantity:p.packageQuantity,createdAt:ctx.at,notes:'واحدهای گروهی'})}}}
 ctx.auditExtra={before,count:before.length,priceMode};return{changed:before.length,selected:plan.length}}
/* item groups (pricing.lists.ingredientCategories): a group is only a label of the items. rows = [{from, to}] in the
   order shown — from '' = new group; to '' = remove (only a group without items); a changed name renames the group on all
   its items (two groups renamed to the same name merge). The list order is the order of rows. */
function saveIngredientGroups(doc,ctx,{rows}){doc.lists=doc.lists&&typeof doc.lists==='object'?doc.lists:{};const before=A(doc.lists.ingredientCategories).slice(),items=A(doc.ingredients),count=g=>items.filter(i=>(S(i.category)||'سایر')===g).length;
 const out=[],renamed=[],removed=[];for(const r of A(rows)){const from=S(r.from),to=S(r.to);if(!to){if(from){if(count(from))throw Error(`گروه «${from}» ${count(from)} قلم دارد؛ اول اقلامش را به گروه دیگری ببرید یا نامش را به گروه دیگری تغییر دهید تا ادغام شود`);removed.push(from)}continue}
  if(from&&from!==to){renamed.push([from,to]);for(const i of items)if((S(i.category)||'سایر')===from){i.category=to;i.updatedAt=ctx.at}}if(!out.includes(to))out.push(to)}
 for(const i of items){const g=S(i.category)||'سایر';if(!out.includes(g))out.push(g)}// every group in use stays listed
 doc.lists.ingredientCategories=out;ctx.auditExtra={before,after:out,renamed,removed};return{groups:out.length,renamed:renamed.length,removed:removed.length}}
const groupCounts=doc=>{const m=new Map;for(const g of A(doc?.lists?.ingredientCategories))m.set(g,0);for(const i of A(doc?.ingredients)){const g=S(i.category)||'سایر';m.set(g,(m.get(g)||0)+1)}return m};
function saveIngredient(doc,ctx,x){
 const ings=A(doc.ingredients),old=x.id?ings.find(i=>i.id===x.id):null;if(x.id&&!old)throw Error('قلم پیدا نشد');
 const name=S(x.name);if(!name)throw Error('نام قلم الزامی است');
 const dup=ings.find(i=>i.id!==x.id&&NORM(i.name)===NORM(name));if(dup)throw Error(`«${dup.name}» با کد ${dup.code||'—'} قبلاً تعریف شده؛ همان را ویرایش کنید`);
 if(old&&S(x.code)&&S(x.code)!==S(old.code))throw Error('کد قلم ثبت‌شده تغییر نمی‌کند');
 if(old&&S(x.recipeUnit)&&E().UK(x.recipeUnit)!==E().UK(old.recipeUnit))throw Error('واحد پایهٔ قلمی که سابقه دارد تغییر نمی‌کند؛ اگر واحد اشتباه است، قلم جدید بسازید و این را غیرفعال کنید');
 const itemType=ITEM_TYPES[x.itemType]?x.itemType:'MENU_INGREDIENT',recipeUnit=old?S(old.recipeUnit):S(x.recipeUnit),purchaseUnit=S(x.purchaseUnit);
 if(!recipeUnit||!purchaseUnit)throw Error('واحد خرید و واحد مصرف لازم است');
 const pack=N(x.packageQuantity);if(!(pack>0))throw Error('مقدار ناخالص هر واحد خرید باید بیشتر از صفر باشد');
 const waste=S(x.wastePercent)===''?0:N(x.wastePercent);if(!(waste>=0&&waste<100))throw Error('درصد افت باید صفر یا بیشتر و کمتر از ۱۰۰ باشد');
 const opt=(v,l,pos)=>{if(v===null||v===undefined||S(v)==='')return null;const n=N(v);if(!(pos?n>0:n>=0))throw Error(l);return n};
 const reorder=opt(x.reorderPoint,'نقطهٔ سفارش باید خالی، صفر یا عدد مثبت باشد'),density=opt(x.densityKgPerLiter,'چگالی باید عدد مثبت باشد',1);
 // weight ↔ volume (e.g. bought by لیتر, kept in کیلوگرم) only with the item's density, so the pack size can be checked
 if(fam(purchaseUnit)&&fam(recipeUnit)&&fam(purchaseUnit)!==fam(recipeUnit)&&!(density>0))throw Error('یکی از واحد خرید و واحد اصلی وزن است و دیگری حجم؛ «وزن هر لیتر» این قلم را بنویسید تا تبدیل شود');
 const priceIn=S(x.price)===''?null:N(x.price);if(priceIn!==null&&!(priceIn>0))throw Error('قیمت خرید باید عدد مثبت باشد؛ قیمت نامشخص را خالی بگذارید');
 // counting units (js/08 pcReadCountingUnitRows / pcCheckCountingUnitNames / pcMergeCountingUnits / pcAssignCountingUnitIds)
 const seen=new Set([NORM(recipeUnit)]),rows=[];for(const r of A(x.countingUnits)){const n=S(r.name);if(!n&&S(r.factor)==='')continue;if(!n)throw Error('نام واحد شمارش الزامی است');const f=N(r.factor);if(!(f>0))throw Error(`ضریب واحد «${n}» باید عدد مثبت باشد`);
  if(seen.has(NORM(n)))throw Error(`نام واحد «${n}» تکراری یا هم‌نام واحد پایه است`);if(NORM(n)===NORM(purchaseUnit))throw Error(`«${n}» واحد خرید این قلم است و ضریبش از مقدار بسته می‌آید؛ نام دیگری انتخاب کنید`);seen.add(NORM(n));const df=r.def&&S(r.def.a)&&S(r.def.b)&&N(r.def.q)>0?{a:S(r.def.a),q:N(r.def.q),b:S(r.def.b)}:null;rows.push({id:S(r.id)||null,name:n,factor:f,active:r.active!==false,def:df})}
 const prevCU=new Map(A(old?.countingUnits).filter(u=>u&&u.id).map(u=>[u.id,u]));let cuMax=0;rows.forEach(r=>{const q=S(r.id).match(/(\d+)$/);if(q)cuMax=Math.max(cuMax,+q[1])});
 const countingUnits=rows.map(r=>{const id=r.id||`CU-${String(++cuMax).padStart(4,'0')}`,o=prevCU.get(id);if(!o)return{id,name:r.name,factor:r.factor,active:r.active,...(r.def?{def:r.def}:{}),createdAt:ctx.at};const out={...o,name:r.name,factor:r.factor,active:r.active};if(r.def)out.def=r.def;else delete out.def;if(Z(o.factor)!==r.factor||o.active!==r.active||o.name!==r.name)out.updatedAt=ctx.at;return out});
 // a standard purchase unit (کیلوگرم، لیتر…) that the item's other units already convert must agree with the pack size
 const UW=window.InvWrite,dU=UW&&NORM(purchaseUnit)!==NORM(recipeUnit)?UW.unitsOf({recipeUnit,countingUnits,densityKgPerLiter:density}).find(u=>u.auto&&E().UK(u.name)===E().UK(purchaseUnit)):null;
 if(dU&&Math.abs(pack-dU.factor)>dU.factor*0.005)throw Error(`با تبدیل‌های این قلم هر ${purchaseUnit} = ${+dU.factor.toFixed(6)} ${recipeUnit} است، ولی ${+pack.toFixed(6)} نوشته شده؛ یکی را اصلاح کنید`);
 // use unit (recipe / waste start in it) and count unit: any unit of the item; empty = the default (InvWrite.useUnitOf / countUnitOf)
 const allU=window.InvWrite?window.InvWrite.unitsOf({recipeUnit,purchaseUnit,packageQuantity:pack,countingUnits,densityKgPerLiter:density}).map(u=>u.name):null,pickU=(v,l)=>{const n=S(v);if(!n)return'';if(allU&&!allU.includes(n))throw Error(`${l} «${n}» از واحدهای این قلم نیست`);return n};
 const useUnit=pickU(x.useUnit===undefined?old?.useUnit:x.useUnit,'واحد مصرف'),countUnit=pickU(x.countUnit===undefined?old?.countUnit:x.countUnit,'واحد شمارش');
 const op=itemType==='OPERATIONAL_CONSUMABLE';
 const price=priceIn!==null?priceIn:(old?Z(old.lastPurchasePriceToman):0);
 const priceChanged=!old?price>0:(x.priceEdited===true&&priceIn!==null)||Z(old.packageQuantity)!==pack||S(old.purchaseUnit)!==purchaseUnit;
 const o={code:old?old.code:(S(x.code)||nextIngredientCode(doc)),name,category:S(x.category)||'سایر',purchaseUnit,recipeUnit,countingUnits,useUnit,countUnit,packageQuantity:pack,lastPurchasePriceToman:price,wastePercent:waste,
  lastPurchaseDate:priceChanged?(E().D(x.priceDate)||E().CAL.today):S(old?.lastPurchaseDate),status:x.status==='غیرفعال'?'غیرفعال':'فعال',itemType,recipeCapable:['MENU_INGREDIENT','MENU_CONSUMABLE'].includes(itemType),inventoryTracked:itemType!=='NON_STOCK',procurementEnabled:true,
  consumptionDriver:op?(DRIVERS[x.consumptionDriver]?x.consumptionDriver:'GUESTS'):'',standardUsagePerDriver:op?Z(N(x.standardUsagePerDriver)):0,driverBase:op?Math.max(1,Z(N(x.driverBase))||100):0,reorderPoint:reorder,densityKgPerLiter:density,densityNote:S(x.densityNote),notes:S(x.notes)};
 if(!old&&ings.some(i=>NORM(i.code)===NORM(o.code)))throw Error('کد قلم تکراری است');
 if(priceChanged)Object.assign(o,{lastPurchaseSource:'manual',lastPurchaseInvoiceId:''});
 const before=old?clone(old):null;let saved;if(old){saved=old;Object.assign(saved,o)}else{saved={id:pcUid('ING',ings),...o};doc.ingredients=[...ings,saved]}
 doc.lists=doc.lists&&typeof doc.lists==='object'?doc.lists:{};doc.lists.ingredientCategories=A(doc.lists.ingredientCategories);if(!doc.lists.ingredientCategories.includes(o.category))doc.lists.ingredientCategories.push(o.category);
 if(priceChanged&&price>0){doc.ingredientPriceHistory=A(doc.ingredientPriceHistory);const d=o.lastPurchaseDate;if(!doc.ingredientPriceHistory.some(h=>h.ingredientId===saved.id&&Z(h.priceToman)===price&&S(h.date)===d&&S(h.source)==='manual'&&Z(h.packageQuantity)===pack&&h.purchaseUnit===purchaseUnit&&h.recipeUnit===recipeUnit))doc.ingredientPriceHistory.push({id:pcUid('IPH',doc.ingredientPriceHistory),ingredientId:saved.id,date:d,priceToman:price,source:'manual',purchaseUnit,recipeUnit,packageQuantity:pack,createdAt:ctx.at})}
 // a new preparation loss: today's recipe of every item using it gets a dated version (js/08 pcStageLossChange)
 if(before&&(Number(before.wastePercent)||0)!==waste){const menus=[...new Set(A(doc.recipes).filter(r=>r.ingredientId===saved.id).map(r=>r.menuItemId))];doc.recipeVersions=A(doc.recipeVersions);
  for(const menuItemId of menus)doc.recipeVersions.push({id:pcUid('RV',doc.recipeVersions),menuItemId,lines:snapshotLines(doc,menuItemId),effectiveFrom:E().CAL.today,createdAt:ctx.at,createdBy:ctx.actor,source:'ingredient-preparation-loss-change'})}
 ctx.auditExtra={entityId:saved.id,before};return{id:saved.id,code:saved.code,created:!before,priceChanged}}

const requireSalesCode=doc=>doc?.settings?.requireMenuSalesCode!==false;
function setRequireSalesCode(doc,ctx,{value}){doc.settings=doc.settings&&typeof doc.settings==='object'?doc.settings:{};const before=requireSalesCode(doc);if(before===!!value)throw Error('تغییری داده نشده است');doc.settings.requireMenuSalesCode=!!value;ctx.auditExtra={before,after:!!value};return !!value}
const codeKey=c=>NORM(c).replace(/\s/g,'');
function menuNameDuplicate(doc,{id,name,category}){return A(doc.menuItems).find(m=>m.id!==id&&NORM(m.name)===NORM(name)&&S(m.category)===S(category))||null}
/* a code that is not a Sepidz code yet: empty, or the ITEM-#### placeholder given to an item saved without one */
const placeholderCode=c=>!S(c)||/^ITEM-\d+$/i.test(S(c));
function saveMenuItem(doc,ctx,x){
 const items=A(doc.menuItems),old=x.id?items.find(m=>m.id===x.id):null;if(x.id&&!old)throw Error('آیتم منو پیدا نشد');
 const name=S(x.name);if(!name)throw Error('نام آیتم الزامی است');
 // a registered code never changes; an item saved without one (code optional) gets its code once, later (owner 1405/09/05)
 const given=S(x.code).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)),firstCode=!!old&&placeholderCode(old.code)&&!!given&&given!==S(old.code);
 if(old&&!placeholderCode(old.code)&&given&&given!==S(old.code))throw Error('کد آیتم ثبت‌شده (کد سپیدز) تغییر نمی‌کند');
 const code=old&&!firstCode?S(old.code):given;
 if(!old&&!code&&requireSalesCode(doc))throw Error('کد سپیدز آیتم الزامی است؛ بدون آن فروش این آیتم از فایل سپیدز وارد نمی‌شود');
 if((!old||firstCode)&&code&&items.some(m=>m.id!==old?.id&&codeKey(m.code)===codeKey(code)))throw Error('این کد برای آیتم دیگری ثبت شده است');
 const status=x.status==='غیرفعال'?'غیرفعال':'فعال',siteStatus=x.siteStatus==='فعال'?'فعال':'غیرفعال';if(status==='غیرفعال'&&siteStatus==='فعال')throw Error('آیتم غیرفعال نمی‌تواند در سایت نمایش داده شود');
 const cats=A(doc.lists?.menuCategories),category=S(x.category)||'سایر';
 const target=S(x.customTargetCostPercent)===''?0:N(x.customTargetCostPercent);if(!(target>=0&&target<=100))throw Error('سقف اختصاصی باید بین ۰ و ۱۰۰ باشد');
 const manual=S(x.manualCostToman)===''?0:N(x.manualCostToman);if(!(manual>=0))throw Error('بهای دستی معتبر نیست');
 const o={name,category,unit:S(x.unit)||'عدد',customTargetCostPercent:target,manualCostToman:manual,manualCostEnabled:x.manualCostEnabled===true,status,siteStatus,labelPriceOnly:x.labelPriceOnly===true,notes:S(x.notes)};
 doc.lists=doc.lists&&typeof doc.lists==='object'?doc.lists:{};doc.settings=doc.settings&&typeof doc.settings==='object'?doc.settings:{};
 if(!cats.includes(category)){doc.lists.menuCategories=[...cats,category];doc.settings.categoryTargets={...(doc.settings.categoryTargets||{}),[category]:35}}
 const before=old?clone(old):null;let id;
 // an edited item's sale price goes through changePrice (price history row with cost and target), same as «تغییر قیمت»
 let priceRow=null;if(old&&S(x.price)!==''&&N(x.price)!==Z(old.currentPriceToman))priceRow=changePrice(doc,ctx,{menuId:old.id,price:x.price,note:x.priceNote||'تغییر قیمت از فرم آیتم'});
 if(old){Object.assign(old,o);if(firstCode){old.codeBefore=S(old.code);old.code=code;old.codeSetAt=ctx.at;old.codeSetBy=ctx.actor}id=old.id}
 else{const p=S(x.price)===''?0:N(x.price);if(!(p>=0))throw Error('قیمت فروش معتبر نیست');if(p%1000)throw Error(`قیمت باید مضرب ${AMT(1000)} باشد`);id=pcUid('MENU',items);doc.menuItems=[...items,{id,code:code||pcUid('ITEM',items),...o,currentPriceToman:p,lastPriceChangeAt:p>0?ctx.at:null}]}
 ctx.auditExtra={entityId:id,before,...(firstCode?{codeSet:{from:old.codeBefore,to:code}}:{}),...(priceRow?{price:{from:priceRow.oldPriceToman,to:priceRow.newPriceToman}}:{})};return{id,created:!before,priceRow}}
// js/45 deleteMenu: an item with sales lines or recipe versions is deactivated (and hidden on the site), otherwise removed with its current recipe
function removeMenuItem(doc,ctx,{id,salesCount}){const m=A(doc.menuItems).find(x=>x.id===id);if(!m)throw Error('آیتم منو پیدا نشد');const versions=A(doc.recipeVersions).filter(v=>v.menuItemId===id).length;ctx.auditExtra={entityId:id,before:clone(m)};
 if(salesCount||versions){Object.assign(m,{status:'غیرفعال',siteStatus:'غیرفعال',archivedAt:ctx.at,archivedBy:ctx.actor,archiveReason:salesCount?`دارای ${salesCount} ردیف فروش ثبت‌شده`:'دارای نسخه تاریخ‌دار رسپی'});return'deactivated'}
 doc.menuItems=A(doc.menuItems).filter(x=>x.id!==id);doc.recipes=A(doc.recipes).filter(r=>r.menuItemId!==id);return'removed'}

/* «آخرین قیمت» (stage 7b, owner request): when no purchase invoice is recorded, only the latest purchase price of
   items is entered; each changed price becomes a dated pricing.ingredientPriceHistory row (source manual-bulk) so the
   cost of that day on (recipes, consumption, profit and loss) follows it. The current price changes only when the date
   is not older than the last price date of the item. */
/* ---------- prepared (composite) items, e.g. burger patties (js/08 pcSavePreparedItem / pcPreparedItemConversion) ----------
   pricing.preparedItems[{id PREP-####, name, status, countUnit, baseOutputQuantity, standardUnitWeight, stateNote, notes,
   version, components[{id PREPC-####, ingredientId, quantity, unit, basis net|gross}]}]; the version goes up whenever the
   formula changes (unit, base quantity or components), so a count keeps the formula it was converted with. */
const PREP_UNITS=['عدد','کیلوگرم','گرم','لیتر','میلی‌لیتر','بسته'];
const convertQty=(...a)=>E().convertQty(...a);
/* ---------- prepared-item formula versions (BL-015) ----------
   A formula change (count unit, base quantity or components) is a dated version in pricing.preparedItemVersions, like menu
   recipe versions: sales, menu-item waste, counts and prepared waste of a date use the formula in effect that day
   (InvEngine.prepAt). The first change of an item also stores the formula it had until then as the baseline «from the
   beginning», so past dates keep it. A second change with the same date supersedes the first (kept, not used). The item
   itself always carries the formula in effect today. Nothing is deleted. */
const prepFormula=p=>({countUnit:S(p?.countUnit),baseOutputQuantity:N(p?.baseOutputQuantity),components:clone(A(p?.components))});
function recordPrepVersion(doc,ctx,item,before,{effectiveFrom,note='',source='form'}={}){doc.preparedItemVersions=A(doc.preparedItemVersions);const today=E().CAL.today,eff=E().D(effectiveFrom)||today;
 if(eff>today)throw Error('تاریخ اثر فرمول بعد از امروز است');const uid=()=>pcUid('PIV',doc.preparedItemVersions),live=v=>v.preparedItemId===item.id&&v.status!=='superseded';
 if(!doc.preparedItemVersions.some(live))doc.preparedItemVersions.push({id:uid(),preparedItemId:item.id,version:before.version||1,effectiveFrom:'0000/00/00',...prepFormula(before),status:'active',source:'baseline',note:'فرمول پیش از اولین تغییر',createdAt:ctx.at,createdBy:ctx.actor});
 for(const v of doc.preparedItemVersions)if(live(v)&&v.source!=='baseline'&&E().D(v.effectiveFrom)===eff)Object.assign(v,{status:'superseded',supersededAt:ctx.at,supersededBy:ctx.actor});
 const v={id:uid(),preparedItemId:item.id,version:item.version||1,effectiveFrom:eff,...prepFormula(item),status:'active',source,note:S(note),createdAt:ctx.at,createdBy:ctx.actor};doc.preparedItemVersions.push(v);
 const now=E().prepAt(doc,item.id,today);if(now&&now.versionId!==v.id)Object.assign(item,{...prepFormula(now),version:now.version});return v}
// versions of one item for the form (newest first, superseded ones too)
const prepVersions=(doc,id)=>A(doc?.preparedItemVersions).filter(v=>v.preparedItemId===id).sort((a,b)=>S(b.effectiveFrom).localeCompare(S(a.effectiveFrom))||S(b.createdAt).localeCompare(S(a.createdAt)));
const preparedItemConversion=(...a)=>E().prepConvert(...a);
function savePreparedItem(doc,ctx,x){doc.preparedItems=A(doc.preparedItems);const ings=A(doc.ingredients),name=S(x.name);if(!name)throw Error('نام قلم آماده‌سازی الزامی است');
 if(!PREP_UNITS.includes(S(x.countUnit)))throw Error('واحد شمارش معتبر انتخاب کنید');const base=N(x.baseOutputQuantity);if(!(base>0))throw Error('مقدار مبنای فرمول باید عدد مثبت باشد');
 const cur=x.id?doc.preparedItems.find(p=>p.id===x.id):null;if(x.id&&!cur)throw Error('قلم آماده‌سازی پیدا نشد');if(doc.preparedItems.some(p=>p.id!==x.id&&NORM(p.name)===NORM(name)))throw Error('این نام قبلاً تعریف شده است');
 const comps=A(x.components).filter(c=>S(c.ingredientId)).map((c,k)=>{const i=ings.find(v=>v.id===c.ingredientId);if(!i)throw Error(`ردیف ${k+1}: ماده در کاتالوگ نیست`);const q=N(c.quantity);if(!(q>0))throw Error(`ردیف ${k+1} («${i.name}»): مقدار مثبت لازم است`);const basis=c.basis==='gross'?'gross':'net',unit=S(c.unit)||i.recipeUnit;
  const cv=convertQty(i,q,unit,i.recipeUnit);if(cv.value===null)throw Error(`«${i.name}»: ${cv.reason}`);const old=A(cur?.components).find(o=>o.ingredientId===i.id);return{id:old?.id||'',ingredientId:i.id,quantity:q,unit,basis}});
 if(!comps.length)throw Error('حداقل یک ماده در فرمول لازم است');if(new Set(comps.map(c=>c.ingredientId)).size!==comps.length)throw Error('یک ماده دو بار در فرمول آمده است');
 let m=0;for(const p of doc.preparedItems)for(const c of A(p.components)){const q=S(c.id).match(/(\d+)$/);if(q)m=Math.max(m,+q[1])}for(const c of comps)if(!c.id)c.id=`PREPC-${String(++m).padStart(4,'0')}`;
 const w=S(x.standardUnitWeight)===''?null:N(x.standardUnitWeight);if(w!==null&&!(w>0))throw Error('وزن استاندارد هر عدد باید مثبت یا خالی باشد');
 const formula=c=>JSON.stringify({u:c?.countUnit,b:N(c?.baseOutputQuantity),c:A(c?.components).map(z=>[z.ingredientId,N(z.quantity),z.unit,z.basis])});
 const o={name,status:S(x.status)==='غیرفعال'?'غیرفعال':'فعال',countUnit:S(x.countUnit),baseOutputQuantity:base,standardUnitWeight:w,stateNote:S(x.stateNote),notes:S(x.notes),components:comps,updatedAt:ctx.at,updatedBy:ctx.actor};
 if(S(x.effectiveFrom)){const e=E().D(x.effectiveFrom);if(!e||E().CAL.i(e)===null)throw Error('تاریخ اثر فرمول معتبر نیست');if(e>E().CAL.today)throw Error('تاریخ اثر فرمول بعد از امروز است')}
 if(cur){const before=clone(cur),changed=formula(cur)!==formula(o);if(changed)o.version=(cur.version||1)+1;Object.assign(cur,o);let ver=null;if(changed)ver=recordPrepVersion(doc,ctx,cur,before,{effectiveFrom:x.effectiveFrom,note:x.versionNote,source:'form'});ctx.auditExtra={entityId:cur.id,before,...(ver?{versionId:ver.id,effectiveFrom:ver.effectiveFrom}:{})};return cur}
 const it={id:pcUid('PREP',[...doc.preparedItems,...A(doc.settings?.retiredPreparedIds).map(id=>({id}))]),version:1,createdAt:ctx.at,createdBy:ctx.actor,...o};doc.preparedItems.push(it);ctx.auditExtra={entityId:it.id};return it}

/* delete a prepared item from the list: refused while an active menu item's recipe uses it; archived (inactive + isArchived,
   hidden from pickers) when an inactive menu item, a recipe version or inventory history (counts, waste, …) refers to it;
   deleted only with no reference at all (the removed row goes into the audit row; its id is kept in
   settings.retiredPreparedIds so it is never given again) */
function preparedRefs(doc,inv,id){const hit=x=>JSON.stringify(x,NO_HIST).includes('"'+id+'"'),menus=new Map(A(doc.menuItems).map(m=>[m.id,m]));
 const ms=[...new Set(A(doc.recipes).filter(r=>r.preparedItemId===id).map(r=>r.menuItemId))].map(k=>menus.get(k)).filter(Boolean);
 const history={};for(const k of INV_HISTORY){const n=A(inv?.[k]).filter(hit).length;if(n)history[k]=n}const ver=A(doc.recipeVersions).filter(hit).length;
 return{activeMenus:ms.filter(m=>m.status!=='غیرفعال'),inactiveMenus:ms.filter(m=>m.status==='غیرفعال'),recipeVersions:ver,history,hasHistory:Object.keys(history).length>0||ver>0}}
function preparedDeletePlan(doc,inv,id){const r=preparedRefs(doc,inv,id);if(r.activeMenus.length)return{id,action:'keep',refs:r};return{id,action:r.inactiveMenus.length||r.hasHistory?'archive':'delete',refs:r}}
function deletePreparedItem(doc,ctx,{id,inv,reason}){const p=A(doc.preparedItems).find(x=>x.id===id);if(!p)throw Error('قلم آماده‌سازی پیدا نشد');const pl=preparedDeletePlan(doc,inv,id);
 if(pl.action==='keep')throw Error('«'+p.name+'» در رسپی آیتم فعال است: '+pl.refs.activeMenus.slice(0,3).map(m=>m.name).join('، '));
 if(pl.action==='archive'){const before=clone(p);Object.assign(p,{status:'غیرفعال',isArchived:true,archivedAt:ctx.at,archivedBy:ctx.actor,archiveReason:S(reason)||'حذف از فهرست اقلام آماده‌سازی: دارای سابقه'});ctx.auditExtra={entityId:id,before,mode:'archive'};return{action:'archive',name:p.name}}
 doc.preparedItems=A(doc.preparedItems).filter(x=>x.id!==id);doc.settings=doc.settings||{};doc.settings.retiredPreparedIds=[...new Set([...A(doc.settings.retiredPreparedIds),id])];
 ctx.auditExtra={entityId:id,deleted:clone(p),mode:'delete',...(S(reason)?{reason:S(reason)}:{})};return{action:'delete',name:p.name}}

/* ---------- fryer oil per fried item ----------
   oil poured in a period (FRYER_OIL_CHANGE records, kg) is shared over the fried items sold in that period by their
   relative fried weight (a 4-piece portion takes more oil than an extra portion); per portion kg = weight × oil ÷ Σ(sold ×
   weight). setOilInRecipes writes that kg as the oil line of each item's recipe (new recipe version from the date), so
   it is part of the item's cost; the fryer-oil log start (settings.fryerOil.logFrom) keeps recipe oil out of the stock. */
function oilShare({oilKg,items}){const w=A(items).filter(x=>x.qty>0&&x.weight>0),tot=w.reduce((a,x)=>a+x.qty*x.weight,0);if(!(oilKg>0)||!(tot>0))return{perWeight:null,rows:w.map(x=>({...x,perPortion:null}))};
 const per=oilKg/tot;return{perWeight:per,rows:w.map(x=>({...x,perPortion:x.weight*per,used:x.qty*x.weight*per}))}}
function setOilInRecipes(doc,ctx,{oilId,rows,effectiveFrom}){const oil=A(doc.ingredients).find(i=>i.id===oilId);if(!oil)throw Error('قلم روغن سرخ‌کردنی پیدا نشد');const out=[];
 for(const r of A(rows)){const kg=Math.round(N(r.perPortion)*1e5)/1e5;if(!(kg>0))continue;const cur=recipeLines(doc,r.menuId);if(!cur.length)continue;const old=cur.find(l=>l.ingredientId===oilId);if(old&&Math.abs(Z(old.quantity)-kg)<1e-6)continue;
  const lines=cur.filter(l=>l.preparedItemId||l.ingredientId!==oilId).map(l=>l.preparedItemId?{preparedItemId:l.preparedItemId,quantity:l.quantity,notes:l.notes}:{ingredientId:l.ingredientId,quantity:l.quantity,notes:l.notes}).concat([{ingredientId:oilId,quantity:kg,notes:'سهم روغن سرخ‌کن از تعویض‌های روغن'}]);
  const sub={...ctx,auditExtra:null};saveRecipe(doc,sub,{menuId:r.menuId,lines,effectiveFrom,note:'به‌روزرسانی سهم روغن'});out.push({menuId:r.menuId,kg,before:old?Z(old.quantity):null})}
 if(!out.length)throw Error('تغییری در رسپی‌ها نیست (آیتم بدون رسپی یا مقدار برابر)');ctx.auditExtra={oilId,effectiveFrom,items:out};return out}

/* prices from an Excel sheet (js/08 pcReadIngredientsExcel mode «prices»): header row found in the first 25 rows of any
   sheet by the same column names; item by code, else by name; a raw Sepidz goods sheet (ضریب مصرف + نوع کالا + واحد
   مصرف) is in rial and divided by 10; an optional price-date column gives each row its own date. Nothing is written here. */
const PX_COLS={code:['کد ماده','کد ماده اولیه','کد کالا','کد'],name:['نام ماده','نام ماده اولیه','نام کالا','شرح'],price:['آخرین قیمت خرید تومان','آخرین قیمت خرید','قیمت خرید تومان','قیمت خرید','قیمت'],date:['تاریخ آخرین قیمت','تاریخ خرید','تاریخ قیمت']};
const pxH=s=>NORM(s).replace(/[\s‌]/g,'');
function pxDate(v){const s=S(v).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)),z=s.replace(/\D/g,'');if(z.length===8)return`${z.slice(0,4)}/${z.slice(4,6)}/${z.slice(6,8)}`;const m=s.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);return m?`${m[1]}/${m[2].padStart(2,'0')}/${m[3].padStart(2,'0')}`:''}
function parsePriceSheets(sheets,ingredients){let best=null;
 for(const [sheet,rows] of A(sheets))for(let r=0;r<Math.min(A(rows).length,25);r++){const h=A(rows[r]).map(pxH),find=al=>{const as=al.map(pxH);return h.findIndex(x=>x&&as.some(a=>x===a||x.includes(a)))},map={code:find(PX_COLS.code),name:find(PX_COLS.name),price:find(PX_COLS.price),date:find(PX_COLS.date)},score=(map.name>=0?3:0)+(map.code>=0?2:0)+(map.price>=0?3:0);if(!best||score>best.score)best={sheet,rows,r,map,h,score}}
 if(!best||best.map.price<0||(best.map.name<0&&best.map.code<0))throw Error('ستون قیمت و کد یا نام کالا در فایل پیدا نشد');
 const sep=['ضریبمصرف','نوعکالا','واحدمصرف'].every(k=>best.h.includes(k)),rial=sep||/ریال/.test(best.h[best.map.price]||''),// a price column headed «… (ریال)» is rial
  ings=A(ingredients),out={sheet:best.sheet,sepidz:sep,rows:[],notFound:[],bad:[]},seen=new Set;
 for(const row of best.rows.slice(best.r+1)){const g=k=>best.map[k]>=0?row[best.map[k]]:'',code=S(g('code')),name=S(g('name'));if(!code&&!name)continue;
  const i=ings.find(x=>code&&NORM(x.code)===NORM(code))||ings.find(x=>name&&NORM(x.name)===NORM(name));if(!i){out.notFound.push(name||code);continue}
  if(S(g('price'))==='')continue;const raw=N(g('price'));if(!(raw>0)){out.bad.push(i.name);continue}if(seen.has(i.id))continue;seen.add(i.id);
  out.rows.push({id:i.id,name:i.name,price:Math.round((rial?raw/10:raw)*100)/100,date:pxDate(g('date'))})}
 return out}
function setLatestPrices(doc,ctx,{date,rows,source='manual-bulk'}){const d0=E().D(date);if(!d0)throw Error('تاریخ قیمت معتبر نیست');if(d0>E().CAL.today)throw Error('تاریخ قیمت بعد از امروز است');
 const ings=A(doc.ingredients),out=[];doc.ingredientPriceHistory=A(doc.ingredientPriceHistory);
 for(const r of A(rows)){const i=ings.find(x=>x.id===r.id);if(!i)throw Error('قلم پیدا نشد: '+r.id);const p=N(r.price);if(!(p>0))throw Error('قیمت «'+i.name+'» باید عدد مثبت باشد');
  const d=r.date?E().D(r.date):d0;if(!/^\d{4}\/\d{2}\/\d{2}$/.test(d||''))throw Error('تاریخ قیمت «'+i.name+'» معتبر نیست');if(d>E().CAL.today)throw Error('تاریخ قیمت «'+i.name+'» بعد از امروز است');
  const last=S(i.lastPurchaseDate);if(p===Z(i.lastPurchasePriceToman)&&last===d)continue;
  doc.ingredientPriceHistory.push({id:pcUid('IPH',doc.ingredientPriceHistory),ingredientId:i.id,date:d,priceToman:p,source,purchaseUnit:i.purchaseUnit,recipeUnit:i.recipeUnit,packageQuantity:Z(i.packageQuantity),createdAt:ctx.at,createdBy:ctx.actor});
  if(!last||d>=last)Object.assign(i,{lastPurchasePriceToman:p,lastPurchaseDate:d,lastPurchaseSource:source==='excel'?'excel':'manual',lastPurchaseInvoiceId:''});out.push({id:i.id,price:p,date:d,current:!last||d>=last})}
 if(!out.length)throw Error('قیمت تازه‌ای وارد نشده است');ctx.auditExtra={date:d0,count:out.length,source};return out}
/* ---------- liquid weights (وزن هر لیتر مایعات, BL-074) ----------
   A reference table for «وزن هر لیتر (کیلوگرم)» of an item, so litre ↔ kilogram is not guessed each time. The defaults
   are common approximate values; the owner's own table (pricing.lists.densities [{name, kgPerLiter}]) replaces them once
   saved. It only suggests: an item's own densityKgPerLiter is what every conversion uses. */
const DENSITY_STD=[['آب',1],['شیر',1.03],['خامه',1.0],['ماست',1.03],['دوغ',1.02],['روغن مایع',0.92],['روغن زیتون',0.91],['روغن',0.92],['عسل',1.42],['شیره خرما',1.4],['سیروپ',1.33],['شربت',1.3],['سس شکلات',1.3],['سس سویا',1.15],['سس کچاپ',1.14],['سس مایونز',0.95],['سرکه',1.01],['آبلیمو',1.03],['آب پرتقال',1.04],['آب انار',1.05],['رب انار',1.3],['آبمیوه',1.04]];
function densityList(doc){const own=A(doc?.lists?.densities).map(r=>({name:S(r?.name),kgPerLiter:Z(r?.kgPerLiter)})).filter(r=>r.name&&r.kgPerLiter>0);return own.length?own:DENSITY_STD.map(([name,kgPerLiter])=>({name,kgPerLiter,std:true}))}
// the longest table name found in the item name: «روغن زیتون فرابکر» → روغن زیتون 0.91
function densityFor(doc,itemName){const n=NORM(itemName);if(!n)return null;let best=null;for(const r of densityList(doc)){const k=NORM(r.name);if(k&&n.includes(k)&&(!best||k.length>NORM(best.name).length))best=r}return best}
function saveDensityList(doc,ctx,{rows}){const out=[];for(const r of A(rows)){const name=S(r?.name).replace(/\s+/g,' '),k=Number(String(r?.kgPerLiter??'').replace(/٫/g,'.'));if(!name&&!S(r?.kgPerLiter))continue;if(!name)throw Error('نام مایع خالی است');if(!(k>0.3&&k<3))throw Error(`وزن هر لیتر «${name}» باید بین ۰٫۳ و ۳ کیلوگرم باشد`);if(out.some(x=>NORM(x.name)===NORM(name)))throw Error(`«${name}» دو بار آمده است`);out.push({name,kgPerLiter:+k.toFixed(4)})}
 if(!out.length)throw Error('دست‌کم یک ردیف لازم است');doc.lists=doc.lists&&typeof doc.lists==='object'?doc.lists:{};const before=A(doc.lists.densities).slice();if(JSON.stringify(before)===JSON.stringify(out))throw Error('تغییری در جدول نیست');doc.lists.densities=out;ctx.auditExtra={before,after:out};return{count:out.length}}
/* ---------- base unit label fix (اصلاح نام واحد پایه، بدون تبدیل) ----------
   The base unit is locked once an item has history, because every stored quantity is in it. When the label itself is wrong
   but the numbers are right (e.g. «عدد» on a juice whose purchase unit is «لیتر» with «هر لیتر = ۱ عدد»: every stored
   quantity already means a litre) only the label changes: recipeUnit = the new name, the old one goes to baseUnitRenames
   [{from,to,at,by,reason}] so counts, receipts, invoice prices and formulas saved under it stay the same unit
   (InvEngine.sameUnit / convertQty). Allowed only to a name that already equals one base unit: the purchase unit with
   «هر واحد خرید = ۱» or an active other unit with factor 1. Nothing is converted, no stored number changes. */
function renameTargets(i){if(!i)return[];const out=[],base=E().UK(i.recipeUnit),add=n=>{n=S(n);if(n&&E().UK(n)!==base&&!out.some(x=>E().UK(x)===E().UK(n)))out.push(n)};
 if(Z(i.packageQuantity)===1)add(i.purchaseUnit);for(const u of A(i.countingUnits))if(u&&u.active!==false&&Z(u.factor)===1)add(u.name);return out}
// preview: what keeps its numbers and only shows the new label
function renameBaseUnitPlan(doc,inv,id,to){const i=A(doc?.ingredients).find(x=>x.id===id);if(!i)return{ok:false,why:'قلم پیدا نشد'};const t=S(to),targets=renameTargets(i);
 const why=!t?'نام تازه را انتخاب کنید':E().UK(t)===E().UK(i.recipeUnit)?'همان واحد فعلی است':!targets.some(x=>E().UK(x)===E().UK(t))?`«${t}» با ضریب ۱ معادل واحد پایه نیست؛ فقط واحد خرید با «هر واحد خرید = ۱» یا واحد دیگری با ضریب ۱`:'';
 const lines=A(doc.recipes).filter(r=>r.ingredientId===id),menus=new Set(lines.map(r=>r.menuItemId)),cnt=k=>A(inv?.[k]).filter(r=>(r.ingredientId||r.itemId)===id).length;
 const counts=A(inv?.stocktakes).reduce((a,st)=>a+A(st.lines).filter(l=>l.ingredientId===id).length,0);
 return{ok:!why,why,from:S(i.recipeUnit),to:t,targets,recipeLines:lines.length,menus:menus.size,counts,receipts:cnt('stockReceipts'),waste:cnt('wasteRecords')+cnt('consumptionRecords'),prices:A(doc.ingredientPriceHistory).filter(h=>h.ingredientId===id).length}}
function renameBaseUnit(doc,ctx,{id,to,reason}){const i=A(doc.ingredients).find(x=>x.id===id);if(!i)throw Error('قلم پیدا نشد');if(!S(reason))throw Error('دلیل اصلاح لازم است');
 const pl=renameBaseUnitPlan(doc,null,id,to);if(!pl.ok)throw Error(pl.why);const from=S(i.recipeUnit),t=pl.to,before=clone(i);
 i.baseUnitRenames=[...A(i.baseUnitRenames),{from,to:t,factor:1,at:ctx.at,by:ctx.actor,reason:S(reason)}];i.recipeUnit=t;
 // an other unit that was the same as the new base is now the base itself
 i.countingUnits=A(i.countingUnits).filter(u=>!(E().UK(u.name)===E().UK(t)&&Z(u.factor)===1));
 if(E().UK(i.useUnit)===E().UK(from))i.useUnit='';if(E().UK(i.countUnit)===E().UK(from))i.countUnit='';
 i.updatedAt=ctx.at;ctx.auditExtra={entityId:id,from,to:t,reason:S(reason),before};return{id,code:i.code,name:i.name,from,to:t}}

/* ---------- base unit change WITH conversion (owner, BL-095) ----------
   The base unit becomes another unit the item already knows (purchase unit, an other unit, or a standard unit of the
   same kind): k = how many new units one old unit is (بسته → عدد with «۱ بسته = ۱۰۰ عدد»: k = 100). Every stored
   quantity of the item is multiplied by k and every cost per base unit divided by k, so stock, cost and history stay the
   same in value. Pricing here (catalog row, recipes and their versions, prepared formulas, price history); inventory in
   InvWrite.changeBaseUnitStock (saved first). The old base unit stays as an other unit (factor k), so entries written
   with it keep working. Reversible: the same change back (k → 1/k). */
const R9=x=>Math.round(x*1e9)/1e9;
const STD_NAMES=['گرم','کیلوگرم','میلی‌لیتر','لیتر'];
function baseChangeTargets(i){if(!i)return[];const out=[],base=E().UK(i.recipeUnit),seen=new Set([base]);
 for(const n of [S(i.purchaseUnit),...A(i.countingUnits).filter(u=>u&&u.active!==false).map(u=>S(u.name)),...STD_NAMES]){const k0=E().UK(n);if(!n||seen.has(k0))continue;seen.add(k0);const f=E().unitFactor(i,n);if(f>0)out.push({name:n,factor:f,k:R9(1/f)})}return out}
// the labels that meant the base unit until now: the base itself and the names fixed earlier (baseUnitRenames)
const oldLabels=i=>[S(i.recipeUnit),...A(i.baseUnitRenames).map(r=>S(r.from))].filter(Boolean);
function changeBaseUnitPlan(doc,inv,id,to){const i=A(doc?.ingredients).find(x=>x.id===id);if(!i)return{ok:false,why:'قلم پیدا نشد'};const t=S(to),tg=baseChangeTargets(i).find(x=>E().UK(x.name)===E().UK(t));
 const why=!t?'واحد تازه را انتخاب کنید':E().UK(t)===E().UK(i.recipeUnit)?'همان واحد فعلی است':!tg?`«${t}» به «${i.recipeUnit}» تبدیل نمی‌شود؛ اول در «تبدیل واحد» بنویسید که هر ${t} چند ${i.recipeUnit} است`:'';
 const own=r=>r&&(r.ingredientId===id);const n=(k,f)=>A(inv?.[k]).filter(f).length;
 return{ok:!why,why,from:S(i.recipeUnit),to:tg?tg.name:t,k:tg?tg.k:NaN,factor:tg?tg.factor:NaN,oldLabels:oldLabels(i),targets:baseChangeTargets(i),
  counts:{recipes:A(doc.recipes).filter(own).length,recipeVersions:A(doc.recipeVersions).reduce((a,v)=>a+A(v.lines).filter(own).length,0),prices:A(doc.ingredientPriceHistory).filter(own).length,prepared:A(doc.preparedItems).reduce((a,p)=>a+A(p.components).filter(own).length,0),
   counts:A(inv?.stocktakes).reduce((a,s)=>a+A(s.lines).filter(own).length,0),receipts:n('stockReceipts',own),waste:n('wasteRecords',w=>w.type!=='menu'&&w.itemId===id)+n('consumptionRecords',w=>w.type!=='menu'&&w.itemId===id),
   movements:n('inventoryMovements',own),invoices:A(inv?.purchaseInvoices).reduce((a,x)=>a+A(x.lines).filter(own).length,0),beverage:A(inv?.beverageDailyControls).reduce((a,c)=>a+A(c.lines).filter(own).length,0)}}}
function changeBaseUnit(doc,ctx,{id,to,reason,changeId}){const i=A(doc.ingredients).find(x=>x.id===id);if(!i)throw Error('قلم پیدا نشد');if(!S(reason))throw Error('دلیل تغییر لازم است');
 const pl=changeBaseUnitPlan(doc,null,id,to);if(!pl.ok)throw Error(pl.why);const {k,from}=pl,t=pl.to,UK=E().UK,olds=pl.oldLabels.map(UK),isOld=u=>!S(u)||olds.includes(UK(u)),before=clone(i);
 const mul=x=>x===''||x===null||x===undefined||!Number.isFinite(Number(x))?x:R9(Number(x)*k),div=x=>x===''||x===null||x===undefined||!Number.isFinite(Number(x))?x:R9(Number(x)/k),c={recipes:0,recipeVersions:0,prices:0,prepared:0};
 // the item: purchase pack, other units (the new base leaves the list, the old base joins it), stock levels
 if(S(i.purchaseUnit)&&Z(i.packageQuantity)>0)i.packageQuantity=UK(i.purchaseUnit)===UK(t)?1:mul(i.packageQuantity);
 i.countingUnits=A(i.countingUnits).filter(u=>UK(u.name)!==UK(t)).map(u=>({...u,factor:mul(u.factor),updatedAt:ctx.at}));
 const renames=A(i.baseUnitRenames);i.recipeUnit=t;delete i.baseUnitRenames;
 if(UK(i.purchaseUnit)!==UK(from)&&!E().unitFactor(i,from))i.countingUnits.push({id:pcUid('CU',i.countingUnits),name:from,factor:k,active:true,def:k>=1?{a:from,q:k,b:t}:{a:t,q:R9(1/k),b:from},createdAt:ctx.at,updatedAt:ctx.at});
 for(const f of ['reorderPoint','standardUsagePerDriver'])if(i[f]!==undefined)i[f]=mul(i[f]);
 i.baseUnitChanges=[...A(i.baseUnitChanges),{id:S(changeId)||`BUC-${Date.now()}`,from,to:t,k,at:ctx.at,by:ctx.actor,reason:S(reason),...(renames.length?{renamesBefore:renames}:{})}];i.updatedAt=ctx.at;
 // recipes (a line written in a unit keeps it: entryUnit/entryQuantity), versions, formulas, price history
 for(const r of A(doc.recipes))if(r.ingredientId===id){r.quantity=mul(r.quantity);c.recipes++}
 for(const v of A(doc.recipeVersions))for(const l of A(v.lines))if(l.ingredientId===id){l.quantity=mul(l.quantity);if(S(l.recipeUnit)&&isOld(l.recipeUnit))l.recipeUnit=t;c.recipeVersions++}
 for(const p of A(doc.preparedItems))for(const x of A(p.components))if(x.ingredientId===id&&isOld(x.unit)){x.quantity=mul(x.quantity);x.unit=t;c.prepared++}
 for(const h of A(doc.ingredientPriceHistory))if(h.ingredientId===id&&isOld(h.recipeUnit)){if(Z(h.packageQuantity)>0)h.packageQuantity=mul(h.packageQuantity);if(h.unitCostToman!==undefined)h.unitCostToman=div(h.unitCostToman);if(S(h.recipeUnit))h.recipeUnit=t;c.prices++}
 ctx.auditExtra={entityId:id,from,to:t,k,reason:S(reason),changeId:S(changeId),counts:c,before};return{id,code:i.code,name:i.name,from,to:t,k,counts:c}}

/* ---------- recipe campaign (APP_REVIEW P-06): items without a recipe, by sales ---------- */
// words of a name for matching: normalised, without filler words; «Iced/آیس/سرد» kept apart as a variant word
const CAMP_STOP=new Set(['و','با','بدون','ویژه','مخصوص','رایو','کافه','سایز','بزرگ','کوچک','جونیور','تک','نفره','دونفره']);
const nameWords=s=>NORM(s).replace(/[()-_/.,،+]/g,' ').split(' ').filter(w=>w&&!CAMP_STOP.has(w)&&!/^d+$/.test(w));
// items with a recipe that look like this one (shared name words, same category); best first
function similarItems(doc,menuId,n=5){const m=A(doc.menuItems).find(x=>x.id===menuId);if(!m)return[];const mw=new Set(nameWords(m.name)),has=new Set(A(doc.recipes).map(r=>r.menuItemId));
 return A(doc.menuItems).filter(x=>x.id!==menuId&&has.has(x.id)).map(x=>{const xw=nameWords(x.name),common=xw.filter(w=>mw.has(w)).length,union=new Set([...xw,...mw]).size||1,cat=S(x.category)&&x.category===m.category;
  const score=common/union+(cat?0.25:0)+(common&&(NORM(x.name).includes(NORM(m.name))||NORM(m.name).includes(NORM(x.name)))?0.3:0)-(x.status==='غیرفعال'?0.1:0);return{id:x.id,name:x.name,category:x.category||'',lines:recipeLines(doc,x.id).length,score,common}})
  .filter(o=>o.common>0||o.score>=0.25).sort((a,b)=>b.score-a.score||String(a.name).localeCompare(String(b.name),'fa')).slice(0,n)}
// lines of another item's current recipe, ready for the recipe form / saveRecipe
function copyLines(doc,fromId){return recipeLines(doc,fromId).map(r=>r.preparedItemId?{preparedItemId:r.preparedItemId,quantity:Z(r.quantity),notes:S(r.notes)}:{ingredientId:r.ingredientId,quantity:Z(r.quantity),notes:S(r.notes),...(r.entryUnit?{entryUnit:r.entryUnit,entryQuantity:Z(r.entryQuantity)}:{})})}
// ready-made goods sold as they are (cake, bottled drink): catalog items whose name matches the menu item (BL-044)
function directCandidates(doc,menuId,n=5){const m=A(doc.menuItems).find(x=>x.id===menuId);if(!m)return[];const mk=NORM(m.name),mw=new Set(nameWords(m.name));
 return A(doc.ingredients).filter(i=>recipeCapable(i)&&i.status!=='غیرفعال').map(i=>{const ik=NORM(i.name),iw=nameWords(i.name),common=iw.filter(w=>mw.has(w)).length,cover=common/Math.max(iw.length,mw.size||1),score=ik===mk?2:(ik.includes(mk)||mk.includes(ik))&&cover>0.5?1+cover:common/(new Set([...iw,...mw]).size||1);return{id:i.id,name:i.name,code:i.code||'',unit:i.recipeUnit||'',score,common}})
  .filter(o=>o.score>=0.5).sort((a,b)=>b.score-a.score).slice(0,n)}
// temporary approximate cost of an item without a recipe (manual cost): shown as «بهای دستی», never deducts stock
function setApproxCost(doc,ctx,{menuId,cost,note}){const m=A(doc.menuItems).find(x=>x.id===menuId);if(!m)throw Error('آیتم منو پیدا نشد');const v=S(cost)===''?0:N(cost);if(!(v>=0))throw Error('بهای تقریبی معتبر نیست');
 if(v>0&&Z(m.currentPriceToman)>0&&v>Z(m.currentPriceToman)*1.5)throw Error('بهای تقریبی بیش از ۱٫۵ برابر قیمت فروش است؛ عدد را بررسی کنید');
 const before={manualCostToman:Z(m.manualCostToman),manualCostEnabled:m.manualCostEnabled===true};if(before.manualCostToman===v&&before.manualCostEnabled===(v>0))throw Error('تغییری داده نشده است');
 Object.assign(m,{manualCostToman:v,manualCostEnabled:v>0});ctx.auditExtra={entityId:menuId,before,after:{manualCostToman:v},...(S(note)?{note:S(note)}:{})};return{menuId,cost:v,hasRecipe:recipeLines(doc,menuId).length>0}}
window.MenuWrite={retirePlan,removeFromRecipes,retireIngredient,carryPricePlan,carryPrices,unitsPlan,bulkUnits,labelPriced,restoreIngredient,mergeSuggestions,mergeScore,placeholderCode,recordPrepVersion,prepVersions,mergedTarget,mergePrice,DENSITY_STD,densityList,densityFor,saveDensityList,mergeFactor,mergePlan,mergeIngredients,preparedDeletePlan,deletePreparedItem,similarItems,copyLines,directCandidates,setApproxCost,nameWords,unitUsage,unitList,saveUnitList,renameTargets,renameBaseUnitPlan,renameBaseUnit,baseChangeTargets,changeBaseUnitPlan,changeBaseUnit,onlinePricePlan,applyOnlinePrices,bulkIngredients,TYPE_STD,typeLabels,groupType,CATALOG_STD,classifyItem,catalogPlan,applyCatalogStructure,saveTypeSettings,saveIngredientGroups,groupCounts,ingredientRefs,cleanupPlan,cleanupIngredients,prepCost:(doc,p)=>prepUnitCost(doc,new Map(A(doc.ingredients).map(i=>[i.id,i])),p),oilShare,setOilInRecipes,PREP_UNITS,preparedItemConversion,savePreparedItem,setLatestPrices,parsePriceSheets,NORM,ITEM_TYPES,DRIVERS,UNITS_DEFAULT,duplicateNames,nextIngredientCode,ingredientUsage,saveIngredient,requireSalesCode,setRequireSalesCode,menuNameDuplicate,saveMenuItem,removeMenuItem,unitCost,metrics,recipeLines,versionsOf,versionDrift,sameRecipe,snapshotLines,recipeCapable,priceStep,saveRecipe,changePrice,saveSettings,validPricing};
})();
