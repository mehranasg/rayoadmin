// Probe (dev server memory only, BL-140): counts tab → opening row → «تکمیل افتتاحیه»: the form shows the lines already in the
// opening, two new items are typed and saved; the opening has them and the later count is recalculated.
//   node tools/smoke.cjs tools/probes/opening-fill.js 300
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
try{if(!/127\.0\.0\.1|localhost/.test(location.host))throw Error('only on the dev server');for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(800);
 const inv=()=>InvControl.state.raw.inventory,op=()=>inv().stocktakes.find(s=>s.status==='approved'&&s.baselineBoundary==='START');out.opening=op()&&`${op().date} ${op().lines.length}`;
 location.hash='#/inventory/count';await wait(4000);const b=$('[data-crofill]');out.button=!!b;if(!b)throw Error('no opening button');b.click();await wait(1800);
 const m=$('#pnModal');out.title=m.querySelector('.modal-head, h3')?.innerText.trim();out.info=($('#iwInfo')?.innerText||'').replace(/\s+/g,' ').slice(0,120);out.dateRO=m.querySelector('[name=date]')?.readOnly;
 const have=new Set(op().lines.map(l=>l.ingredientId)),ins=[...m.querySelectorAll('#iwList [data-c]')].filter(x=>!have.has(x.dataset.c));out.prefilled=[...m.querySelectorAll('#iwList [data-c]')].filter(x=>have.has(x.dataset.c)&&x.value!=='').length;
 const pick=ins.slice(0,2);for(const [k,x] of pick.entries()){x.value=String(k+3);x.dispatchEvent(new Event('input',{bubbles:true}))}const ids=pick.map(x=>x.dataset.c);
 window.confirm=()=>true;$('#iwOk').click();for(let i=0;i<60&&$('#pnModal')?.classList.contains('open');i++)await wait(300);await wait(1500);
 const o=op();out.after=`${o.lines.length} lines`;out.added=ids.map(id=>o.lines.find(l=>l.ingredientId===id)?.actual);out.toast=$$('.toast').map(t=>t.innerText).slice(-1);
 out.audit=(inv().changeLog||[]).some(l=>l.action==='OPENING_COUNT_COMPLETED');out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
