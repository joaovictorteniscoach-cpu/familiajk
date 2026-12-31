/* Dados fictícios, sem rede: só a cópia que foi conferida pode entrar no
   aparelho. A versão local deve estar guardada antes da substituição. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),a=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../app-gestao/lib/app-gestao.js'),'utf8');
const pedaco=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);if(i<0||j<=i)throw Error(a);return src.slice(i,j);};
const code=pedaco('function canonDados(','async function assinaturaDados(')+pedaco('function conteudoBancoConferivel(','function tentarSalvarProtegido(');
const db=(n)=>({alunos:[{id:'teste',nome:'Pessoa fictícia',creditos:n,mensalidade:n*100,status:'pendente'}],agenda:{fixos:[],eventos:[],excecoes:[]},lancamentos:[],movs:[],presencas:[],savedAt:n});
function preparar({cloud=db(2),backup=true,confirmar=true,mudarLocal=false}={}){
  const local=db(1),visto=db(2),gravadas=[],snapshots=[],avisos=[];
  const modal={classList:{add(){}}},box={innerHTML:''},bt={disabled:false};
  const c=vm.createContext({
    DB:local,_conflitoNuvem:{no:{banco:visto},banco:visto},cloudPending:true,_abriuSemConferir:true,_salvamentoEmCurso:false,
    _basePartes:null,_basePartesLida:false,_basePartesAssinatura:null,_enviado:null,_removidos:null,
    document:{getElementById:k=>({'pd-diferencas':box,'pd-carregar':bt,'ov-conflito-nuvem':modal}[k]||null)},
    CARREGADO:true,window:{_espacoAberto:true},ehDono:()=>true,hasCloud:()=>true,
    KEY:'fake-key',PRAZO_NUVEM:20,confirm:()=>confirmar,HIST:{},snapDB:()=>({}),fmt:()=>'R$ ••••',esc:String,
    bancoDasPartes:r=>r?.banco,comPrazo:p=>p,v2ref:()=>({get:async()=>({exists:()=>!!cloud,val:()=>({banco:cloud})})}),
    assinaturaDados:async()=> 'fake-20',marcasDasPartes:()=>({}),guardarVersoes:async json=>{snapshots.push(json);if(mudarLocal)local.alunos[0].creditos=96;return backup;},
    toast:x=>avisos.push(x),lsSet:(k,v)=>{gravadas.push([k,v]);return true;},marcarSemNuvem:()=>{},guardarBaseSincronizacao:async()=>true,guardarMetaProtecao:()=>{},
    closeModal:()=>{},setSave:()=>{},renderAll:()=>{}
  });
  vm.runInContext(code,c);
  return {c,local,visto,gravadas,snapshots,avisos,box,bt,rodar:()=>vm.runInContext('carregarNuvemConferida()',c)};
}
(async()=>{
  let t=preparar({cloud:db(3)});
  await t.rodar();
  a.equal(t.gravadas.length,0);a.equal(t.snapshots.length,0);a.equal(t.c.DB,t.local);
  a.equal(t.c._conflitoNuvem.banco.alunos[0].creditos,3);
  a.match(t.box.innerHTML,/desde a última conferência/);a.equal(t.bt.disabled,false);
  console.log('✅ Versão da nuvem mudou: pede nova conferência sem gravar ou trocar nada');

  t=preparar({backup:false});await t.rodar();
  a.equal(t.gravadas.length,0);a.equal(t.c.DB,t.local);a.match(t.avisos.join(' '),/cópia local/);
  console.log('✅ Falha do backup local bloqueia a substituição');

  t=preparar({mudarLocal:true});await t.rodar();
  a.equal(t.gravadas.length,0);a.equal(t.c.DB.alunos[0].creditos,96);
  console.log('✅ Alteração local feita enquanto o backup era gravado é preservada');

  t=preparar({confirmar:false});await t.rodar();
  a.equal(t.gravadas.length,0);a.equal(t.snapshots.length,0);
  console.log('✅ Cancelar a confirmação não deixa efeitos');

  const cloud=db(2);cloud.savedAt=89;t=preparar({cloud});await t.rodar();
  a.equal(t.snapshots[0],JSON.stringify(t.local));a.equal(t.gravadas.length,1);a.equal(t.c.DB,cloud);a.equal(t.c._conflitoNuvem,null);a.equal(t.c.cloudPending,false);
  console.log('✅ Cópia confirmada é guardada antes de carregar; mudança só no carimbo não bloqueia');

  t=preparar();
  const local=db(1),nuvem=db(2);
  local.agenda.fixos=[{id:'f1',hora:'08:00'},{id:'f2',hora:'09:00'}];nuvem.agenda.fixos=local.agenda.fixos.slice().reverse();
  local.lancamentos=[{id:'a',valor:2000}];nuvem.lancamentos=[{id:'a',valor:3000},{id:'b',valor:70}];
  const rows=t.c.diferencasEntreBancos(local,nuvem);
  a.ok(!rows.some(x=>x.nome==='Agenda'));
  a.ok(rows.some(x=>/1 linha.*2 na nuvem/.test(x.detalhe)&&x.nome==='Caixa'));
  a.match(rows.find(x=>x.nome==='Pessoa fictícia').detalhe,/R\$ ••••/);
  a.doesNotMatch(rows.find(x=>x.nome==='Pessoa fictícia').detalhe,/\b(100|200)\b/);
  console.log('✅ Comparação usa contagem, não ordenação; não revela valores mascarados');
})().catch(e=>{console.error(e);process.exitCode=1;});
