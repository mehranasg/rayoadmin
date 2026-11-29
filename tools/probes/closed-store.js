// Probe (BL-087): «انبار بسته» — settings card, tab before and after enabling (in this page's memory only), issue form, the
// split table on a synthetic count pair with places. Nothing is saved.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const shot=async n=>{window.__shotReq=n;for(let i=0;i<60&&window.__shotDone!==n;i++)await wait(200)};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);const raw=InvControl.state.raw;
 location.hash='#/inventory/settings';await wait(2500);out.card={title:!!$$('.card h2').find(h=>/انبار بسته/.test(h.innerText)),rows:$$('#csList [data-cs-row]').length,places:$$('#csPlaces input').map(x=>x.value+(x.checked?'✓':''))};
 $('#csSuggest')?.click();await wait(400);out.card.afterSuggest=$('#csCount')?.innerText;$$('.card').find(c=>/انبار بسته/.test(c.querySelector('h2')?.innerText||''))?.scrollIntoView();await wait(300);await shot('cs-settings');
 location.hash='#/inventory/store';await wait(2000);out.off=$('.content .note')?.innerText.slice(0,60);
 // enable in memory with two A items and a synthetic count pair split by place
 const ids=raw.pricing.ingredients.filter(i=>i.status!=='غیرفعال').slice(0,2).map(i=>i.id),inv=raw.inventory;inv.settings.closedStore={enabled:true,startDate:'1405/09/01',itemIds:ids,storePlaces:['انبار اصلی'],sections:['آشپزخانه','بار']};
 inv.stocktakes.push({id:'QA-1',date:'1405/09/02',status:'approved',inventoryScope:'RAYO',lines:[{ingredientId:ids[0],actual:10,countParts:[{place:'انبار اصلی',base:8},{place:'یخچال آشپزخانه',base:2}]}]},
  {id:'QA-2',date:'1405/09/06',status:'approved',inventoryScope:'RAYO',lines:[{ingredientId:ids[0],itemNameSnapshot:'قلم آزمون',unitSnapshot:'کیلوگرم',unitCost:100000,baseDate:'1405/09/02',baseQuantity:10,purchaseQty:5,salesConsumption:4,wasteQty:0,otherOutQty:0,expected:11,actual:9,variance:-2,countParts:[{place:'انبار اصلی',base:6},{place:'یخچال آشپزخانه',base:3}]}]});
 inv.inventoryMovements.push({id:'ISS-QA',movementType:'STORE_ISSUE',ingredientId:ids[0],date:'1405/09/04',quantity:6,status:'posted',section:'آشپزخانه',itemNameSnapshot:'قلم آزمون',entryUnit:'کیلوگرم',entryQuantity:6,createdBy:'qa'});
 InvControl.attach({...raw});await wait(800);location.hash='#/inventory/stock';await wait(600);location.hash='#/inventory/store';await wait(2500);
 out.on={kpis:$$('.kpi').map(k=>k.innerText.replace(/\s+/g,' ').slice(0,60)),split:$$('.card tbody tr').slice(0,2).map(r=>r.innerText.replace(/\s+/g,' ')),action:!!$$('.page-actions button,.btn').find(b=>/ثبت حواله/.test(b.innerText))};await shot('cs-tab');
 InvEntry.issue();await wait(800);out.form={title:$('#pnModal .modal-head h2')?.innerText,opts:$$('#isItems option').length,sections:$$('#pnModal [name=section] option').map(o=>o.innerText)};await shot('cs-issue');
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
