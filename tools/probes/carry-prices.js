// Probe (dev server memory only): catalog → «قیمت از دادهٔ قبلی». Five priced items lose their price on the current path; the
// old path («RayoData») answers with the original catalog (fetch override, since the dev server has one store for both
// paths). The form lists them as «قابل انتقال»; the five are carried and get their price back with source «carry».
//   node tools/smoke.cjs tools/probes/carry-prices.js 240
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
try{if(!/127\.0\.0\.1|localhost/.test(location.host))throw Error('only on the dev server');for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(800);
 const API=InvEngine.API_ROOT,orig=InvEngine.unwrap(await (await fetch(API+'Load?module=pricing&_='+Date.now())).json()),keep=JSON.stringify(orig);
 const doc=JSON.parse(keep),picked=doc.ingredients.filter(i=>!i.isArchived&&i.status!=='غیرفعال'&&Number(i.lastPurchasePriceToman)>0).slice(0,5);out.picked=picked.map(i=>i.name+': '+i.lastPurchasePriceToman);
 const was=new Map(picked.map(i=>[i.id,Number(i.lastPurchasePriceToman)]));picked.forEach(i=>{i.lastPurchasePriceToman=0;i.lastPurchaseSource='';i.lastPurchaseInvoiceId=''});
 await fetch(API+'Save?module=pricing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(doc)});InvControl.attach({...InvControl.state.raw,pricing:doc,source:'live'});
 const f0=window.fetch;window.fetch=(u,o)=>/\/RayoData\/Load\?module=pricing/i.test(String(u))?Promise.resolve(new Response(keep,{status:200,headers:{'Content-Type':'application/json'}})):f0(u,o);
 location.hash='#/inventory/catalog';await wait(3500);out.note=($$('#pnView .alert, #pnView .note').map(n=>n.innerText).find(t=>/آخرین قیمت خرید ندارد/.test(t))||'').replace(/\s+/g,' ').slice(0,120);
 CatalogReal.carryPrices();await wait(2500);const m=$('#pnModal');out.head=m?.querySelector('.alert, .note')?.innerText.replace(/\s+/g,' ').slice(0,220);out.boxes=m.querySelectorAll('[data-cp]').length;out.checked=m.querySelectorAll('[data-cp]:checked').length;
 m.querySelectorAll('[data-cp]').forEach(c=>c.checked=was.has(c.dataset.cp));m.dispatchEvent(new Event('change',{bubbles:true}));
 out.rows=picked.map(i=>m.querySelector(`[data-cp="${CSS.escape(i.id)}"]`)?.closest('tr').innerText.replace(/\s+/g,' ').slice(0,140));
 $('#iwOk').click();for(let i=0;i<40&&$('#pnModal')?.classList.contains('open');i++)await wait(300);await wait(1500);
 const now=InvControl.state.raw.pricing.ingredients.filter(i=>was.has(i.id));out.back=now.map(i=>`${i.name}: ${i.lastPurchasePriceToman} (${i.lastPurchaseSource}) ${Math.abs(i.lastPurchasePriceToman-was.get(i.id))<1?'=':'≠ '+was.get(i.id)}`);
 out.audit=(InvControl.state.raw.pricing.changeLog||[]).filter(l=>l.action==='PRICES_CARRIED_FROM_OLD_DATA').length;window.fetch=f0;
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
