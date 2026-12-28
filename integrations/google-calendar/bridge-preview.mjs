/* Staging entrypoint: transport-neutral, dry-run by default. No deploy target. */
import {createHmac} from 'node:crypto';
import {projectAgenda,planCalendar} from './project-agenda.mjs';

export const verifiedScope=Object.freeze({project:'academia-jv-tenis',instance:'academia-jv-tenis-default-rtdb',region:'us-central1',source:'/jvtenis/v2/agenda'});

export function stableGoogleId(secret,tenant,key){
  if(typeof secret!=='string'||secret.length<32||typeof tenant!=='string'||!tenant||typeof key!=='string'||!key)throw Error('Required secure HMAC key, tenant and event identity');
  // Google's base32hex alphabet permits lowercase hexadecimal.
  return 'jv'+createHmac('sha256',secret).update(JSON.stringify([tenant,key])).digest('hex');
}

export function googleBody(event,{secret,tenant,includeId=true}){
  const id=stableGoogleId(secret,tenant,event.key);
  return {
    ...(includeId?{id}:{}),
    summary:event.calendar.summary,
    start:event.calendar.start,end:event.calendar.end,
    visibility:'private',reminders:{useDefault:false,overrides:[{method:'popup',minutes:60}]},
    extendedProperties:{private:{jvManaged:'1',jvSyncKey:id}},
  };
}

/* Caller contracts:
   - withLease: exclusive lock, bounded timeout, no concurrent executor; release on failure.
   - readConfirmed: same cloud-committed narrow snapshot, complete schema and revision/hash.
      Never read root financial/student nodes, or config containing unrelated personal data.
      Source.commitId is not client savedAt alone. An app-owned sanitized projection of
      personal commitments is required before including them.
   - listManaged: normalized known Google mirrors only. Existing legacy descriptions must
      be matched and marked verifiedLegacy before use; never return unrelated personal events.
   - execution remains dry-run; adapter authorization + emulator tests must precede any write. */
export async function previewBridge({withLease,readConfirmed,listManaged,options,lastWatermark=0}){
  for(const f of [withLease,readConfirmed,listManaged])if(typeof f!=='function')throw Error('Missing integration adapter');
  return await withLease(async()=>{
    const initial=await readConfirmed(verifiedScope);
    if(!initial||typeof initial.commitId!=='string'||!initial.commitId)throw Error('No confirmed source revision');
    const p=projectAgenda(initial.snapshot,options);
    const mirrors=await listManaged();
    if(!Array.isArray(mirrors))throw Error('Incomplete Google mirror list');
    const latest=await readConfirmed(verifiedScope);
    if(latest?.commitId!==initial.commitId)return {status:'source-changed',actions:[],issues:[]};
    const plan=planCalendar(p,mirrors,{lastWatermark});
    return {...plan,dryRun:true,issues:p.issues};
  });
}
