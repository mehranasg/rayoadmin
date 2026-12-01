// Probe (BL-107): Menu → pricing — clicking a row opens that item's recipe in place (like the items tab); the «تغییر قیمت»
// button in the row opens the price form, not the recipe. Local dev server only; nothing is saved.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const shot=async n=>{window.__shotReq=n;for(let i=0;i<60&&window.__shotDone!==n;i++)await wait(200)};
const modal=async()=>{for(let i=0;i<40&&!$('#pnModal');i++)await wait(150);await wait(300);return $('#pnModal')};
const close=async()=>{const m=$('#pnModal');if(!m)return;(m.querySelector('[data-close],.modal-close')||[...m.querySelectorAll('button')].find(b=>/انصراف|بستن/.test(b.innerText)))?.click();for(let i=0;i<20&&$('#pnModal');i++)await wait(150)};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 location.hash='#/menu/pricing';await wait(2500);const sel=$('#mrPOnly');if(sel){sel.value='all';sel.dispatchEvent(new Event('change'))}await wait(1500);
 const rows=$$('tr.click').filter(r=>r.closest('.card'));out.rows=rows.length;const r=rows[0];out.item=r?.cells[0].innerText.split('\n')[0];
 r.cells[2].click();const m=await modal();out.recipeOpened=!!m;out.modalTitle=m?.querySelector('h2,h3,.modal-title')?.innerText||'';out.titleHasItem=!!m&&m.innerText.includes(out.item);out.recipeRows=m?m.querySelectorAll('.mr-row').length:0;
 await shot('pricing-recipe');await close();out.closed=!$('#pnModal');
 const pb=[...rows[0].querySelectorAll('button')].find(b=>/تغییر قیمت/.test(b.innerText));out.priceBtn=!!pb;
 if(pb){pb.click();const m2=await modal();out.priceForm=m2?.innerText.includes('قیمت')&&!m2.querySelector('.mr-row');await close()}
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
