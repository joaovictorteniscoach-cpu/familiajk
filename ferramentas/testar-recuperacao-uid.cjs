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
