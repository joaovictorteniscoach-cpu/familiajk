import assert from 'node:assert/strict';
import {projectAgenda} from './project-agenda.mjs';
import {prepareApprovalBlock,revalidateApprovedBlock} from './approval-block.mjs';
const opts={now:'2026-12-28T08:00:00-03:00',from:'2026-12-28',through:'2027-01-04'};
const ev={id:'synthetic-e1',data:'2026-12-28',hora:'09:00',tipo:'aula',titulo:'PRIVATE STUDENT NAME'};
const source=(eventos,commitId='a')=>({commitId,snapshot:{carimbos:{savedAt:42},agenda:{eventos,fixos:[],excecoes:[]}}});
let current={...source([]),snapshot:{...source([]).snapshot,fila_agendamentos:[{...ev,processado:false}]}};
let mirrors=[],approvals=new Map(),claims=new Set();
const adapter={withLease:f=>f(),readConfirmed:async()=>current,listManaged:async()=>mirrors,options:opts,
 readApproval:async id=>approvals.get(id),claimOnce:async(id,d)=>{if(claims.has(id))return false;claims.add(id);return true;}};
assert.equal(projectAgenda(current.snapshot,opts).events.length,0);
assert.equal((await prepareApprovalBlock(adapter)).block.count,0);
current=source([{...ev,status:'pendente'}]);assert.equal((await prepareApprovalBlock(adapter)).block.count,0);
current=source([{...ev,status:'confirmado'}]);
const preview=await prepareApprovalBlock(adapter);
assert.equal(preview.status,'needs-approval');
assert.equal(preview.block.count,1);
assert.deepEqual(preview.block.rows,[{operation:'Adicionar',start:'2026-12-28 09:00',end:'2026-12-28 10:00',type:'JV · Aula particular',reminderMinutes:60}]);
assert.ok(!JSON.stringify(preview).includes('PRIVATE STUDENT NAME'));
const expectedDigest=preview.block.digest;
approvals.set('approved',{status:'approved',digest:expectedDigest});
assert.equal((await revalidateApprovedBlock(adapter,{approvalId:'never-approved',expectedDigest})).status,'not-approved');
current=source([{...ev,status:'confirmado',hora:'10:00'}],'a'); // same revision but changed content still forbidden
let result=await revalidateApprovedBlock(adapter,{approvalId:'approved',expectedDigest});
assert.equal(result.status,'reapproval-required');assert.deepEqual(result.actions,[]);assert.equal(claims.size,0);
current=source([{...ev,status:'confirmado'}],'b'); // content same, revision changed
assert.equal((await revalidateApprovedBlock(adapter,{approvalId:'approved',expectedDigest})).status,'reapproval-required');
current=source([{...ev,status:'confirmado'}]);
result=await revalidateApprovedBlock(adapter,{approvalId:'approved',expectedDigest});
assert.equal(result.status,'staged-approved');assert.equal(result.actions.length,1);assert.equal(result.dryRun,true);
result=await revalidateApprovedBlock(adapter,{approvalId:'approved',expectedDigest});
assert.equal(result.status,'already-claimed');assert.deepEqual(result.actions,[]);
const insert=projectAgenda(current.snapshot,opts).events[0];
mirrors=[{id:'g123',key:insert.key,slot:insert.slot,start:insert.calendar.start.dateTime,end:insert.calendar.end.dateTime,popup60:true}];
assert.equal((await prepareApprovalBlock(adapter)).block.count,0);
console.log('Approval block tests: pending, confirmed, exact, changed source, replay, no duplicate passed');