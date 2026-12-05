// Probe (BL-129, dev server memory only): انبار ← ورود. The «ورودهای بی‌قیمت و فاکتور خرید» card, «تطبیق ورود با فاکتور»
// (exact rows preselected) saved, then «خریدهای بی‌فاکتور» and one unlink.   node tools/smoke.cjs tools/probes/receipt-link.js 240
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const closeWait=async()=>{for(let i=0;i<60&&$('#pnModal')?.classList.contains('open');i++)await wait(300);await wait(1500)};
try{if(!/127\.0\.0\.1|localhost/.test(location.host))throw Error('only on the dev server');for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(800);
 const plan=PurchaseWrite.linkPlan(InvControl.state.raw.inventory,InvControl.state.raw.pricing);out.plan={pairs:plan.pairs.length,exact:plan.pairs.filter(x=>x.kind==='exact').length,orphans:plan.orphans.length};
 location.hash='#/inventory/receipt';await wait(3500);const card=$$('#pnView .card').find(c=>/ورودهای بی‌قیمت و فاکتور خرید/.test(c.innerText));out.card=card?card.innerText.replace(/\s+/g,' ').slice(0,260):'';
 $('[data-lk=match]').click();await wait(1500);const m=$('#pnModal');out.rows=m.querySelectorAll('[data-lkk]').length;out.checked=m.querySelectorAll('[data-lkk]:checked').length;out.count=$('#lkN')?.innerText;out.sample=[...m.querySelectorAll('tbody tr')].slice(0,3).map(r=>r.innerText.replace(/\s+/g,' '));
 $('#iwOk').click();await closeWait();const linked=InvControl.state.raw.inventory.stockReceipts.filter(r=>r.linkSource==='manual');out.linked=linked.length;out.priced=linked.every(r=>r.unitCostToman>0);
 const log=(InvControl.state.raw.inventory.changeLog||[]).filter(l=>l.action==='RECEIPTS_LINKED_TO_INVOICES');out.audit=log.length;
 await wait(1500);$('[data-lk=orph]')?.click();await wait(1500);out.orphans=$('#pnModal')?.innerText.replace(/\s+/g,' ').slice(0,300);$$('#pnModal [data-close]').pop()?.click();await wait(600);
 const u=$('[data-unl]');out.unlinkBtn=!!u;if(u){const id=u.dataset.unl;u.click();await wait(1000);$('#pnModal [name=reason]').value='آزمون';$('#iwOk').click();await closeWait();out.unlinked=!InvControl.state.raw.inventory.stockReceipts.find(r=>r.id===id).invoiceId}
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
