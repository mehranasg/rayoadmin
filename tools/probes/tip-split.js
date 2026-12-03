// Probe (BL-116/117): cash report form → step 3 «تقسیم انعام بین نفرات»: add a row (amount = the tips, people on shift
// ticked), more than the tips is refused, save; payroll reads the split as a tip group of the day. Then «سایر پرداخت‌ها به
// پرسنل»: two titled rows paid now (outside payroll) and one row with the salary. Local dev server only: saves stay in memory.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 const CR=()=>InvControl.state.raw.cashreport,r=CashWrite.reports(CR()).filter(x=>CashWrite.tipTotal(x)>0&&!(x.tipSplits||[]).length).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
 out.report={date:r.date,tipToman:CashWrite.tipTotal(r)/10};
 location.hash='#/finance/cash';await wait(2500);window.confirm=m=>{(out.confirms=out.confirms||[]).push(m.slice(0,80));return true};window.alert=m=>{out.alert=String(m).slice(0,200)};
 CashReal.form(r.id);await wait(1000);$('#crSteps [data-step="2"]').click();await wait(300);
 out.boxShown=!$('#crTipBox').hidden;out.sumBefore=$('#crTipSum').innerText;
 for(let i=0;i<20&&!(window.PeopleReal?.doc?.());i++)await wait(300);await wait(400);
 $('#crTipAdd').click();await wait(300);const row=$('.cr-tip');out.chips=row.querySelectorAll('[data-tp]').length;out.onShift=row.querySelectorAll('[data-tp]:checked').length;
 if(out.onShift<2){const cs=[...row.querySelectorAll('[data-tp]')].filter(c=>!c.checked).slice(0,2-out.onShift);cs.forEach(c=>c.checked=true);row.querySelector('[data-tp]').dispatchEvent(new Event('change',{bubbles:true}))}
 out.amountDefault=P.num(row.querySelector('[name=ta]').value);out.share=row.querySelector('[data-tsh]').innerText;out.sumAfter=$('#crTipSum').innerText;
 // more than the tips: refused
 const ta=row.querySelector('[name=ta]');ta.value=String(out.amountDefault+100000);ta.dispatchEvent(new Event('input',{bubbles:true}));$('#crSteps [data-step="3"]').click();await wait(300);$('#crSave').click();await wait(2500);out.overErr=$('#iwErr').innerText;
 ta.value=String(out.amountDefault);ta.dispatchEvent(new Event('input',{bubbles:true}));$('#crSteps [data-step="3"]').click();await wait(300);out.summaryWarn=/تقسیم نشده/.test($('#crSum').innerText);
 $('#crSave').click();await wait(4000);
 const saved=CashWrite.reports(CR()).find(x=>x.id===r.id);out.saved={rows:(saved.tipSplits||[]).length,people:(saved.tipSplits||[])[0]?.participants.length,amountToman:(saved.tipSplits||[])[0]?.amount/10};
 const g=PayrollCore.allTipGroups(PeopleReal.doc()).filter(x=>x.cashReportId===r.id);out.payrollGroup={n:g.length,total:g[0]?.totalAmount,shares:g[0]&&PayrollCore.tipShares(g[0],PeopleReal.doc()).map(s=>s.amount)};
 // detail shows the split
 CashReal.detail(r.id);await wait(600);out.detailSplit=/تقسیم انعام/.test($('#pnModal').innerText);P.close();await wait(300);
 // payroll tips: the day is no longer «ثبت نشده»
 location.hash='#/people/tips';await wait(3000);const mSel=$('#tpM');if(mSel){const [y,m]=r.date.split('/');mSel.value=`${+y}/${+m}`;mSel.dispatchEvent(new Event('change',{bubbles:true}));await wait(1500)}
 const dayRow=$$('[data-tday]').find(x=>x.dataset.tday===r.date);out.dayRow=dayRow?.innerText.replace(/\s+/g,' ').slice(0,160);
 const ev=$$('#tpV [data-tv]').find(b=>b.dataset.tv==='entries');if(ev){ev.click();await wait(1200);out.entryReadOnly=/با ویرایش گزارش صندوق/.test($('#pnTab')?.innerText||document.body.innerText)}
 // other payments: two titled rows paid now
 location.hash='#/people/payments';await wait(2500);out.otherBtn=!!$('#pfOther');$('#pfOther').click();await wait(800);
 out.modes=$$('#opMode [data-om]').map(b=>b.innerText.trim());$('#opMode [data-om="paid"]').click();
 const ppl=[...$('#opRows [name=op]').options].filter(o=>o.value).slice(0,2).map(o=>o.value);
 const fill=(i,pid,t,a)=>{const rs=$$('.op-row');const x=rs[i];x.querySelector('[name=op]').value=pid;x.querySelector('[name=ot]').value=t;x.querySelector('[name=oa]').value=String(a);x.querySelector('[name=oa]').dispatchEvent(new Event('input',{bubbles:true}))};
 fill(0,ppl[0],'رساندن سفارش بیرون‌بر',150000);$('#opAdd').click();await wait(100);fill(1,ppl[1],'خرید فوری',80000);out.sum=$('#opSum').innerText;out.titles=$$('#opTitles option').length;
 const pay0=(PeopleReal.doc().payments||[]).length;$('#iwOk').click();await wait(3500);
 const np=(PeopleReal.doc().payments||[]).slice(pay0);out.paid=np.map(p=>({kind:p.reasonKind,type:p.type,title:p.title,amount:p.amount}));out.paidErr=$('#iwErr')?.innerText;
 // with the salary
 PayrollReal.other();await wait(800);out.defaultMode=$('#opMode .active')?.dataset.om;fill(0,ppl[0],'رساندن سفارش بیرون‌بر',120000);const pr0=(PeopleReal.doc().penaltiesRewards||[]).length;$('#iwOk').click();await wait(3500);
 out.item=(PeopleReal.doc().penaltiesRewards||[]).slice(pr0).map(x=>({type:x.type,reason:x.reason,amount:x.amount,status:x.status}));
 out.log=(PeopleReal.doc().changeLog||[]).filter(l=>l.action==='PAYROLL_OTHER_ADDED').length;
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
