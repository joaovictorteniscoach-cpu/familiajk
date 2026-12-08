/* Regressão offline com dados inteiramente fictícios. */
const {readFileSync}=require('node:fs'), {join}=require('node:path'), vm=require('node:vm'), assert=require('node:assert/strict');
const src=readFileSync(join(__dirname,'../app-gestao/lib/app-gestao.js'),'utf8');
function trecho(inicio,fim){
  const i=src.indexOf(inicio), f=src.indexOf(fim,i+inicio.length);
  assert.ok(i>=0&&f>i,inicio);
  return src.slice(i,f);
}
const k='2026-12-05|07:00|teste', q='2026-12-05|08:00|outra', b='banco|teste|07';
const aluno={id:'teste',nome:'Atleta fictício'};
const marca=(chave,extras={})=>({k:chave,tipo:'aula',custo:1,alunoId:aluno.id,...extras});
const mov=(ref,delta,campo='creditos')=>({ref,delta,campo,alunoId:aluno.id});
const banco=(presencas,movs)=>({presencas,movs});
const sandbox=vm.createContext({DB:banco([],[])});
vm.runInContext(trecho('function sumiuPresencaComDebito(','function motivoParaPerguntar('),sandbox);
const local=banco([marca(k)],[mov(k,-1)]);
assert.equal(sandbox.sumiuPresencaComDebito(JSON.stringify(local),banco([marca(q)],[mov(k,-1),mov(q,-1)])),true,'contagem igual, aula diferente e débito órfão');
assert.equal(sandbox.sumiuPresencaComDebito(local,banco([],[mov(k,-1),mov(k,1)])),false,'cancelamento com estorno');
assert.equal(sandbox.sumiuPresencaComDebito(local,banco([marca(q)],[mov(q,-1)])),false,'mudança de horário com extrato atualizado');
assert.equal(sandbox.sumiuPresencaComDebito(local,banco([marca(k)],[mov(k,-1)])),false);
assert.equal(sandbox.sumiuPresencaComDebito(banco([marca(k,{bancoRef:b})],[mov(b,-1)]),banco([marca(q,{bancoRef:b})],[mov(b,-1)])),false,'outro participante ainda presente');
assert.equal(sandbox.sumiuPresencaComDebito(local,banco([marca(k,{tipo:'avisou'})],[mov(k,-1)])),true,'aviso não substitui presença com débito');
assert.equal(sandbox.sumiuPresencaComDebito({},{}),false);
console.log('✓ Leitura protege presenças mesmo com contagem igual e respeita estorno e saldo compartilhado');

