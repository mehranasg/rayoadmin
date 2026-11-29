// Probe (BL-098): «تطبیق با انبارگردانی: انبار اصلی + یخچال‌ها» on the beverage page — rows and their split. Read only.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $$=s=>[...document.querySelectorAll(s)];
const shot=async n=>{window.__shotReq=n;for(let i=0;i<60&&window.__shotDone!==n;i++)await wait(200)};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);location.hash='#/inventory/beverage';await wait(3500);
 const f=document.querySelector('#bvF');if(f){f.value='1405/08/01';f.dispatchEvent(new Event('change'));await wait(1500)}
 const c=$$('.card').find(x=>/انبار اصلی \+ یخچال/.test(x.querySelector('h2')?.innerText||''));out.title=c?.querySelector('h2')?.innerText;
 out.head=c?[...c.querySelectorAll('thead th')].map(t=>t.innerText.replace(/\s+/g,' ')):null;out.rows=c?[...c.querySelectorAll('tbody tr')].slice(0,8).map(r=>r.innerText.replace(/\s+/g,' ')):null;
 c?.scrollIntoView();await wait(300);await shot('bev-reconcile');out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
