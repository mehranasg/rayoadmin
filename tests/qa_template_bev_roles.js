// QA (BL-133): the people of a beverage day from the panel table (InvWrite.setBevRoles) and the days with a storeroom issue
// but no «ورودی روز» (InvWrite.bevInflowGaps). Synthetic data only. Run: node qa_template_bev_roles.js
'use strict';
const fs=require('fs'),path=require('path');
global.window={};for(const f of ['inventory-engine.js','inventory-write.js'])eval(fs.readFileSync(path.join(__dirname,'../app/core/js',f),'utf8'));
const W=window.InvWrite,T=window.InvEngine.CAL.today;let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const throws=(f,re,m)=>{try{f();ok(false,m+' (no error)')}catch(e){ok(re.test(e.message),m+' → '+e.message)}};
const ctx=()=>({actor:'owner',at:'2026-12-05T10:00:00Z',reqId:'R'+Math.random().toString(36).slice(2,6)});
const doc=()=>({changeLog:[],beverageDailyControls:[{id:'B1',date:'1405/09/01',status:'posted',lines:[{ingredientId:'cola',inflow:12},{ingredientId:'dough',inflow:null}],roles:{morningCounter:{personnelId:'P1',name:'علی'}}},{id:'B0',date:'1405/09/02',status:'void',lines:[{ingredientId:'cola',inflow:5}]}],
 inventoryMovements:[{movementType:'STORE_ISSUE',date:'1405/09/01',ingredientId:'cola',quantity:12,status:'posted'},{movementType:'STORE_ISSUE',date:'1405/09/01',ingredientId:'dough',quantity:6,status:'posted'},{movementType:'STORE_ISSUE',date:'1405/09/01',ingredientId:'water',quantity:24,status:'posted'},
  {movementType:'STORE_ISSUE',date:'1405/09/02',ingredientId:'cola',quantity:5,status:'posted'},{movementType:'STORE_ISSUE',date:'1405/09/03',ingredientId:'cola',quantity:3,status:'void'},{movementType:'STORE_ISSUE',date:'1405/09/03',ingredientId:'meat',quantity:2,status:'posted'}]});

let d=doc(),c=ctx(),o=W.setBevRoles(d,c,{date:'1405/09/01',roles:{nightCounter:{personnelId:'P2',name:'رضا'},morningCounter:{personnelId:'P1',name:'علی'}}});
const r=d.beverageDailyControls[0];ok(o.changed.join()==='nightCounter'&&r.roles.nightCounter.name==='رضا'&&r.roles.morningCounter.name==='علی','only the changed role is written');
ok(c.auditExtra.roles[0].role==='nightCounter'&&c.auditExtra.roles[0].to==='رضا'&&r.updatedBy==='owner','audit row');
W.setBevRoles(d,ctx(),{date:'1405/09/01',roles:{morningCounter:null}});ok(r.roles.morningCounter===null,'a role can be cleared');
throws(()=>W.setBevRoles(d,ctx(),{date:'1405/09/01',roles:{nightCounter:{personnelId:'P2',name:'رضا'}}}),/تغییری/,'same person → nothing to save');
o=W.setBevRoles(d,ctx(),{date:'1405/09/02',roles:{storekeeper:{personnelId:'P3',name:'مریم'}}});const n=d.beverageDailyControls.find(x=>x.id===o.id);
ok(n&&n.status==='posted'&&!n.lines.length&&n.roles.storekeeper.name==='مریم'&&d.beverageDailyControls.length===3,'a day with only a void record gets a new record without lines');
throws(()=>W.setBevRoles(d,ctx(),{date:'1499/01/01',roles:{storekeeper:null}}),/بعد از امروز/,'future date refused');
throws(()=>W.setBevRoles(d,ctx(),{date:'1405/09/01',roles:{cashier:{name:'x'}}}),/تغییری/,'unknown role ignored');

d=doc();const g=W.bevInflowGaps(d,{itemIds:['cola','dough','water']});
ok(g.map(x=>`${x.date}:${x.itemId}:${x.state}:${x.issued}`).join(' ')==='1405/09/02:cola:noRecord:5 1405/09/01:dough:empty:6 1405/09/01:water:noLine:24','gaps: void record = no record, empty inflow, no line; a filled inflow, a void issue and a non-beverage are skipped');
ok(W.bevInflowGaps(d,{itemIds:['cola','dough','water'],from:'1405/09/02',to:'1405/09/02'}).length===1,'date range');
console.log(`qa_template_bev_roles (BL-133): ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