async function tocar(movs, {isLoc=false, bancoRef='', presencas=[], resposta=false, versaoOk=true}={}){
  let descontou=0, gravou=0, versoes=0, perguntas=0, desfazer=null;
  const aviso=[], data='2026-12-05', hora='07:00', entry={id:'e',alunoId:aluno.id,tipo:isLoc?'locacao':'aula',hora};
  const c=vm.createContext({
    DB:{alunos:[aluno],movs,presencas}, HORAS:[hora], agDate:data,
    entriesFor:()=>[entry], presId:()=>k, creditoDaEntrada:()=>1,
    ehAvisou:p=>p.tipo==='avisou', ehFalta:p=>p.tipo==='falta', ehMarca:()=>false,
    movimentosDaMarca:(_,ref)=>movs.filter(m=>m.ref===ref),
    chaveBancoAula:()=>bancoRef, ordemDoDebito:()=>({ordem:['creditos'],campoTipo:'creditos',podeRepos:true}),
    debitarDoBanco:()=>{descontou++;return {natural:true,partes:{creditos:1}};},
    mover:()=>{descontou++;}, dKey:d=>typeof d==='string'?d:d.toISOString().slice(0,10), movsDe:()=>movs, logAct(){},
    qtdAulaTxt:v=>v+' aula', fmtCred:String, saldo:()=>2, toast:s=>aviso.push(s),
    credExato:v=>Math.round(v*1e6)/1e6, fmtDataCurta:String, duracaoLocTxt:m=>m+' min',
    confirm:()=>{perguntas++;return resposta;}, guardarVersoes:async()=>{versoes++;return versaoOk;},
    toastDesfazer:(s,fn)=>{aviso.push(s);desfazer=fn;}, marcarRemovida(){},
    renderAgenda(){},renderAlunos(){},renderDash(){},persist:()=>{gravou++;}
  });
  vm.runInContext(trecho('function estornoPorRef(','/* Levar um saldo')+trecho('function togglePresencaUm(','/* Filtro por tipo'),c);
  await c.togglePresencaUm('e');
  return {descontou,gravou,versoes,perguntas,aviso,desfazer,marcas:c.DB.presencas.length,DB:c.DB};
}
(async()=>{
for(const [movs,opts] of [[[mov(k,-1)],{}],[[mov(k,-1,'locCred')],{isLoc:true}],[[mov(b,-1)],{bancoRef:b}]]){
  // Cancelar a pergunta: nada muda, nenhum desconto novo.
  const r=await tocar(movs,opts);
  assert.deepEqual([r.descontou,r.gravou,r.versoes,r.perguntas,r.marcas],[0,0,0,1,0]);
  assert.match(r.aviso[0],/Nada mudou/);
  // Confirmar: guarda a versão e recoloca o ✓ ligado ao desconto que já existe.
  const s=await tocar(movs.map(m=>({...m})),{...opts,resposta:true});
  assert.deepEqual([s.descontou,s.gravou,s.versoes,s.marcas],[0,1,1,1],'recoloca sem descontar');
  const reg=s.DB.presencas[0];
  assert.equal(reg.k,k);assert.equal(reg.custo,1);assert.equal(reg.tipo,opts.isLoc?'locacao':'aula');
  if(opts.bancoRef){assert.equal(reg.bancoRef,b);assert.equal(JSON.stringify(s.DB.movs[0].marcasRefs),JSON.stringify([k]));}
  assert.equal(s.DB.movs.length,1,'o extrato não ganha linha');
  assert.match(s.aviso[0],/nenhum crédito descontado/);
  // Desfazer tira só a marca recolocada; o extrato fica como estava.
  s.desfazer();
  assert.equal(s.DB.presencas.length,0);assert.equal(s.DB.movs.length,1);
  if(opts.bancoRef)assert.equal(s.DB.movs[0].marcasRefs,undefined);
}
const semVersao=await tocar([mov(k,-1)],{resposta:true,versaoOk:false});
assert.deepEqual([semVersao.descontou,semVersao.gravou,semVersao.marcas],[0,0,0],'sem versão salva, nada muda');
const ok=await tocar([mov(k,-1),mov(k,1)]);
assert.deepEqual([ok.descontou,ok.gravou,ok.perguntas,ok.marcas],[1,1,0,1],'estorno permite remarcar e descontar só uma vez');
const compartilhado=await tocar([mov(b,-1)],{bancoRef:b,presencas:[marca(q,{bancoRef:b})]});
assert.deepEqual([compartilhado.descontou,compartilhado.gravou,compartilhado.marcas],[0,1,2]);
console.log('✓ Desconto sem ✓: pergunta, recoloca sem descontar de novo (com versão e desfazer); remarcação após estorno e segundo membro da dupla funcionam');
})().catch(e=>{console.error(e);process.exit(1);});

let click=0, grava=0, meta;
const DB={savedAt:123,ultimoBackup:50,alunos:[aluno]};
const c=vm.createContext({DB,Blob,URL:{createObjectURL:()=> 'blob:teste'},
  document:{createElement:()=>({click:()=>{click++;}})},persist:()=>{grava++;},
  guardarMetaProtecao:v=>{meta=v;},dKey:()=> '2026-12-05',toast(){}});
vm.runInContext(trecho('function exportBackup(','/* Mostra o retrato'),c);
const antes=JSON.stringify(DB);c.exportBackup();
assert.equal(JSON.stringify(DB),antes);assert.equal(grava,0);assert.equal(click,1);assert.ok(meta.backupLocal>0);
console.log('✓ Exportar não muda a cópia de trabalho nem agenda envio à nuvem');
