// Probe (BL-108): owner report — «سرفصل هزینه‌ها — ماه به ماه» card, unreliable material cost marked (Aban 1405),
// shares card grouped by head, the heads form (opens, rows, category map) and finance settings suggestion button.
// Local dev server only; nothing is saved (the form is closed with «انصراف»).
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const shot=async n=>{window.__shotReq=n;for(let i=0;i<60&&window.__shotDone!==n;i++)await wait(200)};
const card=t=>$$('.card').find(c=>(c.querySelector('h2,h3,.card-title')?.innerText||'').includes(t));
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 location.hash='#/reports/owner';await wait(3000);for(let i=0;i<40&&!card('سرفصل هزینه‌ها');i++)await wait(500);
 // one month: Aban 1405
 $('#rpN [data-n="1"]')?.click();await wait(1500);const s2=$('#rpEnd');out.monthSelect=!!s2;if(s2){s2.value='1405/08';s2.dispatchEvent(new Event('change'))}await wait(3000);for(let i=0;i<40&&!card('سرفصل هزینه‌ها');i++)await wait(500);
 const hc=card('سرفصل هزینه‌ها');out.headsCard=!!hc;
 if(hc){out.headRows=[...hc.querySelectorAll('tbody tr')].map(tr=>tr.cells[0].innerText.split('\n')[0]);out.cols=[...hc.querySelectorAll('thead th')].map(th=>th.innerText.trim());
  out.matRowStruck=!!hc.querySelector('tbody tr span[style*="line-through"]');out.unreliableNote=/قابل اعتماد نیست/.test(hc.innerText);out.noteMentionsGrams=/گرم به‌جای کیلو/.test(hc.innerText);out.emptyHeads=(hc.innerText.match(/بدون هزینهٔ ثبت‌شده[^.]*/)||[''])[0]}
 const sc=card('سهم هزینه‌ها از فروش خالص');out.sharesLabels=sc?[...sc.querySelectorAll('.hbar-l,.hb-l,b,span')].map(x=>x.innerText).filter(t=>/اجاره|انرژی|بهای مواد|حقوق/.test(t)).slice(0,6):null;out.sharesNote=sc?/قابل اعتماد نیست/.test(sc.innerText):null;
 hc?.scrollIntoView();await shot('cost-heads-card');
 // the heads form
 const btn=hc&&[...hc.querySelectorAll('button')].find(b=>/سرفصل‌ها و بازهٔ هدف/.test(b.innerText));out.formBtn=!!btn;
 if(btn){btn.click();for(let i=0;i<30&&!$('#pnModal');i++)await wait(150);await wait(400);const m=$('#pnModal');out.formOpened=!!m;
  if(m){out.formHeads=m.querySelectorAll('#chH tr[data-h]').length;out.formSums=m.querySelectorAll('#chH tr[data-s]').length;out.formCats=[...m.querySelectorAll('#chC tr[data-c]')].map(tr=>tr.dataset.c+'→'+tr.querySelector('select').selectedOptions[0].text).slice(0,20);
   m.querySelector('#chAdd').click();await wait(200);out.addedRow=m.querySelectorAll('#chH tr[data-custom]').length;await shot('cost-heads-form');
   m.querySelector('[data-hdel]')?.click();await wait(100);out.afterDel=m.querySelectorAll('#chH tr[data-custom]').length;
   (m.querySelector('[data-close]'))?.click();await wait(400);out.closed=!$('#pnModal')}}
 // P&L of Aban: flags mention the material check
 try{const r=LedgerReal.monthPnl('1405/08');out.pnlMatLevel=r.matCheck.level;out.pnlFlags=r.flags.filter(f=>/بهای مواد/.test(f)).map(f=>f.slice(0,90))}catch(e){out.pnlErr=String(e)}
 // finance settings: suggestion button fills the textarea only
 location.hash='#/finance/finset';await wait(2500);const sg=$('#fsSug');out.suggestBtn=!!sg;if(sg){const t=$('[name=exp]'),before=t.value.split('\n').length;sg.click();await wait(300);out.suggestAdded=t.value.split('\n').length-before;out.suggestTail=t.value.split('\n').slice(before)}
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
