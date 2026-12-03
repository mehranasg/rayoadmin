// Probe: انبار ← فروش ← «ثبت دستی اقلام اسنپ»: the button shows only for Snapp; the form adds two items (one twice), shows the
// total, saves one Snapp sales period with entryMode manual (negative-stock warning confirmed if it shows); a second entry
// for the same range is blocked. Local dev server only: saves stay in memory.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s);
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 const inv=()=>InvControl.state.raw.inventory,pr=()=>InvControl.state.raw.pricing;
 location.hash='#/inventory/sales';await wait(2500);
 out.hiddenForSepidz=$('#slManual')?.hidden;
 const src=$('#slSrc');src.value='SNAPP';src.dispatchEvent(new Event('change',{bubbles:true}));out.shownForSnapp=$('#slManual')&&!$('#slManual').hidden;
 // a free range far in the future so no Snapp period overlaps
 $('#slFrom').value='1406/12/01';$('#slTo').value='1406/12/07';$('#slManual').click();await wait(800);
 out.modal=!!$('#slmItem');const opts=[...document.querySelectorAll('#slmList option')].map(o=>o.value);out.options=opts.length;
 const put=(v,q)=>{$('#slmItem').value=v;$('#slmQty').value=q;$('#slmAdd').click()};
 put(opts[0],'۳');put(opts[1],'2');put(opts[0],'1');await wait(200);
 out.rows=document.querySelectorAll('[data-slq]').length;out.sum=$('#slmSum').textContent;
 put('چیزی که نیست','1');out.badPickErr=$('#iwErr').textContent;
 const before=(inv().salesPeriods||[]).length;window.confirm=m=>{out.confirm=m;return true};
 $('#iwOk').click();await wait(2500);if($('#iwNeg')){out.negShown=true;$('#iwOk').click();await wait(2500)}
 const sp=(inv().salesPeriods||[]).at(-1);out.saved=(inv().salesPeriods||[]).length-before;
 out.rec={src:sp.salesSource,mode:sp.entryMode,from:sp.from,to:sp.to,lines:sp.lines.length,q:sp.lines.map(l=>l.quantity).join('+')};
 out.log=(inv().changeLog||[]).filter(l=>l.action==='SALES_MANUAL_ENTERED').length;
 // again for the same range: blocked
 const src2=$('#slSrc');src2.value='SNAPP';src2.dispatchEvent(new Event('change',{bubbles:true}));$('#slFrom').value='1406/12/03';$('#slTo').value='1406/12/03';$('#slManual').click();await wait(800);
 out.blocked=/ثبت ممکن نیست/.test($('#iwOk')?.textContent||'');
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
