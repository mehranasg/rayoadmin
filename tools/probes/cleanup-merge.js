// Probe: «پاک‌سازی اقلام بدون استفاده» shows «پیشنهاد ادغام»; a suggestion opens the merge form with the suggested item kept,
// and after the merge the clean-up opens again. Local dev server only: saves stay in memory.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],txt=el=>el?.innerText.replace(/\s+/g,' ');
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 location.hash='#/base/catalog';await wait(3500);CatalogReal.cleanupForm?CatalogReal.cleanupForm():$$('button').find(b=>/پاک‌سازی/.test(b.innerText))?.click();await wait(1500);
 out.box=txt($('#pnModal details'))?.slice(0,300);const btns=$$('#pnModal [data-mg]');out.buttons=btns.length;
 const b=btns.find(x=>/موزارلا/.test(x.innerText))||btns[0];out.clicked=txt(b);b.click();await wait(1200);
 out.mergeTitle=txt($('#pnModal .modal-title, #pnModal h3'))?.slice(0,120);out.keep=$('#pnModal [name=keep]')?.selectedOptions[0]?.innerText;out.newName=$('#pnModal [name=nn]')?.value;
 const fac=$('#pnModal [data-fac]');if(fac&&!fac.value){fac.value='1';fac.dispatchEvent(new Event('input',{bubbles:true}))}
 const save=$$('#pnModal button').find(x=>/ذخیره|ادغام روی سرور|اجرا/.test(x.innerText)&&!/انصراف/.test(x.innerText));out.saveLabel=save?.innerText;save?.click();await wait(7000);
 out.toast=$$('.toast').map(t=>t.innerText).join(' | ').slice(0,240);out.after=txt($('#pnModal .modal-title, #pnModal h3'))?.slice(0,80);out.buttonsAfter=$$('#pnModal [data-mg]').length;
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
