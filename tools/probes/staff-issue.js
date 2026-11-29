// Probe (BL-087 stage 2): the storekeeper's «حوالهٔ خروج از انبار» page in the staff app. Signs in as the first staff member
// (password read from the local copy, never printed), adds the storeIssues key to this session only, enables the closed
// storeroom in memory, saves one issue on the dev server (in memory only) and checks the beverage table fills «ورودی روز».
//   PAGE=staff.html NOSESSION=1 node tools/smoke.cjs tools/probes/staff-issue.js 300 390
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const shot=async n=>{window.__shotReq=n;for(let i=0;i<60&&window.__shotDone!==n;i++)await wait(200)};
const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))};
const load=async m=>InvEngine.unwrap(await (await fetch(InvEngine.API_ROOT+'Load?module='+m+'&_='+Date.now())).json());
try{window.confirm=()=>true;await wait(1500);const hr=await load('personnel'),p=hr.personnel.find(x=>x.status==='فعال'&&x.userAccess?.enabled===true&&x.username);
 p.userAccess.permissions={...(p.userAccess.permissions||{}),storeIssues:true,beverageControl:true};await fetch(InvEngine.API_ROOT+'Save?module=personnel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(hr)});
 const f=$('#stLogin');set(f.u,p.username);set(f.p,p.userPassword);f.requestSubmit();await wait(2500);
 for(let i=0;i<60&&!InvControl.ready();i++)await wait(500);await wait(1500);
 // enable the closed storeroom on the dev server (memory only) with the first beverage as a controlled item
 const inv=await load('inventory'),bev=(inv.settings?.beverageControl?.itemIds||[])[0];inv.settings.closedStore={enabled:true,startDate:'1405/09/01',itemIds:[bev],storePlaces:['انبار اصلی'],sections:['آشپزخانه','بار']};
 await fetch(InvEngine.API_ROOT+'Save?module=inventory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(inv)});InvControl.attach({...InvControl.state.raw,inventory:inv});await wait(500);
 out.home=$$('a,button').filter(x=>/حوالهٔ خروج/.test(x.innerText)).length;location.hash='#/s/issue';await wait(1500);out.page=$('.st-cta b')?.innerText;out.dbg={hash:location.hash,can:AdminAccess.staffCan('storeIssues'),cs:InvWrite.closedStore(InvControl.state.raw.inventory).enabled,src:InvControl.source(),view:$('#pnView')?.innerText.slice(0,120),toast:$('#toasts')?.innerText};await shot('staff-issue');
 InvEntry.issue();await wait(900);const r=$('#isRows .iw-row'),name=InvControl.state.M.ing.get(bev).name;set(r.querySelector('[data-f=item]'),$$('#isItems option')[0].value);await wait(200);set(r.querySelector('[data-f=qty]'),'24');
 const u=r.querySelector('[data-f=unit]');u.value=[...u.options].find(o=>o.value===InvControl.state.M.ing.get(bev).recipeUnit)?.value||u.value;set($('#pnModal [name=section]'),'بار');await shot('staff-issue-form');
 [...$$('#pnModal button')].find(b=>/ذخیره روی سرور/.test(b.innerText)).click();await wait(4000);
 const after=await load('inventory'),mv=(after.inventoryMovements||[]).filter(m=>m.movementType==='STORE_ISSUE');out.saved={n:mv.length,qty:mv[0]?.quantity,section:mv[0]?.section,by:!!mv[0]?.createdByPersonnelId,item:mv[0]?.itemNameSnapshot===name};
 out.list=$$('.st-row b').map(b=>b.innerText).slice(0,3);
 location.hash='#/s/bev';await wait(4500);const row=$$('[data-rbt-row]').find(x=>x.dataset.rbtItem===bev);out.bev={inflow:row?.querySelector('[data-rbt-f="inflow"]')?.value,who:row?.querySelector('[data-rbt-who]')?.textContent};await shot('staff-bev-inflow');
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
