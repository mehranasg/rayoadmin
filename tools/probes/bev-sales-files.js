// Probe (BL-135): انبار ← کنترل نوشیدنی. A day with a one-day sales file shows the file's beverage sales on the «فروش» input
// (title; highlighted when the typed number differs). Then a beverage line with empty «فروش» is completed from the files
// by the follow-up save (dev server memory only).   node tools/smoke.cjs tools/probes/bev-sales-files.js 240
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s);
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(1000);
 location.hash='#/inventory/beverage';await wait(3000);const el=$('#rbtDate');out.hasTable=!!el;
 el.focus();el.value='1405/09/05';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));await wait(3500);
 out.sales=[...document.querySelectorAll('[data-rbt-row]')].map(r=>{const i=r.querySelector('[data-rbt-f="sales"]');return`${r.querySelector('b')?.innerText}: ${i?.value} | ${i?.title||''}${i?.style.background?' | HIGHLIGHT':''}`});
 // the follow-up save: empty the «فروش» of a synced day in memory, then run the same sync the page runs after a save
 const W=InvWrite,inv=JSON.parse(JSON.stringify(InvControl.state.raw.inventory)),rec=inv.beverageDailyControls.find(r=>r.status!=='void'&&InvEngine.D(r.date)==='1405/09/05');
 if(rec){const l=rec.lines.find(x=>/آب معدنی نیم/.test(x.itemNameSnapshot||''))||rec.lines[0];l.sales=null;const res=W.syncBevSales(inv,{actor:'probe',at:'now'},{dates:['1405/09/05'],pricing:InvControl.state.raw.pricing});out.sync=res.map(x=>`${x.name}: ${x.from} → ${x.to}`)}
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
