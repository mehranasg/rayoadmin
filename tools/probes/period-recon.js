// Probe (read-only, BL-136): «انبار ← تطبیق دوره». First every input from the app (1405/06/01 morning → 1405/07/01 morning),
// then an opening count and a sales file made here as Excel files (one bad row each).
//   node tools/smoke.cjs tools/probes/period-recon.js 300
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),txt=s=>($(s)?.innerText||'').replace(/\s+/g,' ');
const setVal=(sel,v)=>{const x=$(sel);x.value=v;x.dispatchEvent(new Event('change',{bubbles:true}))};
const upload=async(sel,name,aoa)=>{const X=await P.loadXLSX(),wb=X.utils.book_new();X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(aoa),'S');const buf=X.write(wb,{type:'array',bookType:'xlsx'}),dt=new DataTransfer();dt.items.add(new File([buf],name));const inp=$(sel);inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));await wait(1500)};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(1500);
 location.hash='#/inventory/recon';await wait(2500);out.tab=!!$('#rcRun');
 setVal('#rcOD','1405/06/01');await wait(400);setVal('#rcCD','1405/07/01');await wait(400);
 for(const k of ['open','close','sales'])setVal(`[data-rmode="${k}"]`,'system'),await wait(300);
 out.range=(txt('#pnView').match(/فروش، خرید و پرتی از [^)]*\)/)||[''])[0];
 $('#rcRun').click();await wait(4000);const v=txt('#pnView');
 out.kpis=['فروش بدون ارزش افزوده','مصرف استاندارد (رسپی)','انبار (خالص)','ناخالص مواد'].map(x=>x+': '+v.includes(x));
 out.bridge=(v.match(/بهای واقعی مواد[^%٪]{0,60}٪/)||[''])[0];out.warn=(v.match(/پیش از استناد:.{0,300}/)||[''])[0];
 const tb=[...document.querySelectorAll('#pnView .card')].find(c=>/قلم به قلم/.test(c.innerText));out.itemRows=tb?tb.querySelectorAll('tbody tr').length:0;
 // files: an opening count and a sales file
 const pr=InvControl.state.raw.pricing,ing=pr.ingredients.filter(i=>i.code&&i.status!=='غیرفعال').slice(0,2),mi=pr.menuItems.find(m=>m.code&&m.status!=='غیرفعال');
 setVal('[data-rmode="open"]','file');await wait(400);
 await upload('[data-rfile="open"]','open.xlsx',[['شمارش ابتدا'],['کد کالا','نام کالا','مقدار شمارش'],[ing[0].code,ing[0].name,'5'],[ing[1].code,'','۲٫۵'],['ZZZ-NONE','قلم ناموجود','1']]);
 out.openStatus=(txt('#pnView').match(/۱\. شمارش ابتدا.{0,260}?ردیف خطا/)||[''])[0].slice(-60);out.badCard=/ردیف‌های ردشدهٔ فایل شمارش ابتدا/.test(txt('#pnView'));
 setVal('[data-rmode="sales"]','file');await wait(400);
 await upload('#rcSales','sales.xlsx',[['کد کالا','نام کالا','تعداد','مبلغ فروش'],[mi.code,mi.name,'30','3300000'],['987654321','ناشناس آزمون','2','100']]);
 out.salesFiles=document.querySelectorAll('[data-rsdel]').length;
 $('#rcRun').click();await wait(4000);const w=txt('#pnView');out.after=(w.match(/فروش بدون ارزش افزوده [^ ]+ [^ ]+/)||[''])[0];out.unmatchedCard=/ردیف‌های فایل فروش بدون آیتم منو/.test(w);
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
