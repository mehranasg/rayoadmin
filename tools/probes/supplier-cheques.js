// Probe BL-118: a cheque to a supplier — «چک به تأمین‌کننده» in purchases → payments, its fields, save; shown in finance →
// debts (due list and «چک‌ها»), «پاس شد» moves the bank account on that day (dev server, in-memory copy, never the real API).
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const shot=async n=>{window.__shotReq=n;for(let i=0;i<60&&window.__shotDone!==n;i++)await wait(200)};
const save=async re=>{const b=$$('#pnModal .modal-foot button').find(b=>re.test(b.innerText));b?.click();for(let i=0;i<40;i++){await wait(300);if(!$('#pnModal.open'))break}await wait(800);return $('#pnModal.open')?($('#iwErr')?.textContent||'modal still open'):''};
try{if(!/127\.0\.0\.1|localhost/.test(location.host))throw Error('only on the dev server');for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 window.confirm=()=>true;const E=InvEngine,T=E.CAL.today,due=E.CAL.k(E.CAL.i(T)+15);
 location.hash='#/finance/payments';await wait(4000);out.button=!!$$('button').find(b=>/چک به تأمین‌کننده/.test(b.innerText));
 PurchaseReal.paymentForm({method:'چک'});await wait(1200);out.chqVisible=!$('#pyChq').hidden;
 const sup=$('#pnModal [name=sup]'),so=[...sup.options].find(o=>o.value&&o.value!=='MISC');sup.value=so.value;sup.dispatchEvent(new Event('change',{bubbles:true}));await wait(400);
 const iv=$('#pnModal [name=inv]');iv.value='';iv.dispatchEvent(new Event('change',{bubbles:true}));
 $('#pnModal [name=amount]').value='1,234,000';$('#pnModal [name=chqNo]').value='777001';$('#pnModal [name=chqBank]').value='سامان';$('#pnModal [name=chqDue]').value=due;
 const loc=$('#pnModal [name=loc]');loc.value=[...loc.options].find(o=>/حساب اصلی رایو/.test(o.text))?.value||loc.value;await shot('cheque-form');
 out.saveErr=await save(/روی سرور/);const p=(InvControl.state.raw.inventory.supplierPayments||[]).find(x=>x.chequeNumber==='777001'&&x.status!=='void');out.saved=p&&{no:p.chequeNumber,due:p.chequeDueDate,st:p.chequeStatus,ref:p.reference,loc:p.paymentLocationId};
 const key=p&&(p.accountKey||'payment:'+p.paymentLocationId),bal=()=>FinanceWrite.accountLedger(LedgerReal.ledgerSrc()).find(r=>r.key===key)?.balance;const b0=bal();
 out.rowText=$$('#pyTable tbody tr').map(r=>r.innerText.replace(/\s+/g,' ')).find(t=>/777001/.test(t))?.slice(0,160);
 location.hash='#/finance/debts';await wait(3500);LedgerReal.st.dv='due';P.render();await wait(1200);out.inDue=!!$(`[data-sck="${p?.id}"]`);
 LedgerReal.st.dv='checks';P.render();await wait(1200);out.inChecks=$$('#pnTab tbody tr').map(r=>r.innerText.replace(/\s+/g,' ')).find(t=>/777001/.test(t));await shot('cheque-list');
 $(`[data-sck="${p?.id}"]`)?.click();await wait(1000);out.formTitle=$('#pnModal .modal-head')?.innerText.split('\n')[0];out.clearErr=await save(/روی سرور/);
 const p2=(InvControl.state.raw.inventory.supplierPayments||[]).find(x=>x.id===p?.id);out.after={st:p2?.chequeStatus,cleared:p2?.chequeClearedDate};out.bankDelta=Math.round((bal()||0)-(b0||0));
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
