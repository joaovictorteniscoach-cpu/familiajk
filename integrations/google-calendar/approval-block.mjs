/* User-approved single block of confirmed agenda changes. STAGING only, no I/O or writes. */
import {createHash} from 'node:crypto';
import {projectAgenda,planCalendar} from './project-agenda.mjs';
import {verifiedScope} from './bridge-preview.mjs';

function canonical(value){
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  return '{'+Object.keys(value).filter(k=>value[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
}
const digest=value=>createHash('sha256').update(canonical(value)).digest('hex');
const sortByDigest=xs=>xs.slice().sort((a,b)=>digest(a).localeCompare(digest(b)));
const local=s=>new Date(+new Date(s)-3*3600000).toISOString().slice(0,16).replace('T',' ');
const mutation=a=>['insert','patch','adopt'].includes(a.action)&&a.event;
const rowOf=a=>({operation:{insert:'Adicionar',patch:'Atualizar',adopt:'Vincular existente'}[a.action],
  start:local(a.event.calendar.start.dateTime),end:local(a.event.calendar.end.dateTime),
  type:a.event.calendar.summary,reminderMinutes:60});

async function calculate({readConfirmed,listManaged,options,lastWatermark=0}){
  const initial=await readConfirmed(verifiedScope);
  if(!initial?.commitId||typeof initial.commitId!=='string')throw Error('Missing source commit');
  // Source adapter supplies narrow, committed and sanitized record only, not whole DB/config.
  const snapshotHash=digest(initial.snapshot);
  const projected=projectAgenda(initial.snapshot,options);
  const mirrors=await listManaged();
  if(!Array.isArray(mirrors))throw Error('Incomplete mirror list');
  const latest=await readConfirmed(verifiedScope);
  if(latest?.commitId!==initial.commitId||digest(latest.snapshot)!==snapshotHash)return {status:'source-changed'};
  const plan=planCalendar(projected,mirrors,{lastWatermark});
  if(plan.status!=='ok')return {status:plan.status};
  const actions=plan.actions.filter(mutation).sort((a,b)=>a.event.slot.localeCompare(b.event.slot)||a.event.key.localeCompare(b.event.key));
  const rows=actions.map(rowOf);
  const proof={commitId:initial.commitId,snapshotHash,source:projected.source,mirrorHash:digest(sortByDigest(mirrors)),rows,actions};
  // Only publicBlock goes to UI. Do not reveal internal IDs, source payload, or digest inputs.
  return {status:rows.length?'needs-approval':'no-changes',publicBlock:{digest:digest(proof),rows,count:rows.length},
    internalProof:proof,actions};
}

export async function prepareApprovalBlock(adapter){
  if(typeof adapter.withLease!=='function')throw Error('Missing lease');
  return await adapter.withLease(async()=>{
    const result=await calculate(adapter);
    return {status:result.status,block:result.publicBlock};
  });
}

/* approval must be returned by trusted owner-authenticated approval ledger and must refer
   to EXACT digest displayed in prepareApprovalBlock. A UI caller's claim is insufficient.
   claimOnce must durably and atomically claim the approvalId+digest inside the same lease.
   A successful return here is a staged plan, NOT a Google write; production runner must retain
   lease/recheck exact source and Google ETags immediately before each mutation, and treat
   partial failure/snapshot changes as review, not replay of the entire batch. */
export async function revalidateApprovedBlock(adapter,{approvalId,expectedDigest}){
  if(!approvalId||!expectedDigest||typeof adapter.readApproval!=='function'||typeof adapter.claimOnce!=='function')throw Error('Trusted approval ledger required');
  return await adapter.withLease(async()=>{
    const approval=await adapter.readApproval(approvalId);
    if(!approval||approval.status!=='approved'||approval.digest!==expectedDigest)return {status:'not-approved',actions:[]};
    const result=await calculate(adapter);
    if(result.status!=='needs-approval'||result.publicBlock.digest!==expectedDigest)return {status:'reapproval-required',actions:[]};
    if(!await adapter.claimOnce(approvalId,expectedDigest))return {status:'already-claimed',actions:[]};
    return {status:'staged-approved',dryRun:true,actions:result.actions,proof:result.internalProof};
  });
}
