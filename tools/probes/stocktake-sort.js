// Probe: stocktakes tab — the list alone, one stocktake on its own view (back / previous / next), sorting «ارزش مغایرت»
// both ways (negatives correct, third click restores the order), start-quantity pencil, and the item modal with its
// count / start pencils and flow link. Opens forms only; writes nothing.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const close=async()=>{const x=$$('#pnModal button').find(b=>/انصراف|بستن/.test(b.innerText));if(x)x.click();else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));await wait(400)};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);
 location.hash='#/inventory/count';await wait(4000);
 const rows0=$$('[data-crd]');out.listRows=rows0.length;out.detailBeforePick=!!$('#crDetail');rows0[1]?.click();await wait(1500);
 out.detailAfterPick=!!$('#crDetail');out.listHidden=!$('[data-crd]');out.nav=$$('[data-crback],[data-crgo]').map(b=>b.innerText.trim());
 out.title=$('#crDetail h2, #crDetail h3')?.innerText;
 const tb=$$('#crDetail table.table').pop();const hs=[...tb.tHead.rows[0].cells];const i=hs.findIndex(h=>/ارزش مغایرت/.test(h.innerText));
 const vals=()=>[...tb.tBodies[0].rows].filter(r=>r.style.display!=='none'&&r.cells.length===hs.length).map(r=>P.num2(r.cells[i].innerText));
 const sorted=(a,d)=>a.every((v,k)=>!k||v===null||a[k-1]===null||(d>0?a[k-1]<=v:a[k-1]>=v));
 const o0=vals();hs[i].click();await wait(300);const o1=vals();hs[i].click();await wait(300);const o2=vals();hs[i].click();await wait(300);const o3=vals();
 out.sort={first:o1.slice(0,3),firstDesc:sorted(o1,-1),second:o2.slice(0,3),secondAsc:sorted(o2,1),thirdRestores:JSON.stringify(o3)===JSON.stringify(o0)};
 out.basePencils=$$('#crDetail [data-clb]').length;out.countPencils=$$('#crDetail [data-cle]').length;
 const bp=$('#crDetail [data-clb]');if(bp){bp.click();await wait(900);out.baseForm=$('#pnModal')?.innerText.replace(/\s+/g,' ').slice(0,160);await close()}
 const a=$('#crDetail [data-cri]');if(a){a.click();await wait(900);out.itemModal={title:$('#pnModal h2, #pnModal .modal-title')?.innerText,base:$$('#pnModal [data-cim=base]').length,cnt:$$('#pnModal [data-cim=cnt]').length,led:$$('#pnModal [data-cim=led]').length,foot:$('#pnModal tfoot')?.innerText.replace(/\s+/g,' ')};
  const c=$('#pnModal [data-cim=cnt]');if(c){c.click();await wait(900);out.itemCountForm=$('#pnModal')?.innerText.replace(/\s+/g,' ').slice(0,120);await close()}
  else await close();
  const a2=$('#crDetail [data-cri]');a2?.click();await wait(900);const l=$('#pnModal [data-cim=led]');if(l){l.click();await wait(900);out.ledger=$('#pnModal h2, #pnModal .modal-title')?.innerText}await close()}
 const nx=$('[data-crgo]');if(nx){const d=nx.dataset.crgo;nx.click();await wait(1000);out.navWorks=($('#crDetail h2, #crDetail h3')?.innerText||'').includes(P.fa(d))}
 $('[data-crback]')?.click();await wait(800);out.backToList=$$('[data-crd]').length===out.listRows&&!$('#crDetail');
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
