// Probe (BL-110): «تکمیل رسپی‌ها» filters (همهٔ آیتم‌ها shows complete recipes too) and a new catalog item added from the
// recipe form itself; the form stays open and the new item lands in the row. Local dev server only: saves stay in memory.
//   node tools/smoke.cjs tools/probes/recipe-new-item.js 300
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const shot=async n=>{window.__shotReq=n;for(let i=0;i<60&&window.__shotDone!==n;i++)await wait(200)};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(2000);
 location.hash='#/menu/campaign';await wait(2500);
 const cnt=async v=>{const s=$('#mcOnly');s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}));await wait(700);const t=$('#mcTable');return{rows:t.querySelectorAll('tbody tr').length,info:(t.innerText.match(/از [۰-۹0-9٬,]+/)||[''])[0],edit:t.querySelectorAll('button').length}};
 out.filters={};for(const v of ['todo','none','manual','incomplete','complete','all'])out.filters[v]=await cnt(v);
 out.allHasComplete=/کامل/.test($('#mcTable').innerText);await shot('campaign-all');
 // recipe form of an item that has a recipe
 const PR=InvControl.state.raw.pricing,has=new Set(PR.recipes.map(r=>r.menuItemId)),m=PR.menuItems.find(x=>x.status!=='غیرفعال'&&has.has(x.id));
 const n0=PR.ingredients.length;MenuEntry.recipe(m.id);await wait(1200);out.form={item:m.name,rows:$$('#pnModal .mr-row').length,newBtn:!!$('#mrNewBtn')};
 $('#mrAdd').click();await wait(200);const r=$$('#pnModal .mr-row').pop(),it=r.querySelector('[data-f=item]');it.value='تنباکو آزمایشی پروب';it.dispatchEvent(new Event('change',{bubbles:true}));await wait(400);
 out.missNote=$('#mrMiss')?.innerText.replace(/\s+/g,' ');$('#mrMiss [data-qnew]').click();await wait(400);
 const q=n=>$(`#mrNew [data-q=${n}]`);out.panel={name:q('name')?.value,ru:q('ru')?.value,pu:q('pu')?.value,pk:q('pk')?.value,pkRO:q('pk')?.readOnly};
 q('ru').value='گرم';q('ru').dispatchEvent(new Event('change'));q('pu').value='کیلوگرم';q('pu').dispatchEvent(new Event('change'));await wait(100);out.autoPack={pk:q('pk').value,ro:q('pk').readOnly};
 $('#mrNew [name=qprice]').value='650000';await shot('recipe-new-panel');$('#mrNew [data-qsave]').click();
 for(let i=0;i<40&&$('#mrNew').innerHTML;i++)await wait(250);await wait(300);
 const P2=InvControl.state.raw.pricing,ni=P2.ingredients.find(i=>i.name==='تنباکو آزمایشی پروب');
 out.saved={added:P2.ingredients.length-n0,code:ni?.code,unit:ni?.recipeUnit,pack:ni?.packageQuantity,type:ni?.itemType,cat:ni?.category,price:ni?.lastPurchasePriceToman,audit:(P2.changeLog||[]).some(x=>x.action==='CATALOG_ITEM_ADDED'&&x.from==='recipe-form')};
 out.after={modalOpen:!!$('#pnModal .mr-row'),rowItem:r.querySelector('[data-f=item]').value,unit:r.querySelector('[data-f=unit]').value,inList:[...$('#mrIngs').options].some(o=>o.value.startsWith('تنباکو آزمایشی پروب')),miss:$('#mrMiss').innerText.trim(),err:$('#iwErr')?.innerText};
 r.querySelector('[data-f=qty]').value='25';r.querySelector('[data-f=qty]').dispatchEvent(new Event('input',{bubbles:true}));await wait(300);out.cost=r.querySelector('[data-f=cost]').innerText.replace(/\s+/g,' ');await shot('recipe-new-done');
 // the toolbar button opens an empty panel; a duplicate name is refused before any save
 $('#mrNewBtn').click();await wait(300);q('name').value='تنباکو آزمایشی پروب';$('#mrNew [data-qsave]').click();await wait(500);out.dupErr=q('err')?.innerText;$('#mrNew [data-qcancel]').click();
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
