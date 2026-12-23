let chromium;
try{({chromium}=require('playwright'));}catch(e){({chromium}=require(process.env.PW||'/opt/node22/lib/node_modules/playwright'));}
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 let f=path.join(root,decodeURI(req.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
 if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end('Missing');}
});
const AGORA=new Date('2026-12-17T07:00:00-03:00');
const alunos=[
 {id:'ap',codigo:'5501',nome:'Aprovado de Teste',tipo:'Particular',plano:4,creditos:3,repos:0,mensalidade:640,status:'pago',diaVenc:10,valorAula:160,ativo:true},
 {id:'pe',codigo:'5502',nome:'Pendente de Teste',tipo:'Particular',plano:4,creditos:2,repos:1,mensalidade:640,status:'pendente',diaVenc:10,valorAula:160,ativo:true}
];
const data={alunos,lancamentos:[],meta:10000,agenda:{fixos:[],eventos:[],excecoes:[]},presencas:[],compromissos:[],aviso:'',savedAt:Date.now(),mesPagamentos:'2026-12',mesCreditos:'2026-12'};
const GRADE={fixos:[{id:'f1',cod:'5501',dia:4,hora:'18:00',tipo:'aula',nome:'Aprovado de Teste'},{id:'f2',cod:'5502',dia:5,hora:'19:00',tipo:'aula',nome:'Pendente de Teste'}],
 eventos:[{id:'e1',cod:'5501',data:'2026-12-18',hora:'08:00',tipo:'aula',nome:'Aprovado de Teste'},{id:'e2',cod:'5502',data:'2026-12-18',hora:'09:00',tipo:'aula',nome:'Pendente de Teste'},{id:'b1',data:'2026-12-18',hora:'12:00',tipo:'bloqueio',motivo:'médico'}],
 excecoes:[{fixoId:'f1',data:'2026-12-24'}],duracoes:[]};
let count=0;async function check(n,fn){await fn();console.log('✅ '+n);count++;}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.JV_BROWSER||undefined,args:['--no-sandbox']});
 try{
  const c=await browser.newContext({viewport:{width:390,height:852},timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==base)return r.abort();if(u.pathname.includes('/lib/firebase-'))return r.fulfill({body:'',contentType:'text/javascript'});return r.continue();});
  await c.addInitScript(db=>{localStorage.setItem('jvtenis-gestao-v1',JSON.stringify(db));sessionStorage.setItem('jv-bk-adiar','1');},data);
  const g=await c.newPage(),erros=[];g.on('pageerror',e=>erros.push(e.message));
  await g.clock.setFixedTime(AGORA);
  await g.goto(base+'/app-gestao/',{waitUntil:'load'});await g.waitForFunction(()=>typeof publicacaoLegadaEnxuta==='function'&&typeof DB!=='undefined'&&DB.alunos&&DB.alunos.length===2,null,{timeout:20000});
  const VINC={'uid-ap':{codigo:'5501',alunoId:'ap',ativo:true,ts:1},'uid-velho':{codigo:'5502',alunoId:'pe',ativo:false,ts:1}};
  await check('publicação atômica sem cadastros legados e sem código de terceiro',async()=>{
    const result=await g.evaluate(async ({GRADE,VINC})=>{
      ehDono=()=>true;hasCloud=()=>true;
      const writes=[];let offline=false;
      window.fbDB={ref:path=>({get:async()=>{if(offline)throw Error('offline');return {exists:()=>true,val:()=>VINC};},update:async v=>writes.push(v)})};
      const pub={alunos:DB.alunos.map(alunoPublicado),grade:GRADE,torneio:{jogadores:[{name:'Jogador',cod:'5502',creditos:3}]}};
      await publicarSeguro(pub);
      offline=true;let erro=false;try{await publicarSeguro(pub);}catch(e){erro=true;}
      return {writes,erro};
    },{GRADE,VINC});
    assert.equal(result.erro,true);assert.equal(result.writes.length,1);
    const w=result.writes[0],leg=w['jvtenis-app-aluno'];
    assert.deepEqual(JSON.parse(leg).alunos,[]);
    for(const raw of [leg,w['jvtenis-app-publico']])assert.doesNotMatch(raw,/5501|5502|de Teste|médico|creditos/);
    assert.equal(JSON.parse(w['alunos_privados/uid-ap']).aluno.codigo,'5501');
    assert.doesNotMatch(w['alunos_privados/uid-ap'],/5502|Pendente de Teste/);
    assert.equal(w['alunos_privados/uid-velho'],undefined);
    assert.equal(JSON.parse(leg).grade.eventos[0].tipo,'ocupado');
  });
  await check('celular novo pede acesso sem consultar o legado',async()=>{
    const a=await c.newPage();await a.goto(base+'/app-aluno/');
    const r=await a.evaluate(async()=>{
      const writes=[];window.AUTH_USER={uid:'novo'};
      window.fbDB={ref:path=>({get:async()=>({exists:()=>false}),set:async value=>writes.push([path,value])})};
      carregarMeuNuvem=async()=>{};esperarAuth=async()=>{};
      const tenta=async cod=>{document.getElementById('code-in').value=cod;await entrar();return document.getElementById('login-err').textContent;};
      return {msg:await tenta('5501'),outra:await tenta('9999'),writes,eu:EU};
    });
    assert.equal(r.msg,r.outra);assert.match(r.msg,/Acesso solicitado/);assert.equal(r.eu,null);
    assert.equal(r.writes[0][0],'jvtenis/fila_vinculos/novo');
  });
  assert.deepEqual(erros,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
