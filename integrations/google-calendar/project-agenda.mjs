/* Núcleo puro, servidor somente, sem acessos externos. Não executar em produção sem revisão. */
export function projectAgenda(snapshot,{now,from,through,allowFixed=false,assignedToJoao=()=>false}){
  const source=Number(snapshot?.carimbos?.savedAt);
  if(!Number.isSafeInteger(source)||source<=0)throw new Error('Missing confirmed source watermark');
  const a=typeof snapshot.agenda==='string'?JSON.parse(snapshot.agenda):snapshot.agenda;
  if(!a||!['fixos','eventos','excecoes'].every(k=>Array.isArray(a[k])))throw new Error('Incomplete source agenda');
  const cfg=typeof snapshot.config==='string'?JSON.parse(snapshot.config):snapshot.config||{};
  const dayRx=/^\d{4}-\d{2}-\d{2}$/;
  const hm=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const slots=new Map(), issues=[];
  function add(r,day,origin){
    // fila_agendamentos is not part of the committed agenda. Defense in depth
    // if a future data model leaves a pending/cancelled request among agenda rows.
    if(r.pendente===true||r.processado===false||['pending','pendente','solicitado','recusado','cancelado','cancelled','rejected'].includes(String(r.status||r.situacao||'').toLowerCase()))return;
    if(!dayRx.test(day)||!hm.test(r.hora)||!r.id)throw new Error('Invalid agenda row');
    if(day<from)return;
    const start=new Date(`${day}T${r.hora}:00-03:00`);
    if(!Number.isFinite(+start)||+start<=+new Date(now))return;
    const t=r.tipo;
    if(!['aula','grupo','personal','locacao','torneio','pessoal','bloqueio'].includes(t))return;
    if(r.profId&&!assignedToJoao(r.profId)){issues.push({slot:`${day}/${r.hora}`,reason:'professor não identificado'});return;}
    const typ=t==='bloqueio'&&(/chuva/i.test(r.titulo||'')||r.motivo==='chuva')?'chuva':t==='bloqueio'?'bloqueio':t==='pessoal'&& /^trajeto\b/i.test(r.titulo||'')?'trajeto':['personal','torneio','pessoal'].includes(t)?t:t==='locacao'||/loca[çc][ãa]o|aluguel|alugad[oa]/i.test(r.titulo||'')?'locacao':t;
    const duration=Number(r.duracaoMin??60);
    if(!Number.isInteger(duration)||duration<1||duration>480)throw new Error('Invalid duration');
    const k=`${day}/${r.hora}`;
    (slots.has(k)?slots.get(k):slots.set(k,[]).get(k)).push({id:String(r.id),origin,typ,start:+start,duration});
  }
  for(const e of a.eventos)add(e,e.data,'dated');
  for(const e of cfg.compromissos||[])if(e.hora)add({...e,tipo:'pessoal'},e.data,'dated');
  if(allowFixed){
    if(!dayRx.test(from)||!dayRx.test(through)||through<from)throw new Error('Invalid fixed range');
    let count=0;
    for(let d=new Date(`${from}T12:00:00Z`);d.toISOString().slice(0,10)<=through;d.setUTCDate(d.getUTCDate()+1)){
      if(++count>370)throw new Error('Expand fixed series in bounded rolling windows');
      const day=d.toISOString().slice(0,10);
      for(const f of a.fixos)if(f.dia===d.getUTCDay()&&(!f.desde||day>=f.desde)&&(!f.ate||day<=f.ate)&&!a.excecoes.some(e=>e.fixoId===f.id&&e.data===day))add(f,day,'fixed');
    }
  }
  const events=[];
  const names={aula:'Aula particular',grupo:'Aula em grupo',personal:'Personal',locacao:'Locação',torneio:'Torneio',pessoal:'Compromisso'};
  for(const [slot,rs] of slots){
    if(rs.some(x=>x.typ==='chuva')){issues.push({slot,reason:'chuva'});continue;}
    const c=rs.filter(x=>!['bloqueio','trajeto'].includes(x.typ));
    if(!c.length)continue;
    if(rs.some(x=>x.typ==='bloqueio')&&c.some(x=>['aula','grupo','personal'].includes(x.typ))){issues.push({slot,reason:'aula e bloqueio'});continue;}
    const group=c.every(x=>x.typ==='grupo');
    if(c.length>1&&!group){issues.push({slot,reason:'múltiplos registros conflitantes'});continue;}
    if(new Set(c.map(x=>x.duration)).size>1){issues.push({slot,reason:'duração conflitante'});continue;}
    const refs=[...new Set(c.map(x=>x.id))].sort();
    const row=c[0]; const key=group?`group/${slot}`:row.origin==='dated'?`dated/${row.id}`:`fixed/${slot.split('/')[0]}/${row.id}`;
    const title=`JV · ${names[row.typ]}`;
    events.push({key,slot,refs,source,calendar:{summary:title,start:{dateTime:new Date(row.start).toISOString(),timeZone:'America/Sao_Paulo'},end:{dateTime:new Date(row.start+row.duration*60000).toISOString(),timeZone:'America/Sao_Paulo'},visibility:'private',reminders:{useDefault:false,overrides:[{method:'popup',minutes:60}]}}});
  }
  const sorted=events.sort((x,y)=>x.calendar.start.dateTime.localeCompare(y.calendar.start.dateTime));
  const overlapping=new Set();
  for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length&&sorted[j].calendar.start.dateTime<sorted[i].calendar.end.dateTime;j++){overlapping.add(sorted[i].key);overlapping.add(sorted[j].key);}
  for(const e of sorted)if(overlapping.has(e.key))issues.push({slot:e.slot,reason:'horários sobrepostos'});
  return {source,events:sorted.filter(e=>!overlapping.has(e.key)),issues};
}
export function planCalendar(projected,mirrors,{lastWatermark=0}={}){
  if(!Number.isSafeInteger(projected.source)||projected.source<lastWatermark)return {status:'stale',actions:[]};
  const actions=[],seen=new Set();
  for(const e of projected.events){
    const same=mirrors.filter(m=>m.key===e.key||m.verifiedLegacy===true&&(m.sourceRefs||[]).some(x=>e.refs.includes(x))&&m.slot===e.slot);
    if(same.length>1){actions.push({action:'review',slot:e.slot,reason:'duplicata existente'});continue;}
    if(same.length===1){const m=same[0];seen.add(m.id);const sameTime=m.start===e.calendar.start.dateTime&&m.end===e.calendar.end.dateTime;
      if(!sameTime||!m.popup60)actions.push({action:'patch',id:m.id,event:e});else if(!m.key)actions.push({action:'adopt',id:m.id,event:e});continue;}
    const conflict=mirrors.find(m=>m.slot===e.slot||(m.sourceRefs||[]).some(x=>e.refs.includes(x))&&m.day===e.slot.split('/')[0]);
    if(conflict){actions.push({action:'review',slot:e.slot,reason:'espelho ambíguo ou remarcação'});continue;}
    actions.push({action:'insert',event:e});
  }
  for(const m of mirrors)if(!seen.has(m.id)&&m.key&&!projected.events.some(e=>e.key===m.key))actions.push({action:'review',id:m.id,slot:m.slot,reason:'registro ausente; não apagar'});
  return {status:'ok',watermark:projected.source,actions};
}
