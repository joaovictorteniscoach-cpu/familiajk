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

function tocar(movs, {isLoc=false, bancoRef='', presencas=[]}={}){
  let descontou=0, gravou=0;
  const aviso=[], data='2026-12-05', hora='07:00', entry={id:'e',alunoId:aluno.id,tipo:isLoc?'locacao':'aula',hora};
  const c=vm.createContext({
    DB:{alunos:[aluno],movs,presencas}, HORAS:[hora], agDate:data,
    entriesFor:()=>[entry], presId:()=>k, creditoDaEntrada:()=>1,
    ehAvisou:p=>p.tipo==='avisou', ehFalta:p=>p.tipo==='falta', ehMarca:()=>false,
    movimentosDaMarca:(_,ref)=>movs.filter(m=>m.ref===ref),
    chaveBancoAula:()=>bancoRef, ordemDoDebito:()=>({ordem:['creditos'],campoTipo:'creditos',podeRepos:true}),
    debitarDoBanco:()=>{descontou++;return {natural:true,partes:{creditos:1}};},
    mover:()=>{descontou++;}, dKey:d=>d, movsDe:()=>movs, logAct(){},
    qtdAulaTxt:String, fmtCred:String, saldo:()=>2, toast:s=>aviso.push(s),
    renderAgenda(){},renderAlunos(){},renderDash(){},persist:()=>{gravou++;}
  });
  vm.runInContext(trecho('function estornoPorRef(','/* Levar um saldo')+trecho('function togglePresencaUm(','/* Filtro por tipo'),c);
  c.togglePresencaUm('e');
  return {descontou,gravou,aviso,marcas:c.DB.presencas.length};
}
for(const [movs,opts] of [[[mov(k,-1)],{}],[[mov(k,-1,'locCred')],{isLoc:true}],[[mov(b,-1)],{bancoRef:b}]]){
  const r=tocar(movs,opts);
  assert.deepEqual([r.descontou,r.gravou,r.marcas],[0,0,0]);
  assert.match(r.aviso[0],/já tem um desconto/);
}
const ok=tocar([mov(k,-1),mov(k,1)]);
assert.deepEqual([ok.descontou,ok.gravou,ok.marcas],[1,1,1],'estorno permite remarcar e descontar só uma vez');
const compartilhado=tocar([mov(b,-1)],{bancoRef:b,presencas:[marca(q,{bancoRef:b})]});
assert.deepEqual([compartilhado.descontou,compartilhado.gravou,compartilhado.marcas],[0,1,2]);
console.log('✓ Reconferência órfã não desconta; remarcação após estorno e segundo membro da dupla funcionam');

let click=0, grava=0, meta;
const DB={savedAt:123,ultimoBackup:50,alunos:[aluno]};
const c=vm.createContext({DB,Blob,URL:{createObjectURL:()=> 'blob:teste'},
  document:{createElement:()=>({click:()=>{click++;}})},persist:()=>{grava++;},
  guardarMetaProtecao:v=>{meta=v;},dKey:()=> '2026-12-05',toast(){}});
vm.runInContext(trecho('function exportBackup(','/* Mostra o retrato'),c);
const antes=JSON.stringify(DB);c.exportBackup();
assert.equal(JSON.stringify(DB),antes);assert.equal(grava,0);assert.equal(click,1);assert.ok(meta.backupLocal>0);
console.log('✓ Exportar não muda a cópia de trabalho nem agenda envio à nuvem');
