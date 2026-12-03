// Probe: «بازگردانی از آرشیو» in the catalog item form: an archived item (first archived, not merged) shows the badge and the
// button, no delete button; clicking restores it (active, not archived, archiveHistory) and the save round-trips.
// Local dev server only: saves stay in memory.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s);
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 const pr=()=>InvControl.state.raw.pricing,it=id=>pr().ingredients.find(i=>i.id===id);
 const a=pr().ingredients.find(i=>i.isArchived&&!i.mergedInto&&/کعب/.test(i.name))||pr().ingredients.find(i=>i.isArchived&&!i.mergedInto);out.item=a&&a.code;
 out.merged=!!MenuWrite.restoreIngredient&&pr().ingredients.filter(i=>i.mergedInto).length;
 location.hash='#/base/catalog';await wait(2500);
 const row=document.querySelector(`[data-ing="${a.id}"]`);out.rowVisible=!!row;
 // the row is hidden under the default «فعال» filter; open the form the way a click does
 (row||(()=>{const t=document.createElement('tr');t.dataset.ing=a.id;t.className='click';$('#catTable table tbody')?.appendChild(t);return t})()).click();await wait(1200);
 out.badge=!!$('#pnModal')&&/آرشیو شده/.test($('#pnModal').innerText);out.btn=!!$('#ingRestore');out.delBtn=!!$('#ingDel');
 window.confirm=m=>{out.confirm=m;return true};$('#ingRestore').click();await wait(3500);
 const x=it(a.id);out.after={status:x.status,isArchived:!!x.isArchived,hist:(x.archiveHistory||[]).length,code:x.code===a.code};
 out.log=(pr().changeLog||[]).filter(l=>l.action==='CATALOG_ITEM_RESTORED').length;
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
