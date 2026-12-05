// Probe (BL-139): count form → filter (one group, then class A) → «فرم خالی Excel» (rows captured from P.excelBook) →
// three triples filled for one item (two units, two places) → «ورود فرم پرشده» (P.readSheets stubbed) → the form shows them.
//   node tools/smoke.cjs tools/probes/count-sheet.js 200
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(800);
 location.hash='#/inventory/count';await wait(3500);let got=null;const xb=P.excelBook;P.excelBook=async(name,sheets)=>{got={name,sheets}};
 InvEntry.count();await wait(1500);const m=$('#pnModal');out.filter=!!m.querySelector('#csF');
 const all=async()=>{got=null;$('#iwXls').click();await wait(400);return got};
 let g=await all();out.allRows=g.sheets[0][1].length-1;out.head=g.sheets[0][1][0].join(' | ');
 const gb=m.querySelector('[data-csg]');gb.checked=true;gb.dispatchEvent(new Event('change',{bubbles:true}));out.label=$('#csFL').textContent;g=await all();out.groupRows=g.sheets[0][1].length-1;out.groupName=g.name;out.groupOk=g.sheets[0][1].slice(1).every(r=>r[2]===gb.dataset.csg);
 gb.checked=false;const ca=m.querySelector('[data-csc=A]');ca.checked=true;ca.dispatchEvent(new Event('change',{bubbles:true}));g=await all();out.classARows=g.sheets[0][1].length-1;ca.checked=false;
 g=await all();const rows=g.sheets[0][1],it=rows.slice(1).find(r=>String(r[3]).includes('،'));out.item=it&&it.slice(0,4).join(' / ');const places=InvWrite.countPlaces(InvControl.state.raw.inventory);
 const filled=rows.map(r=>r.slice());const k=filled.indexOf(filled.find(r=>r[0]===it[0]&&r[1]===it[1]));filled[k][4]=places[0];filled[k][5]='۲';filled[k][7]=places[1]||places[0];filled[k][8]='3.5';filled[k][10]='جای-بی‌نام';filled[k][11]='1';
 P.excelBook=xb;const rs=P.readSheets;P.readSheets=async()=>[['شمارش',filled]];const fi=$('#iwF');Object.defineProperty(fi,'files',{value:[new File(['x'],'filled.xlsx')],configurable:true});fi.dispatchEvent(new Event('change'));await wait(1200);P.readSheets=rs;
 out.fileNote=($('#iwFile')?.innerText||'').replace(/\s+/g,' ').slice(0,260);
 out.errs=__errs;await wait(200);const pre0=$('#pnModal');out.formShowsItem=!!pre0&&pre0.innerText.includes(it[1])}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
