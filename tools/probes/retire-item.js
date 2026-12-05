// Probe (dev server memory only, BL-138): «حذف یا انتقال قلم».
//  1) counts tab: item search above the stocktake list → «شمارش‌ها» / «گردش»;
//  2) catalog list: the «آخرین شمارش» button opens the item's counts;
//  3) an item in active recipes with stock → «خرید تنخواه»: removed from the recipes, stock written off, item NON_STOCK;
//  4) another stocked item → «انتقال به دارایی‌ها»: asset made, item archived with its id.
//   node tools/smoke.cjs tools/probes/retire-item.js 300
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const closeM=async()=>{const x=$$('#pnModal button').find(b=>/انصراف|بستن/.test(b.innerText));if(x)x.click();else P.close();await wait(400)};
const saveM=async()=>{$('#iwOk').click();for(let i=0;i<80&&$('#pnModal')?.classList.contains('open');i++)await wait(300);await wait(1500)};
try{if(!/127\.0\.0\.1|localhost/.test(location.host))throw Error('only on the dev server');for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(800);
 const R=()=>InvControl.state.raw,pr=R().pricing,M=InvControl.state.M,oh=new Map(InvEngine.positions(M,InvEngine.CAL.today).map(r=>[r.id,r.qty]));
 const used=new Map;for(const r of pr.recipes||[]){const m=(pr.menuItems||[]).find(x=>x.id===r.menuItemId);if(r.ingredientId&&m&&m.status!=='غیرفعال')used.set(r.ingredientId,(used.get(r.ingredientId)||0)+1)}
 const prepUse=new Set((pr.preparedItems||[]).filter(p=>p.status!=='غیرفعال'&&!p.isArchived).flatMap(p=>(p.components||[]).map(c=>c.ingredientId)));
 const ok1=i=>!i.isArchived&&i.status!=='غیرفعال'&&i.itemType!=='NON_STOCK'&&!prepUse.has(i.id);
 const A1=pr.ingredients.find(i=>ok1(i)&&used.get(i.id)>=1&&(oh.get(i.id)||0)>0.01&&(pr.recipes||[]).filter(r=>r.menuItemId===(pr.recipes.find(x=>x.ingredientId===i.id)||{}).menuItemId).length>1);
 const B1=pr.ingredients.find(i=>ok1(i)&&i!==A1&&!used.get(i.id)&&(oh.get(i.id)||0)>0.01);
 out.picked={petty:A1&&`${A1.name} recipes ${used.get(A1.id)} stock ${(+oh.get(A1.id)).toFixed(2)}`,asset:B1&&`${B1.name} stock ${(+oh.get(B1.id)).toFixed(2)}`};
 // 1) counts tab finder
 location.hash='#/inventory/count';await wait(4000);const qq=$('#crQ');out.finderBox=!!qq;if(qq&&A1){qq.value=A1.name.split(' ')[0];qq.dispatchEvent(new Event('input',{bubbles:true}));await wait(900);out.finderRows=$$('#crHost [data-crl]').length;const lg=$('#crHost [data-crl]');if(lg){lg.click();await wait(900);out.ledgerTitle=$('#pnModal .modal-head, #pnModal h3')?.innerText.trim().slice(0,60);await closeM()}}
 // 2) catalog: counts button
 location.hash='#/inventory/catalog';await wait(3500);out.cntBtns=$$('#catTable [data-cnts]').length;const cb=$('#catTable [data-cnts]');if(cb){cb.click();await wait(900);out.cntModal=($('#pnModal')?.innerText||'').replace(/\s+/g,' ').slice(0,80);out.delInCounts=$$('#pnModal [data-cim=del]').length;await closeM()}
 // 3) petty
 if(A1){await CatalogReal.deleteItem(A1.id);await wait(1200);const m=$('#pnModal');out.formHas={dest:m.querySelectorAll('[name=dest]').length,rec:!!m.querySelector('[name=rtRec]'),wo:!!m.querySelector('[name=rtWo]'),counts:!!$('#rtCounts')};
  m.querySelector('[name=dest][value=petty]').click();m.querySelector('[name=dest][value=petty]').dispatchEvent(new Event('change',{bubbles:true}));await wait(300);out.pettyOk=$('#iwOk').innerText.trim();out.pettyNote=($('#rtState')?.innerText||'').replace(/\s+/g,' ').slice(0,200);
  await saveM();const a=R().pricing.ingredients.find(i=>i.id===A1.id);out.petty={type:a.itemType,status:a.status,tracked:a.inventoryTracked,retiredTo:a.retiredTo,inRecipes:(R().pricing.recipes||[]).filter(r=>r.ingredientId===A1.id).length,inActiveRecipes:(R().pricing.recipes||[]).filter(r=>r.ingredientId===A1.id&&(R().pricing.menuItems||[]).find(x=>x.id===r.menuItemId)?.status!=='غیرفعال').length,
   writeOff:(R().inventory.consumptionRecords||[]).filter(c=>c.itemId===A1.id&&c.eventType==='OTHER_AUTHORIZED'&&c.date===InvEngine.CAL.today&&c.status!=='void').length,audit:(R().pricing.changeLog||[]).some(l=>l.action==='CATALOG_ITEM_RETIRED')}}
 // 4) asset
 if(B1){await CatalogReal.deleteItem(B1.id);await wait(1500);const m=$('#pnModal'),r=m.querySelector('[name=dest][value=asset]');r.click();r.dispatchEvent(new Event('change',{bubbles:true}));await wait(300);out.assetBox=$('#rtAsset')?.style.display!=='none'&&!!m.querySelector('[name=aName]');
  await saveM();const b=R().pricing.ingredients.find(i=>i.id===B1.id);out.asset={archived:!!b.isArchived,assetId:b.assetId,retiredTo:b.retiredTo};
  const ad=InvEngine.unwrap(await (await fetch(InvEngine.API_ROOT+'Load?module=assets&_='+Date.now())).json());const as=(ad.assets||[]).find(x=>x.id===b.assetId);out.assetRow=as&&{name:as.name,itemId:as.itemId===B1.code,mode:as.trackingMode,qty:as.initialQuantity}}
 out.toast=$$('.toast').map(t=>t.innerText).slice(-2);out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
