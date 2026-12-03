// Probe: «قیمت شرکتی» (label-priced) in Menu → pricing / settings: flagged items stay out of «بالاتر از هدف», a category
// ticked in settings takes all its items out, and the save round-trips. Local dev server only: saves stay in memory.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 const pr=()=>InvControl.state.raw.pricing,act=()=>pr().menuItems.filter(m=>m.status!=='غیرفعال'),M=m=>MenuWrite.metrics(pr(),m);
 const count=()=>{const x=act().map(M);return{over:x.filter(o=>o.over).length,fixed:x.filter(o=>o.fixed).length,fixedOver:x.filter(o=>o.fixed&&o.complete&&o.ratio>o.target).length}};
 out.before=count();
 location.hash='#/menu/pricing';await wait(2500);
 out.selectText=$('#mrPOnly')?.options[0].text;out.badgeRows=$$('.badge').filter(b=>b.textContent==='قیمت شرکتی').length;
 // pick the drinks category with the most items above target
 const byCat={};for(const m of act()){const x=M(m);if(x.over)byCat[m.category]=(byCat[m.category]||0)+1}
 const cat=Object.keys(byCat).filter(c=>/نوشیدنی|سرد|بطری/.test(c)).sort((a,b)=>byCat[b]-byCat[a])[0]||Object.keys(byCat)[0];out.cat=cat;out.catOver=byCat[cat];
 location.hash='#/menu/settings';await wait(2000);
 const cb=$$('[data-labelcat]').find(el=>el.dataset.labelcat===cat);out.checkbox=!!cb;cb.checked=true;
 window.confirm=m=>{out.confirm=m;return true};$('#mrSetSave').click();await wait(3000);
 out.saved=JSON.stringify(pr().settings.labelPriceCategories||[]);out.after=count();
 location.hash='#/menu/pricing';await wait(2000);out.selectAfter=$('#mrPOnly')?.options[0].text;
 location.hash='#/menu/items';await wait(2000);out.itemsKpi=$$('.kpi').map(k=>k.innerText.replace(/\s+/g,' ')).find(t=>/بالاتر از هدف/.test(t));
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
