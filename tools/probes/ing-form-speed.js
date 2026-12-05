// Probe: how long the item edit form takes to open, and which helpers take the time (wrapped with timers).
//   node tools/smoke.cjs tools/probes/ing-form-speed.js 200
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s);
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(800);
 location.hash='#/inventory/catalog';await wait(3500);const T={};
 const wrap=(o,k,name)=>{if(!o||typeof o[k]!=='function')return;const f=o[k];o[k]=function(){const t=performance.now();try{return f.apply(this,arguments)}finally{T[name]=(T[name]||0)+performance.now()-t}}};
 wrap(window.PurchaseReal,'itemInvoiceCounts','itemInvoiceCounts');wrap(MenuWrite,'ingredientUsage','ingredientUsage');wrap(MenuWrite,'unitCost','unitCost');wrap(InvWrite,'unitsOf','unitsOf');wrap(MenuWrite,'similarItems','similarItems');wrap(InvEngine,'positions','positions');wrap(MenuWrite,'cleanupPlan','cleanupPlan');wrap(window.P,'modal','P.modal');wrap(window.RT||{},'icons','icons');
 const id=InvControl.state.raw.pricing.ingredients.find(i=>!i.isArchived&&(i.countingUnits||[]).length)?.id||InvControl.state.raw.pricing.ingredients[0].id;
 const rows=[...document.querySelectorAll('#catTable [data-ing]')];const tr=rows.find(r=>r.dataset.ing===id)||rows[0];
 const t0=performance.now();tr.click();for(let i=0;i<200&&!$('#pnModal.open, #pnModal')?.querySelector('[name=name]');i++)await wait(10);out.openMs=Math.round(performance.now()-t0);
 await wait(300);const typeIn=(name,ch)=>{const el=$('#pnModal [name='+name+']');const t=performance.now();for(const c of ch){el.value+=c;el.dispatchEvent(new Event('input',{bubbles:true}))}return Math.round((performance.now()-t)/ch.length*10)/10};
 out.keyMsName=typeIn('name','abcdefghij');out.keyMsWaste=typeIn('waste','1111');out.keyMsNotes=typeIn('notes','abcdefghij');out.timers=Object.fromEntries(Object.entries(T).map(([k,v])=>[k,Math.round(v)]));out.bodyHeight=$('#pnModal .modal-body')?.scrollHeight;out.fields=document.querySelectorAll('#pnModal .field').length;
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
