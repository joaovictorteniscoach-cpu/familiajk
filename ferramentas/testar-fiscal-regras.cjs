const assert=require('node:assert/strict'),{createMockUserToken}=require('@firebase/util');
const project='demo-jv-fiscal';const endpoint='http://127.0.0.1:9019/';
if(process.env.FIREBASE_DATABASE_EMULATOR_HOST!=='127.0.0.1:9019')throw new Error('Somente emulador local.');
const adm='XEulBs95uZV1JhfUuz6SmjUaeVv1',a='ficticio-a',b='ficticio-b';
const q='jvtenis/fiscal_pedidos_v1/'+a,p='jvtenis/fiscal_v1/s1',x={nome:'Pessoa Teste',pagador:'Responsavel Teste',cpf:'52998224725',endereco:'Rua Ficticia 1',cep:'80000000',tel:'41900000000',email:'ficticio@example.com',nascimento:'2000-01-01',ts:123};
async function req(uid,path,method='GET',body){const url=endpoint+path+'.json?ns='+project+'-default-rtdb'+(uid?'&auth='+encodeURIComponent(createMockUserToken({user_id:uid},project)):'');
const r=await fetch(url,{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(5000)});return r}
async function yes(uid,path,method,body){const r=await req(uid,path,method,body);assert.equal(r.status,200,await r.text());}
async function no(uid,path,method,body){const r=await req(uid,path,method,body);assert([401,403].includes(r.status),r.status+': '+await r.text());}
(async()=>{const flag='jvtenis/fiscal_capacidade_v1';await no(null,flag);await no(a,flag,'PUT',true);await no(adm,p,'PUT',x);await no(a,q,'PUT',x);await yes(adm,flag,'PUT',false);await no(adm,p,'PUT',x);await no(a,q,'PUT',x);await yes(adm,flag,'PUT',true);await yes(a,flag);await yes(adm,p,'PUT',x);for(const t of [a,b,null]){await no(t,p);await no(t,p,'PUT',x);await no(t,q);}
await no(a,'jvtenis');await no(a,'jvtenis/fiscal_v1');await no(b,q,'PUT',x);await no(null,q,'PUT',x);await no(a,q,'PUT',{...x,evil:'extra'});
await yes(a,'jvtenis','PATCH',{'fila_cadastros/ficticio-a':{uid:a,nome:x.nome,ts:123},'fiscal_pedidos_v1/ficticio-a':x});await yes(adm,q);await no(a,q);await no(b,q);await yes(adm,'jvtenis/jvtenis-app-aluno','PUT',JSON.stringify({alunos:[{nome:'Pessoa Teste'}]}));const leg=await req(b,'jvtenis/jvtenis-app-aluno');assert.equal(leg.status,200);assert(!JSON.stringify(await leg.json()).includes(x.cpf));
await yes(adm,flag,'PUT',false);await no(a,q,'PUT',x);await no(adm,p,'PUT',x);console.log('Regras fiscais: flag false bloqueia gravações; true autoriza apenas escopo privado; anon/aluno A/B/admin, atomic intake, legacy sem CPF, validação e ancestrais OK.');})().catch(e=>{console.error(e);process.exitCode=1});
