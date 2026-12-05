// Probe (BL-134): انبار ← مدیریت مصرف ← «اقلام مصرفی عمومی»: KPIs, heads against their band, items against the average of
// the 3 months before; the month selector and the search.   node tools/smoke.cjs tools/probes/consumables.js 240
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],T=s=>($(s)?.innerText||'').replace(/\s+/g,' ');
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(800);
 location.hash='#/inventory/consumption';await wait(4000);const tab=$('[data-cm-sub="ops"]');out.tab=!!tab;tab.click();await wait(4000);
 out.kpis=$$('#pnView .kpi').map(k=>k.innerText.replace(/\s+/g,' ')).slice(0,4);
 const cards=$$('#pnView .card').filter(c=>/به تفکیک/.test(c.innerText));out.heads=cards[0]?[...cards[0].querySelectorAll('tbody tr')].map(r=>r.innerText.replace(/\s+/g,' ')):[];
 out.items=cards[1]?cards[1].querySelectorAll('tbody tr').length:0;out.firstItem=cards[1]?.querySelector('tbody tr')?.innerText.replace(/\s+/g,' ');
 const sel=$('#cmMonth');if(sel&&sel.options.length>1){sel.value=sel.options[1].value;sel.dispatchEvent(new Event('change',{bubbles:true}));await wait(5000);out.prevMonth=sel.options[1].text;out.prevKpi=$$('#pnView .kpi')[0]?.innerText.replace(/\s+/g,' ');out.stillOps=!!$('#opsQ')}
 const q=$('#opsQ');if(q){q.value='کیسه';q.dispatchEvent(new Event('change',{bubbles:true}));await wait(2500);const c2=$$('#pnView .card').filter(c=>/به تفکیک قلم/.test(c.innerText))[0];out.search=c2?[...c2.querySelectorAll('tbody tr')].map(r=>r.innerText.replace(/\s+/g,' ').slice(0,60)):[]}
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
