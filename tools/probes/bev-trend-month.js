// Probe (read-only): «گزارش‌ها ← روند کسری نوشیدنی» opens on the current month; «خلاصهٔ مالک» keeps the last whole month;
// a month picked by the user is kept.   node tools/smoke.cjs tools/probes/bev-trend-month.js 200
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s);
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(1500);
 const sel=()=>$('#rpEnd')?.selectedOptions[0]?.innerText||$('#rpEnd')?.value;
 location.hash='#/reports/bevtrend';await wait(2500);out.today=InvEngine.CAL.today;out.bevMonth=sel();out.title=$('#pnView h2, #pnView .rp-title')?.innerText?.slice(0,80);
 location.hash='#/reports/owner';await wait(2500);out.ownerMonth=sel();
 const s=$('#rpEnd');if(s&&s.options.length>1){s.value=s.options[0].value;s.dispatchEvent(new Event('change'));await wait(1500)}out.picked=sel();
 location.hash='#/reports/bevtrend';await wait(2000);out.bevAfterPick=sel();
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
