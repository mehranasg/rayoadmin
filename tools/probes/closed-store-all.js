// Probe: «تنظیمات انبار ← انبار بسته» in mode «همهٔ اقلام» (decision 1405/09/10), then the «انبار بسته» tab with the
// card «موجودی انبار اصلی — امروز», and the petty-cash stock-item note. Local dev server only: saves stay in memory.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 location.hash='#/inventory/settings';await wait(3000);
 const mode=$('#csMode');mode.value='all';mode.dispatchEvent(new Event('change'));await wait(400);
 out.groupsChecked=$$('#csGroups input:checked').map(x=>x.value);out.count=$('#csCount')?.innerText;
 out.tags=$$('#csList [data-tag]').map(x=>x.textContent).filter(Boolean).slice(0,3);
 const on=$('#csOn');if(!on.checked)on.click();$('#csStart').value='۱۴۰۵/۰۹/۰۱';
 if(!$$('#csPlaces input:checked').length){const p=$$('#csPlaces input').find(x=>/انبار/.test(x.value))||$$('#csPlaces input')[0];if(p)p.checked=true}
 $('#csSave').click();await wait(5000);out.toast=$$('.toast').map(t=>t.innerText).join(' | ').slice(0,160);
 out.saved=(({mode,excludeGroups,itemIds,enabled})=>({mode,excludeGroups,items:(itemIds||[]).length,enabled}))(InvControl.state.raw.inventory.settings.closedStore||{});
 location.hash='#/inventory/store';await wait(3500);
 out.storeCard=[...$$('#pnTab .card')].map(c=>c.innerText.replace(/\s+/g,' ')).find(t=>/موجودی انبار اصلی/.test(t))?.slice(0,400);
 out.storeRows=$$('#pnTab table').map(t=>t.tBodies[0]?.rows.length);
 location.hash='#/finance/petty';await wait(3000);
 if(window.PettyReal?.expense)PettyReal.expense();else{const b=$$('button').find(b=>/هزینه/.test(b.innerText));if(b)b.click()}
 await wait(1200);const nm=$('#pnModal .pc-line [data-f=name]');
 if(nm){const opt=[...document.querySelectorAll('#pcIng option')].map(o=>o.value).find(v=>/گوشت|شکر|روغن/.test(v));nm.value=opt||'';nm.dispatchEvent(new Event('change',{bubbles:true}));await wait(300);out.petty=$('#pcHint')?.innerText.slice(0,200)}else out.petty='no petty form';
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
