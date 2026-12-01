// Probe (BL-103..105): catalog price repair note and preview; issue form with «امروز / دیروز (دیشب)» and the beverage
// «ورودی روز» following a late issue. Local dev server only: saves stay in memory.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],txt=el=>el?.innerText.replace(/\s+/g,' ');
const close=()=>{const x=$$('#pnModal button').find(b=>/انصراف|بستن/.test(b.innerText));if(x)x.click()};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 // BL-103
 location.hash='#/base/catalog';await wait(3500);out.priceNote=txt([...$$('.note')].find(n=>/بستهٔ فاکتور/.test(n.innerText)))?.slice(0,160)||'(no note — owner? hash?)';
 if(window.CatalogReal?.priceFix){CatalogReal.priceFix();await wait(800);out.priceForm=txt($('#pnModal'))?.slice(0,260);out.priceRows=$('#pnModal table')?.tBodies[0]?.rows.length;close();await wait(300)}
 // BL-105 + BL-104: enable the closed store with all items, then a late issue of a beverage
 const inv=InvControl.state.raw.inventory,bev=(inv.settings?.beverageControl?.itemIds||[])[0];out.bevItem=bev;
 location.hash='#/inventory/settings';await wait(3000);const mode=$('#csMode');mode.value='all';mode.dispatchEvent(new Event('change'));if(!$('#csOn').checked)$('#csOn').click();$('#csStart').value='۱۴۰۵/۰۸/۰۱';
 if(!$$('#csPlaces input:checked').length){const p=$$('#csPlaces input').find(x=>/انبار/.test(x.value))||$$('#csPlaces input')[0];if(p)p.checked=true}$('#csSave').click();await wait(5000);
 const y=InvEngine.CAL.k(InvEngine.CAL.i(InvEngine.CAL.today)-1),rec=(InvControl.state.raw.inventory.beverageDailyControls||[]).find(r=>InvEngine.D(r.date)===y&&r.status!=='void');
 out.bevBefore=rec?(rec.lines.find(l=>l.ingredientId===bev)||{}).inflow:'(no record yesterday)';
 InvEntry.issue();await wait(900);out.whenButtons=$$('#isWhen [data-when]').map(b=>b.innerText.trim()+(b.classList.contains('btn-primary')?'*':''));out.hintToday=txt($('#isWhenHint'));
 $('#isWhen [data-when="1"]').click();await wait(200);out.dateAfter=$('#pnModal [name=date]').value;out.whenAfter=$$('#isWhen [data-when]').map(b=>b.classList.contains('btn-primary'));
 const name=InvControl.state.M.ing.get(bev)?.name,row=$('#isRows .iw-row'),it=row.querySelector('[data-f=item]');it.value=[...document.querySelectorAll('#isItems option')].map(o=>o.value).find(v=>v.startsWith(name))||name;it.dispatchEvent(new Event('change',{bubbles:true}));row.querySelector('[data-f=qty]').value='24';
 $$('#pnModal button').find(b=>/ذخیره روی سرور/.test(b.innerText)).click();await wait(5000);out.toast=$$('.toast').map(t=>t.innerText).join(' | ').slice(0,240);
 const rec2=(InvControl.state.raw.inventory.beverageDailyControls||[]).find(r=>InvEngine.D(r.date)===y&&r.status!=='void');out.bevAfter=rec2?(rec2.lines.find(l=>l.ingredientId===bev)||{}).inflow:'(no record)';
 location.hash='#/inventory/store';await wait(3000);const tb=[...$$('#pnTab table')].pop();out.issueHead=[...(tb?.tHead?.rows[0]?.cells||[])].map(c=>c.innerText.trim()).filter(Boolean);out.issueRow=txt(tb?.tBodies[0]?.rows[0])?.slice(0,160);
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
