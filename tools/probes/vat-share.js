// Probe (read-only, BL-131): sales keep their VAT, the VAT inside them is shown, every cost % is of the sales without VAT,
// and «پرت و ضایعات» is its own cost head.   node tools/smoke.cjs tools/probes/vat-share.js 240
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),txt=s=>($(s)?.innerText||'').replace(/\s+/g,' ');
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(1500);
 location.hash='#/reports/owner';for(let i=0;i<40&&!/سهم هزینه/.test(txt('#pnView'));i++)await wait(500);await wait(1500);
 const v=txt('#pnView');out.ownerCard=(v.match(/سهم هزینه‌ها از فروش[^.]*\.[^.]{0,120}/)||[''])[0].slice(0,300);out.kpiSales=(v.match(/فروش \(با ارزش افزوده\)[^٪]{0,160}٪[^؛]{0,20}/)||[''])[0];
 out.headsHasWaste=/پرت و ضایعات/.test(v);out.headsSub=/درصد از فروش بدون ارزش افزوده/.test(v);
 location.hash='#/reports/pnlp';await wait(3000);const pv=txt('#pnView');out.pnlRows=['فروش (با ارزش افزوده)','از آن: ارزش افزوده','فروش بدون ارزش افزوده (مبنای درصدها)','٪ فروش بی ارزش افزوده'].map(x=>x+': '+pv.includes(x));
 // the base row must read 100%
 const tr=[...document.querySelectorAll('#pnView tr')].find(r=>/مبنای درصدها/.test(r.innerText));out.baseRowPct=tr?[...tr.cells].map(c=>c.innerText).join(' | '):'';
 location.hash='#/finance/pnl';await wait(3000);const lv=txt('#pnView');out.ledger=['از آن: ارزش افزوده','فروش بدون ارزش افزوده (مبنای درصدها)'].map(x=>x+': '+lv.includes(x));
 const lt=[...document.querySelectorAll('#pnView tr')].find(r=>/مبنای درصدها/.test(r.innerText));out.ledgerBasePct=lt?[...lt.cells].map(c=>c.innerText).join(' | '):'';
 location.hash='#/home';await wait(2500);out.homeMat=(txt('#pnView').match(/٪ بهای مواد[^a-z]{0,40}/)||[''])[0];
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
