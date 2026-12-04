// Probe: «امروز باید» — the invoice-price task opens that invoice's detail with the retry button. Writes nothing.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s);
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 location.hash='#/home';await wait(4000);const a=$('.hm-task[data-ti]');out.task=a?.innerText.trim().slice(0,60);if(a){a.click();await wait(3500);out.hash=location.hash;out.modal=$('#pnModal h2, #pnModal .modal-title')?.innerText;out.retry=!!$('#pnModal #pdRetry')}
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
