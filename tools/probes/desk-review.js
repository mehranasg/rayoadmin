// Probe: home desk (owner request 1405/09/13) — two health cards (no inventory variance / supplier debt), «ثبت سریع» above
// «خلاصهٔ روز», receipts by kind with takeaway, beverage chips, the units line of the beverage card, the invoice-price task
// link, and the manager review of a day (form, validation, a save on the dev server whose saves stay in memory).
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const close=async()=>{const x=$$('#pnModal button').find(b=>/انصراف|بستن/.test(b.innerText));if(x)x.click();await wait(400)};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 location.hash='#/home';await wait(4000);const v=$('#hmRoot');
 out.kpis=$$('#hmRoot .kpi').map(k=>k.querySelector('.kpi-label,small,span')?.innerText.trim()).slice(0,6);
 const titles=$$('#hmRoot .card').map(c=>c.querySelector('h2,h3')?.innerText.trim());out.cardOrder=titles;
 out.quickBeforeSummary=titles.indexOf('ثبت سریع')>-1&&titles.indexOf('ثبت سریع')<titles.indexOf('خلاصهٔ روز');
 out.summary=$('#hmSum')?.innerText.replace(/\s+/g,' ').slice(0,400);out.bevChips=$$('#hmSum .bev-chips .chip').length;
 const ch=document.getElementById('hmBev');out.bevSeries=ch&&window.echarts?echarts.getInstanceByDom(ch)?.getOption()?.series?.map(s=>s.name+':'+s.type):null;
 out.tasks=$$('.hm-task').map(a=>({t:a.innerText.trim().slice(0,90),ti:a.dataset.ti||'',day:a.dataset.day||''}));
 // a day with beverage records → review section
 const days=E2=InvEngine.beverageDaily(InvControl.state.M).map(x=>x.date).filter(d=>d<InvEngine.CAL.today).sort();const d=days.at(-1)||InvEngine.CAL.k(InvEngine.CAL.i(InvEngine.CAL.today)-1);out.day=d;
 const cell=$(`[data-day="${d}"]`);if(cell){cell.click();await wait(900);const m=$('#pnModal');out.reviewBox=!!$('#dcRvSave',m);out.reviewText=[...m.querySelectorAll('.mt')].map(x=>x.innerText).find(t=>/بررسی مدیر/.test(t))?.replace(/\s+/g,' ').slice(0,260);
  $('#dcRvS',m).value='followup';$('#dcRvSave',m).click();await wait(300);out.validation=$('#iwErr',m)?.innerText;
  $('#dcRvS',m).value='ok';$('#dcRvB',m).value='none';$('#dcRvN',m).value='آزمون probe';$('#dcRvSave',m).click();
  for(let i=0;i<40;i++){await wait(250);if(InvControl.state.raw.inventory.dayChecks?.some(x=>x.date===d&&x.review))break}
  const row=InvControl.state.raw.inventory.dayChecks?.find(x=>x.date===d);out.saved=row?.review?{status:row.review.status,bev:row.review.bev,note:row.review.note}:null;await wait(800);
  out.reopened=!!$('#pnModal #dcRvSave');out.badge=$('#pnModal')?.innerText.includes('بررسی و تأیید شد');await close();await wait(500);
  out.mark=!!$(`[data-day="${d}"] .dc-rv-ok`)}
 // purchase docs: price filter option
 location.hash='#/finance/docs';await wait(3000);out.priceOpt=$$('#pdOnly option').map(o=>o.value);out.priceKpi=$$('.kpi').find(k=>/قیمت اعمال/.test(k.innerText))?.innerText.replace(/\s+/g,' ');
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
