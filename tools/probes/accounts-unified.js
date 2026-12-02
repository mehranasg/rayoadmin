// Probe BL-109: one account list in every form. Finance → accounts «مدیریت حساب‌ها» (one row per real account, uses,
// «حساب تازه»); the account select of an expense, a supplier payment and a staff payment; a supplier payment from
// «نقد نزد …» lands on that account (dev server, in-memory copy, never the real API).
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const shot=async n=>{window.__shotReq=n;for(let i=0;i<60&&window.__shotDone!==n;i++)await wait(200)};
const close=async()=>{const x=$$('#pnModal button').find(b=>/انصراف|بستن/.test(b.innerText));if(x)x.click();else P.close?.();await wait(400)};
const opts=name=>{const s=$(`#pnModal [name=${name}]`);return s?[...s.querySelectorAll('optgroup')].map(g=>g.label+': '+[...g.querySelectorAll('option')].map(o=>o.text).join(' | ')):null};
try{if(!/127\.0\.0\.1|localhost/.test(location.host))throw Error('only on the dev server');for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 window.confirm=()=>true;
 location.hash='#/finance/accounts';await wait(5000);
 const card=$$('#pnTab .card').find(c=>/مدیریت حساب‌ها/.test(c.innerText));out.manageRows=[...(card?.querySelectorAll('tbody tr')||[])].map(r=>[...r.cells].slice(0,5).map(c=>c.innerText.replace(/\s+/g,' ').trim()).join(' ¦ '));
 out.balanceRows=[...($$('#pnTab .card').find(c=>/^حساب‌ها/.test(c.querySelector('h2,h3')?.innerText||''))?.querySelectorAll('tbody tr')||[])].map(r=>r.cells[0].innerText.replace(/\s+/g,' ').trim()+' ¦ '+r.cells[1].innerText);
 await shot('accounts-unified');
 $('#amNew')?.click();await wait(700);out.newKinds=$$('#pnModal [data-nk]').map(b=>b.innerText.trim());await shot('accounts-new');await close();
 $('#acTr')?.click();await wait(800);out.transfer=opts('from');await close();
 location.hash='#/finance/ledger';await wait(3500);$('#lgExp')?.click();await wait(900);out.expense=opts('acc');await shot('accounts-expense');await close();
 // supplier payment from cash held by a partner
 PurchaseReal.paymentForm();await wait(1200);out.supplier=opts('loc');
 const sel=(n,re)=>{const s=$(`#pnModal [name=${n}]`),o=[...s.options].find(o=>re.test(o.text));if(o){s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}))}return o?.value};
 const sup=$('#pnModal [name=sup]');const so=[...sup.options].find(o=>o.value&&o.value!=='MISC');sup.value=so.value;sup.dispatchEvent(new Event('change',{bubbles:true}));await wait(500);
 const key=sel('loc',/نقد نزد مهران/);out.pickedKey=key;$('#pnModal [name=amount]').value='12345';$('#pnModal [name=ref]').value='probe-'+Date.now();await shot('accounts-supplier');
 const okb=$$('#pnModal .modal-foot button').find(b=>/روی سرور|ثبت/.test(b.innerText));okb?.click();for(let i=0;i<40;i++){await wait(300);if(!$('#pnModal.open'))break}await wait(800);out.saveErr=$('#pnModal.open')?($('#iwErr')?.textContent||'modal still open'):'';
 const p=A=>A.filter(x=>x.accountKey===key).at(-1);const pay=p(InvControl.state.raw.inventory.supplierPayments||[]);out.saved=pay&&{loc:pay.paymentLocationId,acc:pay.accountKey,name:pay.paymentLocationNameSnapshot};
 const L=FinanceWrite.accountLedger(LedgerReal.ledgerSrc()).find(r=>r.key===key);out.ledgerHasIt=!!L?.moves.some(m=>m.ref===pay?.id&&m.amount<0);
 // staff payment
 if(window.PayrollReal?.pay){location.hash='#/people/payroll';await wait(3000);try{PayrollReal.pay();await wait(1200);out.payroll=opts('acc')}catch(e){out.payrollErr=String(e)}await close()}
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
