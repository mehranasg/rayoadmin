// Probe: انبار ← کنترل نوشیدنی: picking an earlier date that has a saved record loads its values into the table; a future
// date is refused. Uses the date picker («دیروز») and typing. Read only (no save).
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s);
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 const inv=()=>InvControl.state.raw.inventory,recs=(inv().beverageDailyControls||[]).filter(r=>r.status!=='void').map(r=>r.date).sort();
 out.lastSaved=recs.slice(-3);out.today=InvEngine.CAL.today;
 location.hash='#/inventory/beverage';await wait(3000);
 out.hasTable=!!$('#rbtDate');out.initialDate=$('#rbtDate')?.value;out.status0=$('#rbtStatus,.rbt-status,[id^=rbtSt]')?.textContent;
 const filled=()=>[...document.querySelectorAll('[data-rbt-f]')].filter(x=>x.value!=='').length;out.filled0=filled();
 // type a saved date
 const d=recs.filter(x=>x<out.today).at(-1);out.tried=d;const el=$('#rbtDate');el.focus();el.value=d;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));await wait(3000);
 out.afterType={date:el.value,filled:filled(),status:document.querySelector('#rbtForm')?.innerText.slice(0,200)};
 // picker: «دیروز»
 el.blur();await wait(100);el.focus();await wait(300);const b=document.querySelector('.dp-pop [data-dpn="1"]');out.picker=!!b;if(b){b.click();await wait(3000);out.afterPicker={date:el.value,filled:filled()}}
 // future
 el.value='1406/01/01';el.dispatchEvent(new Event('change',{bubbles:true}));await wait(800);out.afterFuture=el.value;
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
