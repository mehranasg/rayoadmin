// Probe (BL-113/114/115): desk «ثبت سریع ← فروش روز» opens the one-day sales form (a day with Sepidz sales shows «ثبت شده»
// and no file button; the Snapp manual form opens for a free day); the «خلاصهٔ روز» card shows the five numbers and the
// day select redraws it; the beverage table loads a saved date on typing (no blur) and on Enter (no save), and the
// shortage sheet day modal has «ویرایش شمارش این روز». Local dev server; nothing saved.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s);
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 const inv=()=>InvControl.state.raw.inventory,M=()=>InvControl.state.M;
 location.hash='#/home';await wait(3000);
 // day summary card
 out.sumCard=!!$('#hmSum');out.sumText=$('#hmSum')?.innerText.replace(/\s+/g,' ').slice(0,400);
 const sel=$('#hmSumDay');if(sel){sel.value=sel.options[2].value;sel.dispatchEvent(new Event('change',{bubbles:true}));await wait(400);out.sumAfter=$('#hmSum')?.innerText.replace(/\s+/g,' ').slice(0,300);out.selKept=$('#hmSumDay')?.value===sel.options[2].value}
 const ds=DashboardReal.daySummary(InvEngine.CAL.k(InvEngine.CAL.i(InvEngine.CAL.today)-1));out.summaryObj={has:ds.has,sale:Math.round(ds.sale||0),snapp:ds.snapp,recN:ds.recN,avg:ds.avg&&Math.round(ds.avg),variance:ds.variance,bev:ds.bev&&{units:ds.bev.units,value:Math.round(ds.bev.value),items:ds.bev.items.length}};
 out.night=DashboardReal.nightText(InvEngine.CAL.k(InvEngine.CAL.i(InvEngine.CAL.today)-1)).split('\n').slice(1,5);
 // sales day form from the shortcut
 const b=$('[data-daily="sales"]');out.shortcut=b?.innerText.trim();b.click();await wait(1200);
 out.salesModal=!!$('[name=sdDate]');const covered=M().sales.filter(s=>s.src==='SEPIDZ').map(s=>InvEngine.CAL.k(s.b)).sort().at(-1);out.coveredDay=covered;
 const di=$('[name=sdDate]');di.value=covered;di.dispatchEvent(new Event('input',{bubbles:true}));await wait(200);
 out.coveredText=$('#sdList')?.innerText.replace(/\s+/g,' ').slice(0,200);out.sepButton=!!$('[data-sdx="SEPIDZ"]');
 di.value='1406/01/05';di.dispatchEvent(new Event('input',{bubbles:true}));await wait(200);out.futureText=$('#sdList')?.innerText.trim();
 di.value='1404/01/05';di.dispatchEvent(new Event('input',{bubbles:true}));await wait(200);out.freeButtons=[!!$('[data-sdx="SEPIDZ"]'),!!$('[data-sdm]')];
 $('[data-sdm]').click();await wait(800);out.manualOpened=!!$('#slmItem');out.manualTitle=$('#pnModal .modal-head,#pnModal h2,#pnModal h3')?.innerText;
 P.close();await wait(200);
 // beverage date: typing loads without blur; Enter does not save
 const recs=(inv().beverageDailyControls||[]).filter(r=>r.status!=='void').map(r=>r.date).sort(),d1=recs.at(-1),d2=recs.at(-2);
 location.hash='#/inventory/beverage';await wait(3000);const el=$('#rbtDate'),filled=()=>[...document.querySelectorAll('[data-rbt-f]')].filter(x=>x.value!=='').length;
 const saves0=(inv().changeLog||[]).length;el.focus();el.value=d1;el.dispatchEvent(new Event('input',{bubbles:true}));await wait(2500);out.bevTyped={date:d1,filled:filled()};
 el.value=d2;el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));await wait(2500);out.bevEnter={date:d2,filled:filled(),tableDate:RayoBeverageControl.table.state().date,noSave:(inv().changeLog||[]).length===saves0};
 // shortage sheet → edit this day
 location.hash='#/reports/bevtrend';await wait(3000);const cs=[...document.querySelectorAll('#rpBevSheet [data-bs-col]')],cell=cs.at(-1);out.sheetCell=!!cell;
 if(cell){cell.click();await wait(800);out.editBtn=!!$('#bsEdit');if($('#bsEdit')){$('#bsEdit').click();await wait(3500);out.afterEdit={hash:location.hash,date:$('#rbtDate')?.value,filled:filled()}}}
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
