// Probe (BL-130, dev server memory only): turn on the closed storeroom in «تنظیمات انبار», record an issue with its receiver
// to «سالن», then a storeroom-only count on two days, and check the «مغایرت جدا» card and the issues list.
//   node tools/smoke.cjs tools/probes/store-parts.js 300
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),txt=s=>($(s)?.innerText||'').replace(/\s+/g,' ');
const modalOk=async()=>{const b=[...document.querySelectorAll('#pnModal .modal-foot .btn-primary, #pnModal .btn-primary')].pop();b.click();for(let i=0;i<40&&$('#pnModal')?.classList.contains('open');i++)await wait(300);await wait(1500)};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(1000);
 const t=InvEngine.CAL.today,y=InvEngine.CAL.k(InvEngine.CAL.i(t)-1),y2=InvEngine.CAL.k(InvEngine.CAL.i(t)-2);
 location.hash='#/inventory/settings';await wait(3000);const on=$('#csOn');out.settings=!!on;
 if(on){on.checked=true;const sd=$('#csStart');sd.value=y2;const mode=$('#csMode');mode.value='all';mode.dispatchEvent(new Event('change',{bubbles:true}));const pl=[...document.querySelectorAll('#csPlaces input')];if(pl.length&&!pl.some(x=>x.checked))pl[0].checked=true;$('#csSave').click();await wait(5000)}
 out.enabled=InvWrite.closedStore(InvControl.state.raw.inventory,InvControl.state.raw.pricing).enabled;
 // issue with receiver
 InvEntry.issue();await wait(1500);out.receiverField=!!$('#pnModal [name=receiver]');out.people=document.querySelectorAll('#isPeople option').length;out.sections=[...document.querySelectorAll('#pnModal [name=section] option')].map(o=>o.value).join('،');
 const item=InvWrite.closedStore(InvControl.state.raw.inventory,InvControl.state.raw.pricing).itemIds[0],ing=InvControl.state.raw.pricing.ingredients.find(i=>i.id===item);
 const sec=$('#pnModal [name=section]');sec.value='سالن';$('#pnModal [name=receiver]').value='آزمون تحویل‌گیرنده';
 const row=$('#isRows .iw-row');const it=row.querySelector('[data-f=item]');it.value=ing.name;it.dispatchEvent(new Event('change',{bubbles:true}));row.querySelector('[data-f=qty]').value='1';
 await modalOk();out.issueSaved=!!InvControl.state.raw.inventory.inventoryMovements.find(m=>m.movementType==='STORE_ISSUE'&&m.receivedByName==='آزمون تحویل‌گیرنده'&&m.section==='سالن');
 // two storeroom-only counts
 for(const [d,qv] of [[y2,'5'],[t,'3']]){InvEntry.partCount('STORE');await wait(1500);const m=$('#pnModal');m.querySelector('[name=date]').value=d;const r=m.querySelector(`[data-pc="${item}"] [data-q]`);r.value=qv;await modalOk()}
 out.partCounts=InvControl.state.raw.inventory.stocktakes.filter(s=>s.inventoryScope==='STORE').map(s=>s.date+':'+s.lines.length);
 location.hash='#/inventory/store';await wait(3500);const v=txt('#pnView');out.card=/مغایرت جدای انبار اصلی و تولید/.test(v);
 const card=[...document.querySelectorAll('#pnView .card')].find(c=>/مغایرت جدای انبار اصلی/.test(c.innerText));const tr=card&&[...card.querySelectorAll('tbody tr')].find(r=>r.innerText.includes(ing.name));out.row=tr?tr.innerText.replace(/\s+/g,' ').slice(0,200):'';
 out.issueList=/آزمون تحویل‌گیرنده/.test(v);out.engineIgnores=(InvControl.state.M.points.get(item)||[]).every(p=>!p.ids.some(id=>/^ST-STORE-/.test(id)));
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
