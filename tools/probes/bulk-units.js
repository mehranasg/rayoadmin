// Probe (BL-128, dev server memory only): catalog → select 3 items → «واحدها». The «همه» row writes a big unit to every row,
// the preview lists the changes; one row gets a wrong pack (error shown, save blocked), then fixed and saved.
//   node tools/smoke.cjs tools/probes/bulk-units.js 200
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
try{if(!/127\.0\.0\.1|localhost/.test(location.host))throw Error('only on the dev server');for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 location.hash='#/inventory/catalog';await wait(3500);
 // pick items bought by کیلوگرم with base گرم (a pack error is easy to make) plus two others
 const ing=InvControl.state.raw.pricing.ingredients,kg=ing.find(i=>i.status!=='غیرفعال'&&i.purchaseUnit==='کیلوگرم'&&i.recipeUnit==='گرم');
 const ids=[kg.id,...$$('#catTable [data-sel]').map(b=>b.dataset.sel).filter(id=>id!==kg.id).slice(0,2)];
 const sel=window.CatalogReal;for(const id of ids){const b=$(`#catTable [data-sel="${CSS.escape(id)}"]`);if(b){b.click();await wait(150)}}
 if($$('#catTable tr.sel').length<ids.length){out.note='kg item not on the first page; used visible rows only'}
 $('[data-bk=units]').click();await wait(1200);const m=$('#pnModal');out.rows=m.querySelectorAll('[data-bu]').length;
 const all=m.querySelector('[data-all=bn]');all.value='کارتن';all.dispatchEvent(new Event('change',{bubbles:true}));await wait(100);
 const ap=m.querySelector('[data-all=bp]');ap.value='۱۰';ap.dispatchEvent(new Event('change',{bubbles:true}));await wait(800);
 out.bigAll=[...m.querySelectorAll('[data-bu] [data-f=bn]')].map(x=>x.value).join('،');out.prev1=m.querySelector('#buPrev').innerText.replace(/\s+/g,' ').slice(0,300);
 const tr=m.querySelector(`[data-bu="${CSS.escape(kg.id)}"]`);if(tr){const pk=tr.querySelector('[data-f=pk]');pk.value='900';pk.dispatchEvent(new Event('change',{bubbles:true}));await wait(800);out.errShown=/نه 900|است، نه/.test(m.querySelector('#buPrev').innerText);
  $('#iwOk').click();await wait(800);out.blocked=$('#iwErr')?.innerText||'';pk.value='۱۰۰۰';pk.dispatchEvent(new Event('change',{bubbles:true}));await wait(600);
  const cnt=tr.querySelector('[data-f=cnt]');out.cntOpts=[...cnt.options].map(o=>o.value||'پیش‌فرض').join('،');cnt.value='کارتن';cnt.dispatchEvent(new Event('change',{bubbles:true}));await wait(600)}
 $('#iwOk').click();for(let i=0;i<40&&$('#pnModal')?.classList.contains('open');i++)await wait(300);await wait(1200);
 const after=InvControl.state.raw.pricing.ingredients.filter(i=>ids.includes(i.id));out.saved=after.map(i=>`${i.name}: ${(i.countingUnits||[]).filter(u=>u.name==='کارتن').map(u=>u.factor).join()} cnt=${i.countUnit||''}`);
 const log=(InvControl.state.raw.pricing.changeLog||[]).slice(-1)[0];out.audit=(InvControl.state.raw.pricing.changeLog||[]).filter(l=>l.action==="CATALOG_BULK_UNITS").map(l=>(l.auditExtra?.count??l.details?.count??"?")+"/"+Object.keys(l).join("+"));
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
