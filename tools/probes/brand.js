// Probe (read-only): the CAROS logo — in the sidebar and on the sign-in card (no full brand banner anywhere),
// in the light and dark themes and the night skin. Signs out only in this headless tab; nothing is saved.
window.__errs=[];window.addEventListener('error',e=>__errs.push(String(e.message)+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),out={};const $=s=>document.querySelector(s),H=document.documentElement;
const shot=async n=>{window.__shotReq=n;for(let i=0;i<60&&window.__shotDone!==n;i++)await wait(200)};
const img=s=>{const i=$(s);return i?{ok:i.complete&&i.naturalWidth>0,w:Math.round(i.getBoundingClientRect().width),h:Math.round(i.getBoundingClientRect().height)}:null};
try{for(let i=0;i<120&&!(window.InvControl&&InvControl.ready());i++)await wait(500);await wait(2500);
 location.hash='#/home';await wait(2500);out.title=document.title;out.side=img('.brand-logo');out.sideText=$('.brand-caros small')?.innerText;out.homeBanner=!!document.querySelector('img[src*="caros-brand"]');await shot('brand-home');
 H.dataset.theme='dark';P.render();await wait(1500);await shot('brand-home-dark');
 H.dataset.skin='night';P.render();await wait(1500);out.nightRail=img('.brand-logo');await shot('brand-night');delete H.dataset.skin;delete H.dataset.theme;
 AdminAccess.signOut();P.render();await wait(1500);out.login=img('.pn-login-brand img');out.loginTitle=$('.pn-login-title')?.innerText;await shot('brand-login');
 H.dataset.theme='dark';await wait(800);await shot('brand-login-dark');
 out.errs=__errs}catch(e){out.err=String(e.stack||e);out.errs=__errs}
const pre=document.createElement('pre');pre.id='qa-result';pre.textContent=JSON.stringify(out,null,1);document.body.appendChild(pre)})();
