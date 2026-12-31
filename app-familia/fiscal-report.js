/* Relatório local: não consulta nem modifica a nuvem ou os registros. */
(function(root){
'use strict';
const monthOk=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m||'');
const str=v=>String(v??'');
function dateOf(raw){
  const s=str(raw).trim();let m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/), d;
  if(m)d=m[1]+'-'+m[2]+'-'+m[3];
  else if((m=s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/)))d=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  else if((m=s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2})$/)))d='20'+m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  else return '';
  try{return new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d?d:'';}catch{return '';}
}
const cents=v=>{const n=Math.round(Number(v)*100);return Number.isSafeInteger(n)?n:null;};
const norm=s=>str(s).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
function ids(t){return [t._k&&'k:'+t._k,t.bankId&&t.bankScope&&'b:'+JSON.stringify([t.bankScope,t.bankId])].filter(Boolean);}
function monthSpan(a,b){if(!monthOk(a)||!monthOk(b)||a>b)throw Error('Informe um período válido.');const out=[];let [y,m]=a.split('-').map(Number);while(out.length<1201){let k=y+'-'+String(m).padStart(2,'0');if(k>b)return out;out.push(k);if(++m===13){m=1;y++;}}throw Error('Escolha um intervalo de até 100 anos.');}
function annualRows(c){
 const out=[];for(const [year,arr] of Object.entries(c.anual||{})){if(!/^\d{4}$/.test(year))continue;for(let i=0;i<12;i++){const m=arr?.[i];if(!m||!['previsto','pago','recebido'].some(k=>m[k]!==null&&m[k]!==undefined&&m[k]!==''))continue;const money=v=>v===null||v===undefined||v===''?'':(cents(v)===null?'Inválido':cents(v)/100);out.push([year+'-'+String(i+1).padStart(2,'0'),money(m.previsto),money(m.pago),money(m.recebido),'Controle anual; valor informado/importado, não conciliado com extrato']);}}return out.sort((a,b)=>a[0].localeCompare(b[0]));
}
function knownMonths(c,today){
  let months=new Set([today]);for(const a of annualRows(c))months.add(a[0]);
  for(const t of [...(c.transacoes||[]),...(c.recebidos||[])]){const d=dateOf(t.date||t.data);if(d)months.add(d.slice(0,7));}
  for(const k of Object.keys(c.pagos||{}))if(monthOk(k))months.add(k);
  for(const k of ['casa','joao','esposa','empresa','empresaKS','cartoes'])for(const b of c[k]||[]){if(monthOk(b._inicio))months.add(b._inicio);for(const key of Object.keys(b._mudancas||{}))if(monthOk(key))months.add(key);}
  return [...months].sort();
}
// Recurso visual do relatório: não modifica a categoria gravada no cadastro.
function housingDetail(cat,desc){
 if(norm(cat)!=='moradia')return cat;
 const d=norm(desc);
 const matches=[
  ['Aluguel',/\baluguel\b|\bimobiliaria\b/],
  ['Água e esgoto',/\bsanepar\b|\bsabesp\b|\bcopasa\b|\bconta de agua\b|^agua$/],
  ['Luz e energia',/\bcopel\b|\bcemig\b|\benel\b|\bcpfl\b|\bcelesc\b|\benergia eletrica\b|\bconta de luz\b|^energia$|^luz$/],
  ['Condomínio',/\bcondominio\b/],
  ['Internet',/\binternet\b|\bfibra\b/],
  ['Gás',/\bgas natural\b|\bultragaz\b|\bliquigas\b|\bcopagaz\b|^gas$/],
  ['IPTU',/\biptu\b/]
 ].filter(([,pattern])=>pattern.test(d));
 return 'Moradia · '+(matches.length===1?matches[0][0]:'Outras despesas / não detalhado');
}
function build(c,opts){
 const {today,mode,start,end}=opts;const known=knownMonths(c,today);
 const year=str(opts.year||(start||today).slice(0,4));
 if(mode==='year'&&!/^\d{4}$/.test(year))throw Error('Informe um ano válido.');
 const months=mode==='all'?monthSpan(known[0],known.at(-1)):mode==='year'?monthSpan(year+'-01',year+'-12'):monthSpan(start,mode==='month'?start:end), sel=new Set(months);
 const rows=[],fixed=[],cards=[],review=[],seen=new Map(),signatures=new Set(),byMonth=new Map(months.map(m=>[m,{in:0,out:0,businessIn:0,businessOut:0,excluded:0,paid:0,planned:0,companyPaid:0,companyPlanned:0,manualReceipts:0}]));
 const cats=new Map();
 // Só valores efetivamente classificados no extrato, mantendo categorias de empresa e exclusões separadas.
 const categoryTotals=new Map(),yearCategories=new Map(),monthCategories=new Map(),responsibilityTotals=new Map(),responsibilityYears=new Map(),responsibilityMonths=new Map();
 function accumulate(map,period,cat,scope,n){
  const key=JSON.stringify([period,scope,cat]);
  const g=map.get(key)||[period,scope,cat,0,0];g[n>0?3:4]+=Math.abs(n);map.set(key,g);
 }
 const owner=p=>p==='preto'?'João':p==='preta'?'Kassiana':p==='ambos'?'Ambos':'Não informado';
 function push(t,source){
  const d=dateOf(t.date||t.data),n=cents(t.amount??t.valor);
  if(!d||n===null||!n){if(!d||n===null)review.push([d||'Sem data válida',source,str(t.desc),n===null?'Valor inválido':n/100,'Não somado: data/valor não verificável']);return;}
  if(!sel.has(d.slice(0,7)))return;
  const id=ids(t), key=id.find(i=>seen.has(i)),signature=JSON.stringify([d,n,norm(t.desc)]);
  if(key){review.push([d,source,str(t.desc),n/100,seen.get(key)!==signature?'Identificador repetido com divergência; não somado; conferir':'Duplicata por identificador; não somada']);return;}
  id.forEach(i=>seen.set(i,signature));
  // Sem vínculo inequívoco não exclua automaticamente compras legítimas repetidas.
  if(norm(t.desc)&&signatures.has(signature))review.push([d,source,str(t.desc),n/100,'Possível duplicata: mesma data, valor e descrição; mantida até confirmar']);
  signatures.add(signature);
  const cat=str(t.cat).trim()||(n>0?'Entradas':'Outros'), exclusion=t.nc===true||norm(cat)==='cartao de credito', business=norm(cat)==='empresa', status=exclusion?'Fora da soma':business?'Empresa — separado':'Considerado';
  const scope=exclusion?'Fora da soma':business?'Empresa':'Família',detail=housingDetail(cat,t.desc);
  accumulate(categoryTotals,'TOTAL DO PERÍODO',detail,scope,n);
  accumulate(yearCategories,d.slice(0,4),detail,scope,n);
  accumulate(monthCategories,d.slice(0,7),detail,scope,n);
  // O rótulo 'ambos' do cadastro significa compartilhado, não apenas moradia.
  // Preserva-se a classificação original; não deduzir o caráter fiscal pelo pagador.
  const responsible=exclusion?'Fora da soma':business?'Empresa':t.pes==='ambos'?'Casa / compartilhados':t.pes==='preto'?'Pessoal — João':t.pes==='preta'?'Pessoal — Kassiana':'Sem titular identificado';
  accumulate(responsibilityTotals,'TOTAL DO PERÍODO',detail,responsible,n);
  accumulate(responsibilityYears,d.slice(0,4),detail,responsible,n);
  accumulate(responsibilityMonths,d.slice(0,7),detail,responsible,n);
  const mon=byMonth.get(d.slice(0,7));if(exclusion)mon.excluded+=Math.abs(n);else if(business)mon[n>0?'businessIn':'businessOut']+=Math.abs(n);else{mon[n>0?'in':'out']+=Math.abs(n);const key=d.slice(0,7)+'\u0000'+cat;let group=cats.get(key)||[d.slice(0,7),cat,0,0];group[n>0?2:3]+=Math.abs(n);cats.set(key,group);}
  rows.push([d.slice(0,7),d,n>0?'Entrada':'Saída',cat,str(t.desc),owner(t.pes),source,n/100,status,detail]);
 }
 const txs=c.transacoes||[];
 txs.forEach(t=>push(t,t.fonte==='cartao'?'Fatura de cartão':'Extrato / lançamento'));
 // Recebidos é uma segunda visão das mesmas entradas; só acrescente os sem vínculo.
 const receiptIds=new Map(),receiptSignatures=new Set();
 for(const t of c.recebidos||[]){
  const d=dateOf(t.data),n=cents(t.valor);if(d&&!sel.has(d.slice(0,7)))continue;
  const exact=ids(t).some(id=>seen.has(id));
  const possible=txs.some(x=>dateOf(x.date||x.data)===d&&cents(x.amount)===n&&n>0);
  if(exact){review.push([d,'Recebidos',str(t.desc),n/100,'Já vinculado ao extrato; não somado novamente']);continue;}if(possible){review.push([d,'Recebidos',str(t.desc),n/100,'Possível repetição do extrato; não somado']);continue;}
  const receiptSig=JSON.stringify([d,n,norm(t.desc)]), receiptKeys=ids(t), receiptDuplicate=receiptKeys.find(id=>receiptIds.has(id));
  if(receiptDuplicate){if(receiptIds.get(receiptDuplicate)!==receiptSig)review.push([d,'Recebidos',str(t.desc),n===null?'Valor inválido':n/100,'Identificador repetido divergente; conferir']);continue;}
  if(!receiptKeys.length&&receiptSignatures.has(receiptSig)){review.push([d,'Recebidos',str(t.desc),n===null?'Valor inválido':n/100,'Possível duplicata de Recebidos; não somada']);continue;}
  receiptKeys.forEach(id=>receiptIds.set(id,receiptSig));receiptSignatures.add(receiptSig);
  // Sem identificação não há prova de que se trata de crédito independente do extrato.
  if(d&&sel.has(d.slice(0,7))&&n!==null&&n>0)byMonth.get(d.slice(0,7)).manualReceipts+=n;
  review.push([d||'Sem data válida','Recebidos',str(t.desc),n===null?'Valor inválido':n/100,'Entrada registrada em Recebidos, conferir com extrato; não somada aos lançamentos']);
 }
 function billAt(b,m){if(b._inicio&&m<b._inicio)return null;const out={...b};for(const k of Object.keys(b._mudancas||{}).filter(k=>monthOk(k)&&k<=m).sort())Object.assign(out,b._mudancas[k]);return out.excluido?null:out;}
 const knownIds=new Set(['casa','joao','esposa','empresa','empresaKS','cartoes'].flatMap(k=>(c[k]||[]).map(b=>str(b.id)).filter(Boolean)));
 for(const m of months){const mon=byMonth.get(m), paidMap=c.pagos?.[m]||{},fixedSeen=new Set(),houseIds=new Set((c.casa||[]).filter(b=>billAt(b,m)).map(b=>b.id));
  const orphan=Object.keys(paidMap).filter(id=>paidMap[id]&&!knownIds.has(id)).length;
  if(orphan)review.push([m,'Contas fixas/cartões',orphan+' marcação(ões) paga(s) sem cadastro atual','','Valor histórico não localizado; conferir backup antes de considerar o total completo']);
  for(const [k,label,business] of [['casa','Casa',false],['joao','João',false],['esposa','Kassiana',false],['empresa','Empresa JV',true],['empresaKS','Studio Kassiana',true]]){
   for(const base of c[k]||[]){const b=billAt(base,m);if(!b||((k==='joao'||k==='esposa')&&b.casaId&&houseIds.has(b.casaId)))continue;
    // Legacy without explicit start cannot be dated retroactively. Paid or explicit monthly changes are evidence.
    if(!monthOk(base._inicio)&&m!==today&&!paidMap[b.id]&&!Object.keys(base._mudancas||{}).some(key=>monthOk(key)&&key<=m))continue;
    const n=cents(b.valor);if(b.id&&fixedSeen.has(k+'|'+b.id)){review.push([m,'Contas fixas',str(b.nome),n===null?'Valor inválido':n/100,'Conta fixa com identificador repetido; não somada']);continue;}if(b.id)fixedSeen.add(k+'|'+b.id);if(n===null||n<0){review.push([m,'Contas fixas',str(b.nome),'Valor inválido','Não somado']);continue;}
    const paid=!!paidMap[b.id];mon[business?(paid?'companyPaid':'companyPlanned'):(paid?'paid':'planned')]+=n;
    fixed.push([m,label,str(b.nome),str(b.venc),n/100,paid?'Marcada paga (sem data de pagamento)':'Prevista / em aberto']);
   }
  }
  const cardSeen=new Set();
  for(const base of c.cartoes||[]){
    const b=billAt(base,m);if(!b)continue;
    if(!monthOk(base._inicio)&&m!==today&&!paidMap[b.id]&&!Object.keys(base._mudancas||{}).some(key=>monthOk(key)&&key<=m))continue;
    const n=cents(b.valor);if(n===null||n<0){review.push([m,'Cartões',str(b.nome),'Valor inválido','Não somado']);continue;}
    if(b.id&&cardSeen.has(b.id)){review.push([m,'Cartões',str(b.nome),n/100,'Identificador repetido; não somado']);continue;}if(b.id)cardSeen.add(b.id);
    cards.push([m,'Cartão (fatura total)',str(b.nome),str(b.melhorDia),n/100,paidMap[b.id]?'Marcada paga (sem data de pagamento)':'Prevista / em aberto']);
  }
 }
 const annual=annualRows(c).filter(a=>sel.has(a[0]));
 // Não criar linhas mensais fictícias. Mês com saldo zero mas registros permanece;
 // mês sem qualquer evidência fica explicitamente ausente do resumo.
 const coverage=months.map(m=>{
   const tx=rows.filter(a=>a[0]===m).length;
   const fix=fixed.filter(a=>a[0]===m),card=cards.filter(a=>a[0]===m).length;
   const marks=Object.values(c.pagos?.[m]||{}).filter(Boolean).length;
   const consolidated=annual.some(a=>a[0]===m);
   const receipt=byMonth.get(m).manualReceipts;
   return [m,tx,fix.filter(a=>a[5].startsWith('Marcada paga')).length,fix.filter(a=>!a[5].startsWith('Marcada paga')).length,card,marks,consolidated?'Sim':'Não',tx?'Extrato registrado':'Sem extrato detalhado',!!(tx||fix.length||card||marks||consolidated||receipt)];
 });
 const recorded=new Set(coverage.filter(a=>a[8]).map(a=>a[0]));
 const summary=months.filter(m=>recorded.has(m)).map(m=>{const a=byMonth.get(m);return [m,a.in/100,a.out/100,(a.in-a.out)/100,a.excluded/100,a.businessIn/100,a.businessOut/100,a.paid/100,a.planned/100,a.companyPaid/100,a.companyPlanned/100,a.manualReceipts/100];});
 const total=summary.reduce((a,row)=>a.map((v,i)=>i===0?v:Math.round((v+row[i])*100)/100),['TOTAL DO PERÍODO',...Array(11).fill(0)]);summary.push(total);
 const omittedMonths=months.filter(m=>!recorded.has(m));
 // Contas fixas são outra fonte: agrupe, mas não some novamente ao extrato.
 const fixedTotals=new Map(),fixedYears=new Map(),cardTotals=new Map(),cardYears=new Map();
 function sumFixed(map,period,row){
  const key=JSON.stringify([period,row[1],row[2]]),g=map.get(key)||[period,row[1],row[2],0,0];
  g[row[5].startsWith('Marcada paga')?3:4]+=Math.round(row[4]*100);map.set(key,g);
 }
 for(const row of fixed){sumFixed(fixedTotals,'TOTAL DO PERÍODO',row);sumFixed(fixedYears,row[0].slice(0,4),row);}
 for(const row of cards){sumFixed(cardTotals,'TOTAL DO PERÍODO',row);sumFixed(cardYears,row[0].slice(0,4),row);}
 const fixRows=map=>[...map.values()].sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1],'pt-BR')||a[2].localeCompare(b[2],'pt-BR')).map(a=>[a[0],a[1],a[2],a[3]/100,a[4]/100]);
 const yearSummary=new Map();
 for(const row of summary.slice(0,-1)){
   const year=row[0].slice(0,4), entry=yearSummary.get(year)||[year,...Array(11).fill(0)];
   for(let i=1;i<entry.length;i++)entry[i]+=Math.round(row[i]*100);
   yearSummary.set(year,entry);
 }
 const yearRows=[...yearSummary.values()].map(row=>[row[0],...row.slice(1).map(n=>n/100)]);
 const groupOrder=['Família','Casa / compartilhados','Pessoal — João','Pessoal — Kassiana','Sem titular identificado','Empresa','Fora da soma'];
 const catRows=map=>[...map.values()].sort((a,b)=>a[0].localeCompare(b[0])||(groupOrder.indexOf(a[1])-groupOrder.indexOf(b[1]))||b[4]-a[4]||a[2].localeCompare(b[2],'pt-BR')).map(a=>[a[0],a[1],a[2],a[3]/100,a[4]/100]);
 return {months,mode,summary,coverage:coverage.filter(a=>a[8]).map(a=>a.slice(0,8)),omittedMonths,yearRows,categoryTotals:catRows(categoryTotals),yearCategories:catRows(yearCategories),monthCategories:catRows(monthCategories),fixedTotals:fixRows(fixedTotals),fixedYears:fixRows(fixedYears),cardTotals:fixRows(cardTotals),cardYears:fixRows(cardYears),cards,responsibilityTotals:catRows(responsibilityTotals),responsibilityYears:catRows(responsibilityYears),responsibilityMonths:catRows(responsibilityMonths),annual,rows:rows.sort((a,b)=>a[1].localeCompare(b[1])),fixed,review,categories:[...cats.values()].sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1])).map(a=>[a[0],a[1],a[2]/100,a[3]/100])};
}
const summaryHeads=['Período','Entradas família','Saídas família','Saldo família','Fora da soma (bruto)','Entradas empresa','Saídas empresa','Fixas família marcadas pagas','Fixas família em aberto','Fixas empresa marcadas pagas','Fixas empresa em aberto','Recebidos não conciliados (à parte)'];
const catHeads=['Período','Grupo','Categoria','Entradas (R$)','Saídas (R$)'];
function overall(r){
 const t=r.summary.at(-1), from=(i,j)=>Math.round((t[i]+t[j])*100)/100;
 const groups=['Casa / compartilhados','Pessoal — João','Pessoal — Kassiana','Sem titular identificado'];
 const grouped=groups.map(k=>{
  const items=r.responsibilityTotals.filter(a=>a[1]===k);
  return [k,items.reduce((n,a)=>n+Math.round(a[3]*100),0)/100,items.reduce((n,a)=>n+Math.round(a[4]*100),0)/100];
 }).map(([label,i,o])=>[label,i,o,Math.round((i-o)*100)/100]);
 return [...grouped,
  ['Subtotal família',t[1],t[2],t[3]],
  ['Empresa',t[5],t[6],Math.round((t[5]-t[6])*100)/100],
  ['TOTAL GERAL CLASSIFICADO',from(1,5),from(2,6),Math.round((from(1,5)-from(2,6))*100)/100]
 ];
}
const table=r=>[
 ['Resumo do período — total geral',['Grupo','Entradas (R$)','Saídas (R$)','Saldo (R$)'],overall(r)],
 ...(r.yearRows.length>1?[['Totais por ano',summaryHeads,r.yearRows]]:[]),
 ['Resumo mensal',summaryHeads,r.summary],
 ['Cobertura dos registros',['Mês','Transações','Fixas marcadas pagas','Fixas previstas','Faturas','Marcações de pagamento','Controle anual','Extrato detalhado'],r.coverage],
 ['Lançamentos',['Mês','Data','Tipo','Categoria original','Descrição','Pessoa','Origem','Valor assinado','Tratamento','Categoria no relatório'],r.rows],
 ['Contas fixas',['Mês','Grupo','Conta','Vencimento (dia)','Valor previsto','Situação'],r.fixed],
 ['Faturas de cartão (à parte)',['Mês','Grupo','Cartão','Melhor dia','Valor informado','Situação'],r.cards],
 ['Controle anual informado',['Mês','Previsto informado','Pago informado','Recebido informado','Fonte'],r.annual],
 ['Conferência de dados',['Data','Origem','Descrição','Valor','Motivo'],r.review],
 ['Totais por categoria',catHeads,r.categoryTotals],
 ['Categorias por responsabilidade',catHeads,r.responsibilityTotals],
 ...(r.yearRows.length>1?[['Categorias por ano',catHeads,r.yearCategories],['Responsabilidade por ano',catHeads,r.responsibilityYears]]:[]),
 ...(r.months.length>1?[['Categorias por mês',catHeads,r.monthCategories],['Responsabilidade por mês',catHeads,r.responsibilityMonths]]:[]),
 ['Totais de contas fixas',['Período','Grupo','Conta','Marcada paga (R$)','Em aberto / prevista (R$)'],r.fixedTotals],
 ...(r.yearRows.length>1?[['Contas fixas por ano',['Ano','Grupo','Conta','Marcada paga (R$)','Em aberto / prevista (R$)'],r.fixedYears]]:[]),
 ['Totais de faturas (à parte)',['Período','Grupo','Cartão','Marcada paga (R$)','Em aberto / prevista (R$)'],r.cardTotals],
 ...(r.yearRows.length>1?[['Totais de faturas por ano',['Ano','Grupo','Cartão','Marcada paga (R$)','Em aberto / prevista (R$)'],r.cardYears]]:[])
];
const info='Relatório dos dados registrados neste aparelho; não é extrato bancário oficial nem comprovação fiscal. Os totais por categoria, ano e mês vêm dos lançamentos classificados; Empresa e Fora da soma são separados. Casa / compartilhados corresponde aos lançamentos atribuídos a ambos no app (não apenas moradia); pessoais são os atribuídos a cada pessoa. Empresa segue a categoria registrada, e itens sem titular ficam identificados. Moradia é detalhada por descrição reconhecível (aluguel, água, luz etc.), sem alterar os registros; o restante fica em não detalhado. Identificadores repetidos não são somados novamente; coincidências sem prova de duplicidade são mantidas e sinalizadas para conferência. As categorias ausentes não têm lançamentos no período; meses sem registros não comprovam ausência de gastos. Contas fixas, faturas de cartão e Recebidos ficam em quadros independentes, não somados aos extratos; pagamentos marcados não comprovam data. Controle anual contém totais informados/importados à parte, inclusive eventual faturamento JV; não somados aos lançamentos. Confira a finalidade pessoal/empresarial e os itens pendentes com a contabilidade.';
function csvCell(v){if(typeof v==='number')return v.toFixed(2).replace('.',',');let s=str(v);if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\n\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function csv(r){return '\uFEFF'+[[info],[r.sourceStatus||'Cópia local — confira atualização.'],[r.omittedMonths.length?'Meses sem registros, não incluídos nos totais por mês: '+r.omittedMonths.join(', '):'Meses com algum registro; consulte a cobertura.'],...table(r).flatMap(([title,h,rows])=>[[title],h,...rows,[]])].map(row=>row.map(csvCell).join(';')).join('\r\n');}
function html(r){const esc=s=>str(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));const val=v=>typeof v==='number'?v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):str(v);return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Família JK — Relatório financeiro</title><style>@page{size:A4 landscape;margin:12mm}body{font:12px system-ui;color:#17242b;margin:2rem}h1{font-size:22px}h2{margin-top:24px;font-size:16px}p{max-width:100ch}table{width:100%;border-collapse:collapse;margin:8px 0;overflow-wrap:anywhere}th,td{border:1px solid #ddd;padding:5px;text-align:left}th{background:#e0ebe5;color:#19382b}tbody tr:nth-child(even){background:#f7f8f7}h2{border-bottom:2px solid #ac8e49;padding-bottom:5px}thead{display:table-header-group}tr{break-inside:avoid}button{padding:12px;font:inherit}@media print{button{display:none}body{margin:0}h2{break-after:avoid}table{font-size:10px}}</style><button onclick="print()">Imprimir / salvar PDF</button><h1>Família JK — Relatório financeiro</h1><p>Período: '+esc(r.months[0])+' a '+esc(r.months.at(-1))+'</p><p>'+esc(info)+'</p><p>'+esc(r.sourceStatus||'Cópia local — confira atualização.')+'</p><p>'+esc(r.omittedMonths.length?'Meses sem registros, não incluídos nos totais por mês: '+r.omittedMonths.join(', '):'Meses com algum registro; consulte a cobertura.')+'</p>'+table(r).map(([title,h,rows])=>'<h2>'+esc(title)+'</h2><table><thead><tr>'+h.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(val(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table>').join('')+'</html>';}
const api={build,table,csv,html,dateOf,knownMonths,info};
if(typeof module==='object'&&module.exports)module.exports=api;else root.JKFiscalReport=api;
})(typeof window!=='undefined'?window:globalThis);
