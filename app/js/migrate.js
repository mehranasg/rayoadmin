/* =========================================================
   CAROS — migrate.js (app/migrate.html, BL-127)
   One-off move of the data modules from the old API path «RayoData» to the new path «rayonew» (InvEngine.API_ROOT).
   - Sign-in: owner (fixed users) or a full-access user of the OLD personnel module.
   - The owner picks the modules. A module that already has data on the new path is not ticked and needs a
     confirmation to be overwritten.
   - A backup (JSON file: chosen modules from the old path + any data already on the new path) must be downloaded first.
   - Per module: fresh Load from the old path → copy → audit row DATA_MIGRATED in changeLog (if the module keeps one)
     → Save on the new path → Load from the new path and compare with what was sent (all keys except «meta»).
   - Nothing is ever written to the old path.
   ========================================================= */
(function(){
'use strict';
const E=window.InvEngine,AA=window.AdminAccess,$=s=>document.querySelector(s);
const NEW=E.API_ROOT,OLD=NEW.replace(/\/rayonew\/$/i,'/RayoData/');
const MODULES=[['personnel','پرسنل و حقوق'],['suppliers','تأمین‌کنندگان'],['pricing','قیمت‌گذاری و رسپی'],['inventory','انبار و کنترل مصرف'],['cashreport','گزارش صندوق و تحلیل فروش'],['assets','اموال و دارایی'],['finance','مالی'],['survey','نظرسنجی'],['errorlog','لاگ خطا'],['sepidsaudit','Audit سپیدز'],['attendance','حضور و غیاب']];
const fa=n=>Number(n||0).toLocaleString('fa-IR'),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const st={user:'',rows:{},backedUp:false,busy:false};
const log=(t,cls)=>{const d=document.createElement('div');if(cls)d.style.color=cls==='bad'?'var(--danger,#c0392b)':'var(--success,#1e8e3e)';d.textContent=new Date().toLocaleTimeString('fa-IR')+' — '+t;$('#mgLog').appendChild(d)};

/* {ok:true,doc,size} | {ok:false,empty:true} (module not created on that path) | {ok:false,err} */
async function load(root,m){try{const r=await fetch(root+'Load?module='+m+'&_='+Date.now(),{cache:'no-store',credentials:'omit',headers:{Accept:'application/json'}});const text=await r.text();let o=null;try{o=JSON.parse(text)}catch(_){}
  if(!r.ok){if(r.status===404||(o&&o.code==='data_not_found'))return{ok:false,empty:true};return{ok:false,err:'HTTP '+r.status}}
  o=E.unwrap(o);if(o&&o.code&&o.message&&!o.meta)return /not.?found/i.test(o.code+o.message)?{ok:false,empty:true}:{ok:false,err:String(o.message).slice(0,120)};
  return{ok:true,doc:o,size:text.length}}catch(e){return{ok:false,err:e.message}}}
async function save(m,doc){const r=await fetch(NEW+'Save?module='+m,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json; charset=utf-8',Accept:'application/json, text/plain, */*'},body:JSON.stringify(doc)});if(!r.ok)throw Error('ذخیره: HTTP '+r.status)}
// key-order-free comparison of two module documents; «meta» is left out because the server may stamp it on Save
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.keys(v).sort().reduce((o,k)=>(o[k]=canon(v[k]),o),{}):v;
const same=(a,b)=>{const strip=o=>{const c={...(o||{})};delete c.meta;return c};return JSON.stringify(canon(strip(a)))===JSON.stringify(canon(strip(b)))};
const records=o=>Object.values(o||{}).filter(Array.isArray).reduce((s,a)=>s+a.length,0);
const info=r=>!r?'—':r.ok?`<span class="badge badge-success">دارد</span> <span class="muted">${fa(Math.round(r.size/1024))} KB · ${fa(records(r.doc))} رکورد${r.doc?.meta?.updatedAt?' · '+esc(String(r.doc.meta.updatedAt).slice(0,16).replace('T',' ')):''}</span>`:r.empty?'<span class="badge badge-neutral">خالی</span>':`<span class="badge badge-danger">خطا</span> <span class="muted">${esc(r.err)}</span>`;

function render(){const tb=$('#mgTable tbody');tb.innerHTML=MODULES.map(([m,l])=>{const r=st.rows[m];if(!r)return'';
  const can=r.old?.ok,dis=!can||st.busy?' disabled':'';
  return`<tr class="mg-row"><td><input type="checkbox" data-m="${m}"${r.pick?' checked':''}${dis}></td><td><b>${esc(l)}</b><div class="muted mg-addr">${m}</div></td><td>${info(r.old)}</td><td>${info(r.neu)}${r.neu?.ok?'<div class="muted" style="font-size:12px">انتخاب = بازنویسی</div>':''}</td><td>${r.result||''}</td></tr>`}).join('');
  const any=MODULES.some(([m])=>st.rows[m]?.pick);$('#mgBackup').disabled=!any||st.busy;$('#mgRun').disabled=!any||!st.backedUp||st.busy;$('#mgCheck').disabled=st.busy}

async function check(){st.busy=true;st.backedUp=false;render();$('#mgCheck').textContent='در حال بررسی…';
 for(const [m] of MODULES){const [old,neu]=await Promise.all([load(OLD,m),load(NEW,m)]);st.rows[m]={old,neu,pick:!!old.ok&&!neu.ok,result:''}}
 st.busy=false;$('#mgCheck').textContent='۱. بررسی دوبارهٔ دو آدرس';render();
 const has=MODULES.filter(([m])=>st.rows[m].old.ok).length,taken=MODULES.filter(([m])=>st.rows[m].neu.ok).length;
 log(`بررسی شد: ${fa(has)} ماژول در آدرس قدیم داده دارد؛ ${fa(taken)} ماژول در آدرس تازه از قبل داده دارد.`)}

function backup(){const picked=MODULES.filter(([m])=>st.rows[m]?.pick).map(([m])=>m);const out={backupType:'Rayo data move (BL-127)',createdAt:new Date().toISOString(),createdBy:st.user,from:OLD,to:NEW,modules:picked,old:{},newBefore:{}};
 for(const m of picked){out.old[m]=st.rows[m].old.doc;if(st.rows[m].neu?.ok)out.newBefore[m]=st.rows[m].neu.doc}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'}));a.download='rayo-move-backup-'+new Date().toISOString().replace(/[:.]/g,'-').slice(0,19)+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},3000);
 st.backedUp=true;render();log(`پشتیبان ${fa(picked.length)} ماژول دانلود شد. فایل را نگه دارید.`)}

async function run(){const picked=MODULES.filter(([m])=>st.rows[m]?.pick);if(!picked.length)return;
 const over=picked.filter(([m])=>st.rows[m].neu?.ok).map(([,l])=>l);
 if(!confirm(`${fa(picked.length)} ماژول از آدرس قدیم به آدرس تازه کپی شود؟`+(over.length?`\n\nاین ماژول‌ها در آدرس تازه داده دارند و بازنویسی می‌شوند:\n${over.join('، ')}`:'')))return;
 st.busy=true;render();let ok=0;
 for(const [m,l] of picked){const row=st.rows[m];row.result='<span class="muted">در حال انتقال…</span>';render();
  try{const src=await load(OLD,m);if(!src.ok)throw Error(src.empty?'آدرس قدیم این ماژول خالی است':src.err);
   const doc=JSON.parse(JSON.stringify(src.doc));
   if(Array.isArray(doc.changeLog))doc.changeLog.push({id:'CHG-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),action:'DATA_MIGRATED',at:new Date().toISOString(),actor:st.user,via:'ui-template',module:m,from:'RayoData',to:'rayonew'});
   await save(m,doc);const back=await load(NEW,m);if(!back.ok)throw Error('بازخوانی از آدرس تازه: '+(back.err||'خالی'));
   if(!same(doc,back.doc))throw Error('دادهٔ خوانده‌شده از آدرس تازه با دادهٔ فرستاده‌شده یکی نیست');
   row.neu=back;row.pick=false;ok++;row.result=`<span class="badge badge-success">منتقل شد</span> <span class="muted">${fa(records(back.doc))} رکورد</span>`;log(`${l}: منتقل و بازخوانی شد (${fa(records(back.doc))} رکورد).`,'good')}
  catch(e){row.result=`<span class="badge badge-danger">ناموفق</span> <span class="muted">${esc(e.message)}</span>`;log(`${l}: ${e.message}`,'bad')}
  render()}
 st.busy=false;st.backedUp=false;render();log(`پایان: ${fa(ok)} از ${fa(picked.length)} ماژول منتقل شد.`,ok===picked.length?'good':'bad')}

async function signIn(){const u=$('#mgUser').value.trim(),p=$('#mgPass').value,msg=$('#mgLoginMsg');msg.textContent='در حال بررسی…';
 let r=AA.verify(null,u,p);if(!r){const per=await load(OLD,'personnel');r=per.ok?AA.verify(per.doc,u,p):null}
 if(!r){msg.textContent='نام کاربری یا رمز درست نیست.';return}
 if(!(r.role==='owner'||r.sections==='*')){msg.textContent='این کاربر دسترسی کامل ندارد.';return}
 st.user=r.username;$('#mgLogin').classList.add('mg-hide');$('#mgMain').classList.remove('mg-hide');$('#mgUserChip').textContent='کاربر: '+r.username;check()}

$('#mgOldAddr').textContent=OLD;$('#mgNewAddr').textContent=NEW;
$('#mgSignIn').onclick=signIn;$('#mgPass').onkeydown=e=>{if(e.key==='Enter')signIn()};
$('#mgCheck').onclick=check;$('#mgBackup').onclick=backup;$('#mgRun').onclick=run;
$('#mgTable').onchange=e=>{const c=e.target.closest('[data-m]');if(!c)return;st.rows[c.dataset.m].pick=c.checked;st.backedUp=false;render()};
// an owner session already open in this browser (same tab, e.g. from the panel) is accepted
const s=AA.session&&AA.session();if(s&&s.role==='owner'){st.user=s.user;$('#mgLogin').classList.add('mg-hide');$('#mgMain').classList.remove('mg-hide');$('#mgUserChip').textContent='کاربر: '+s.user;check()}
window.RayoMigrate={OLD,NEW,same,st};
})();
