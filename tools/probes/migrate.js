// Probe: data move tool (app/migrate.html, BL-127) on a split test server (old path = local copy, new path empty).
//   SPLIT_NEW=1 PAGE=migrate.html node tools/smoke.cjs tools/probes/migrate.js 200
// Moves two modules, checks the result, the audit row on the new path, that the old path got no write, and that a
// module already on the new path is not ticked again.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const get=async(root,m)=>{const r=await fetch(root+'Load?module='+m+'&_='+Date.now());return{status:r.status,doc:r.ok?InvEngine.unwrap(await r.json()):null}};
try{const M=window.RayoMigrate;out.old=M.OLD.replace(location.origin,'');out.neu=M.NEW.replace(location.origin,'');
 for(let i=0;i<60&&!$$('#mgTable [data-m]').length;i++)await wait(300);
 out.ticked=$$('#mgTable [data-m]:checked').map(x=>x.dataset.m);out.runDisabledBeforeBackup=$('#mgRun').disabled;
 // the table is drawn again after each change: look the box up afresh every time
 for(const m of $$('#mgTable [data-m]').map(x=>x.dataset.m)){const c=$(`#mgTable [data-m="${m}"]`),want=['suppliers','pricing'].includes(m);if(c.checked!==want){c.checked=want;c.dispatchEvent(new Event('change',{bubbles:true}))}}
 out.tickedForRun=$$('#mgTable [data-m]:checked').map(x=>x.dataset.m);
 $('#mgBackup').click();await wait(300);out.runDisabledAfterBackup=$('#mgRun').disabled;
 window.confirm=()=>true;$('#mgRun').click();for(let i=0;i<100&&M.st.busy!==false||i<2;i++)await wait(300);await wait(500);
 out.results=$$('#mgTable tbody tr').map(tr=>tr.cells[1].innerText.split('\n')[0]+': '+tr.cells[4].innerText).filter(x=>!/: $/.test(x));
 const [oldP,newP,newInv]=await Promise.all([get(M.OLD,'pricing'),get(M.NEW,'pricing'),get(M.NEW,'inventory')]);
 const mig=d=>(d?.changeLog||[]).filter(x=>x.action==='DATA_MIGRATED');
 out.newPricingAudit=mig(newP.doc).map(x=>({actor:x.actor,from:x.from,to:x.to}));out.oldPricingAudit=mig(oldP.doc).length;
 out.newInventoryStatus=newInv.status;
 const strip=d=>{const c={...d};delete c.changeLog;delete c.meta;return c};out.sameExceptAudit=JSON.stringify(strip(oldP.doc))===JSON.stringify(strip(newP.doc));
 $('#mgCheck').click();for(let i=0;i<60&&M.st.busy;i++)await wait(300);await wait(300);
 out.tickedAfter=$$('#mgTable [data-m]:checked').map(x=>x.dataset.m);out.log=$('#mgLog').innerText.split('\n').slice(-3);
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
