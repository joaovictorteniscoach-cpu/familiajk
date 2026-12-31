const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../app-aluno/index.html'),'utf8');
const names=['solicitarVinculo','refreshSeguroRaw','juntarGradeSegura'];
const functions=names.map(n=>src.match(new RegExp('(?:async )?function '+n+'\\([^]*?\\n\\}'))[0]).join('\n');
async function run({link=null,fail=false,requestFail=false,priv=null}={}){
 const accesses=[],writes=[];
 const snap={exists:()=>!!link,val:()=>link};
 const context={MEU:{codigo:'1234'},VINCULO_ESTADO:'desconhecido',VINC_KEY:'aluno_vinculos',VINC_REQ_KEY:'fila_vinculos',PRIV_KEY:'alunos_privados',SECUREPUBKEY:'publico',PRAZO_NUVEM:50,hasCloud:()=>true,esperarAuth:async()=>{},authUid:()=> 'uid-ficticio',comPrazo:async p=>p,localStorage:{removeItem(){}},lsSet(){},renovarAvisosNuvem(){},cloudGet:async p=>{accesses.push(p);return p==='publico'?JSON.stringify({grade:{}}):priv?JSON.stringify(priv):null},window:{fbDB:{ref:p=>({get:async()=>{if(fail)throw Error('rede');return snap},set:async v=>{if(requestFail)throw Error('rede');writes.push([p,v])}})}}};
 vm.createContext(context);vm.runInContext(functions,context);
 const result=await context.refreshSeguroRaw();return {result,accesses,writes,state:context.VINCULO_ESTADO};
}
(async()=>{
 let r=await run();assert.equal(r.result.raw,null);assert.equal(r.state,'pendente');assert.equal(r.writes.length,1);assert.equal(r.writes[0][0],'jvtenis/fila_vinculos/uid-ficticio');assert.equal(r.accesses.length,0);
 r=await run({fail:true});assert.equal(r.state,'desconhecido');assert.equal(r.writes.length,0);assert.equal(r.accesses.length,0);
 r=await run({requestFail:true});assert.equal(r.state,'sem-vinculo');assert.equal(r.result.raw,null);
 r=await run({link:{ativo:false,codigo:'1234'}});assert.equal(r.state,'pendente');assert.equal(r.accesses.length,0);
 r=await run({link:{ativo:true,codigo:'5678'}});assert.equal(r.state,'pendente');assert.equal(r.accesses.length,0);
 r=await run({link:{ativo:true,codigo:'1234'}});assert.equal(r.state,'aprovado-sem-dados');assert.equal(r.writes.length,0);
 r=await run({link:{ativo:true,codigo:'1234'},priv:{aluno:{codigo:'5678'}}});assert.equal(r.result.raw,null);
 r=await run({link:{ativo:true,codigo:'1234'},priv:{aluno:{codigo:'1234',creditos:7}}});assert.equal(r.state,'ativo');assert.equal(JSON.parse(r.result.raw).alunos[0].creditos,7);assert.equal(r.writes.length,0);
 console.log('8 casos de recuperação UID OK (dados fictícios)');
})().catch(e=>{console.error(e);process.exit(1)});

// A criação do cadastro não pode autorizar o UID declarado pelo solicitante.
const gestao=fs.readFileSync(path.join(__dirname,'../app-gestao/lib/app-gestao.js'),'utf8');
async function verificarGestao(){
 const al={id:'a1',nome:'Teste',codigo:'1234',creditos:7},r={codigo:'1234',uid:'teste',ts:22};
 let atual=r,antes=null,confirmado=false,fiscalAtivo=false; const fiscalPerfil={nome:'Teste fiscal'};
 const writes=[];let code=9875;const DBStubCode=()=>String(++code);
 const c={DB:{alunos:[al]},CADASTROS:{novo:{nome:'Novo',uid:'desconhecido'}},VINC_LIDO:true,VINCULOS:{},VINC_REQ_LIST:[r],
  VINC_KEY:'links',VINC_REQ_KEY:'pedidos',PRIV_KEY:'privados',ehDono:()=>true,hasCloud:()=>true,
  fiscalAdmin:()=>true,fiscalDisponivel:async()=>fiscalAtivo,FISC_INTAKE:'fiscal-intake',fiscalPedidoValido:(key,c,p)=>!!p&&c.uid===key,uidCadastroLivre:async()=>true,genCode:()=>DBStubCode(),confirm:()=>confirmado,toast(){},renderVinculos(){},logAct(){},renderAll(){},renderCadastros(){},persist(){},doPublish:async()=>true,
  window:{fbDB:{ref:p=>({get:async()=>({val:()=>p.includes('fiscal-intake/')?fiscalPerfil:p.includes('/pedidos/')?atual:antes}),remove:async()=>writes.push(p),set:async v=>writes.push(v),update:async u=>writes.push(u)})}}};
 vm.createContext(c);
 for(const n of ['aprovarCadastro','aprovarVinculoReq'])vm.runInContext(gestao.match(new RegExp('async function '+n+'\\([^]*?\\n\\}'))[0],c);
 vm.runInContext(gestao.match(/function fiscalAprovacaoPayload\([^\n]+/)[0],c);
 await c.aprovarCadastro('novo');assert.deepEqual(writes.splice(0),['jvtenis/fila_cadastros/novo']);
 fiscalAtivo=true;c.CADASTROS.fiscal={nome:'Novo fiscal',uid:'fiscal'};
 await c.aprovarCadastro('fiscal');assert.equal(writes.length,2);assert.equal(Object.keys(writes[0]).length,1);assert.match(Object.keys(writes[0])[0],/^fiscal_v1\//);assert.equal(writes[1],'jvtenis/fila_cadastros/fiscal');writes.length=0;
 await c.aprovarVinculoReq(0);assert.equal(writes.length,0);
 confirmado=true;atual={...r,ts:23};await c.aprovarVinculoReq(0);assert.equal(writes.length,0);
 atual=r;antes={ativo:true,alunoId:'outro',codigo:'9876'};await c.aprovarVinculoReq(0);assert.equal(writes.length,0);
 antes=null;await c.aprovarVinculoReq(0);assert.equal(writes.length,1);
 assert.equal(writes[0]['links/teste'].alunoId,al.id);assert.equal(writes[0]['privados/teste'],null);
 assert.equal(writes[0]['pedidos/teste'],null);assert.equal(al.creditos,7);
 console.log('Gestão OK: cadastro separado, confirmação, pedido alterado, conflito e aprovação');
}
verificarGestao().catch(e=>{console.error(e);process.exit(1)});

// Uma nova leitura sem vínculo/dados nunca conserva a sessão privada anterior.
(async()=>{
 const nodes={};const el=id=>nodes[id]||(nodes[id]={style:{},value:'',textContent:''});
 const c={MEU:{codigo:'1234'},EU:{codigo:'1234'},PUB:{alunos:[{}]},VINCULO_ESTADO:'desconhecido',
  refreshSeguroRaw:async()=>({raw:null,disponivel:true}),document:{getElementById:el},toast(){}};
 vm.createContext(c);vm.runInContext(src.match(/async function refresh\([^]*?\n\}/)[0],c);
 assert.equal(await c.refresh(true),false);assert.equal(c.EU,null);assert.equal(c.PUB,null);
 assert.equal(el('app').style.display,'none');assert.equal(el('login').style.display,'flex');
 console.log('Sessão anterior encerrada quando não há confirmação online');
})().catch(e=>{console.error(e);process.exit(1)});
