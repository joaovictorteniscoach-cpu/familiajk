// Simulação sem rede: nenhuma gravação remota e corrida com edição em andamento.
const assert=require('node:assert/strict');
require("./testar-protecao-presencas.cjs");
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app-gestao/lib/app-gestao.js'),'utf8');
function bloco(inicio,fim){
  const i=src.indexOf(inicio),j=src.indexOf(fim,i+1);
  assert.ok(i>=0&&j>i,inicio);return src.slice(i,j);
}
const cl=bloco('function comPrazo(','async function cloudGet(')
  +bloco('function canonDados(','async function assinaturaDados(')
  +bloco('function conteudoBancoConferivel(','function diferencasEntreBancos(')
  +bloco('function sumiuPresencaComDebito(','function motivoParaPerguntar(')
  +bloco('let _releituraBanco=null','function atualizarDaNuvem(');
const db=(saldo,savedAt)=>({alunos:[{id:'fake',creditos:saldo}],agenda:{fixos:[],eventos:[],excecoes:[]},lancamentos:[],movs:[],presencas:[],savedAt});
function setup({after=db(2,102),before=db(1,101),backupOK=true,saveOK=true}={}){
  let cache=JSON.stringify(before),leituras=0,backups=0,locais=0;
  let concluir;const leitura=new Promise(r=>{concluir=()=>r({exists:()=>after!=null,val:()=>after});});
  const c=vm.createContext({setTimeout,clearTimeout,DB:before,_basePartes:before,_basePartesLida:true,
    CARREGADO:true,window:{_espacoAberto:true},hasCloud:()=>true,_nuvemLigada:true,
    document:{hidden:false,querySelector:s=>s==='#pg-dash.on'?{}:null},
    _cadSalvando:false,cloudPending:false,salvouSemNuvem:()=>false,_conflitoNuvem:null,
    _salvamentoEmCurso:null,_carregandoNuvemConferida:false,_abriuSemConferir:false,
    PRAZO_NUVEM:50,_nuvemMuda:false,lastCloudError:'',KEY:'local-teste',RAIZ:'raiz-teste',
    lsGet:()=>cache,lsSet:(_k,v)=>{locais++;if(saveOK)cache=v;return saveOK;},
    espacoCadastro:()=>'teste',bancoDasPartes:x=>x,pareceSemente:()=>false,
    resumoBanco:x=>{const d=typeof x==='string'?JSON.parse(x):x;return{savedAt:d.savedAt,alunos:d.alunos.length,lancamentos:d.lancamentos.length};},
    registrarConflitoNuvem:no=>{c._conflitoNuvem={no};},
    motivoParaPerguntar:(a,b)=>a.alunos<b.alunos||a.lancamentos<b.lancamentos?'encolheu':'',
    assinaturaDados:async()=> 'assinatura',marcasDasPartes:()=>({}),
    v2ref:()=>({get:()=>{leituras++;return leitura;}}),
    guardarVersoes:async()=>{backups++;return backupOK;},guardarBaseSincronizacao:async()=>true,guardarMetaProtecao:()=>{},
    setSave:()=>{},renderAll:()=>{},esquecerCachePersonal:()=>{},HIST:{},snapDB:()=>({})});
  vm.runInContext(cl,c);
  return {c,concluir,cont:()=>[leituras,backups,locais],run:()=>vm.runInContext('relerBancoAoRetomar()',c)};
}
(async()=>{
  let t=setup();const a=t.run(),b=t.run();t.concluir();assert.equal(await a,true);assert.equal(await b,true);
  assert.deepEqual(t.cont(),[1,1,1]);assert.equal(t.c.DB.alunos[0].creditos,2);
  assert.equal(await t.run(),false);assert.deepEqual(t.cont(),[1,1,1]);
  t=setup({after:db(1,101)});let v=t.run();t.concluir();assert.equal(await v,true);assert.deepEqual(t.cont(),[1,0,0]);
  t=setup();v=t.run();t.c.DB.alunos[0].creditos=9;t.c.cloudPending=true;t.concluir();
  assert.equal(await v,false);assert.equal(t.c.DB.alunos[0].creditos,9);assert.deepEqual(t.cont(),[1,0,0]);
  t=setup();t.c._conflitoNuvem={};assert.equal(await t.run(),false);assert.deepEqual(t.cont(),[0,0,0]);
  t=setup();t.c.document.querySelector=()=>({});assert.equal(await t.run(),false);assert.deepEqual(t.cont(),[0,0,0]);
  t=setup({backupOK:false});v=t.run();t.concluir();assert.equal(await v,false);assert.deepEqual(t.cont(),[1,1,0]);assert.equal(t.c.DB.alunos[0].creditos,1);
  t=setup({saveOK:false});v=t.run();t.concluir();assert.equal(await v,false);assert.deepEqual(t.cont(),[1,1,1]);assert.equal(t.c.DB.alunos[0].creditos,1);
  t=setup({after:{...db(2,102),alunos:[]}});v=t.run();t.concluir();assert.equal(await v,false);assert.deepEqual(t.cont(),[1,0,0]);
  t=setup({after:db(8,100)});v=t.run();t.concluir();assert.equal(await v,false);assert.deepEqual(t.cont(),[1,0,0]);
  t=setup();v=t.run();t.c.espacoCadastro=()=>'outro';t.concluir();assert.equal(await v,false);assert.deepEqual(t.cont(),[1,0,0]);
  const presencas=[{k:'aula-1',tipo:'aula'}], movs=[{ref:'aula-1',campo:'creditos',delta:-1}];
  t=setup({before:{...db(1,101),presencas,movs},after:{...db(1,102),presencas:[{k:'aula-2',tipo:'aula'}],movs}});
  v=t.run();t.concluir();assert.equal(await v,false);assert.deepEqual(t.c.DB.presencas,presencas);
  assert.ok(t.c._conflitoNuvem);assert.deepEqual(t.cont(),[1,0,0]);
  t=setup({before:{...db(1,101),presencas,movs},after:{...db(2,102),movs:[...movs,{ref:'aula-1',campo:'creditos',delta:1}]}});
  v=t.run();t.concluir();assert.equal(await v,true);assert.equal(t.c.DB.presencas.length,0);
  t=setup();assert.equal(await vm.runInContext('comPrazo(new Promise(()=>{}),1,42)',t.c),42);assert.equal(t.c._nuvemMuda,false);
  assert.equal(await vm.runInContext('comPrazo(new Promise(()=>{}),1,42,true)',t.c),42);assert.equal(t.c._nuvemMuda,true);
  console.log('✅ 14 cenários: retomada, concorrência, backup, armazenamento, regressão e consultas secundárias');
})().catch(e=>{console.error(e);process.exitCode=1;});
