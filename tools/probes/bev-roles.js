// Probe (BL-133, dev server memory only): انبار ← کنترل نوشیدنی. «افراد این روز» above the table (save keeps a number typed
// in the table), the note of days with an issue but no «ورودی روز» (a date opens that day), and the report button that opens
// the table on the period's last day.   node tools/smoke.cjs tools/probes/bev-roles.js 240
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
try{if(!/127\.0\.0\.1|localhost/.test(location.host))throw Error('only on the dev server');for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(800);
 window.PeopleReal?.load?.();await wait(2500);
 // a storeroom issue of every beverage 3 days ago, straight into the dev server's memory, so the gaps note has something to show
 {const API=InvEngine.API_ROOT,doc=InvEngine.unwrap(await (await fetch(API+'Load?module=inventory&_='+Date.now())).json()),recDays=new Set((doc.beverageDailyControls||[]).filter(r=>r.status!=='void').map(r=>InvEngine.D(r.date)));let d3=InvEngine.CAL.k(InvEngine.CAL.i(InvEngine.CAL.today)-3);
  for(let k=2;k<58;k++){const x=InvEngine.CAL.k(InvEngine.CAL.i(InvEngine.CAL.today)-k);if(!recDays.has(x)){d3=x;break}}out.recDaysLast60=[...recDays].filter(x=>InvEngine.CAL.i(x)>=InvEngine.CAL.i(InvEngine.CAL.today)-60).length;
  (doc.settings?.beverageControl?.itemIds||[]).forEach((id,k)=>doc.inventoryMovements.push({id:'MOV-PROBE-'+k,movementType:'STORE_ISSUE',date:d3,ingredientId:id,quantity:24,status:'posted'}));
  await fetch(API+'Save?module=inventory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(doc)});out.issueDay=d3;
  const back=InvEngine.unwrap(await (await fetch(API+'Load?module=inventory&_='+Date.now())).json());out.issuesSaved=back.inventoryMovements.filter(m=>/^MOV-PROBE-/.test(m.id)).length;out.gapsCalc=InvWrite.bevInflowGaps(back,{itemIds:back.settings?.beverageControl?.itemIds||[],from:d3}).length}
 location.hash='#/inventory/beverage';await wait(4500);out.roles=$$('#bevRoles [data-bvr]').map(s=>s.dataset.bvr+':'+s.options.length);out.gaps=($('#bevGaps')?.innerText||'').replace(/\s+/g,' ').slice(0,260);
 const d=InvEngine.D(P.en($('#rbtDate').value));const typed=$('[data-rbt-row] [data-rbt-f="nonSale"]');if(typed){typed.value='7';typed.dispatchEvent(new Event('input',{bubbles:true}))}
 const sel=$('#bevRoles [data-bvr="nightCounter"]');const opt=sel&&[...sel.options].find(o=>o.value&&o.value!==sel.value);
 if(opt){sel.value=opt.value;sel.dispatchEvent(new Event('change',{bubbles:true}));await wait(200);out.btnOn=!$('#bvrSave').disabled;$('#bvrSave').click();await wait(4000);
  const rec=InvControl.state.raw.inventory.beverageDailyControls.find(r=>r.status!=='void'&&InvEngine.D(r.date)===d);out.saved=rec?.roles?.nightCounter?.name===opt.text;out.typedKept=typed?typed.value==='7':null;
  out.audit=(InvControl.state.raw.inventory.changeLog||[]).filter(l=>l.action==='BEVERAGE_ROLES_SET').length;out.btnOff=$('#bvrSave').disabled}
 const g=$('#bevGaps [data-bvg]');if(g){const gd=g.dataset.bvg;g.click();await wait(3500);out.gapOpened=InvEngine.D(P.en($('#rbtDate').value))===gd;out.gapInflowTitles=$$('[data-rbt-row] [data-rbt-f="inflow"]').filter(i=>/حوالهٔ انبار/.test(i.title)).length}
 location.hash='#/reports/'+(window.__bevRoute||'bevtrend');await wait(3500);const a=$$('#pnView a[href="#/inventory/beverage"]').find(x=>/جدول ثبت روزانه/.test(x.innerText));out.reportBtn=a?a.innerText.trim():'';
 if(a){a.click();await wait(4500);out.tableDate=$('#rbtDate')?.value}
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
