/* Cópia antiga da publicação (jvtenis-app-aluno) só com quem ainda espera
   aprovação (17/12, item crítico da lista do João). Essa cópia pode ser lida
   por qualquer login anônimo enquanto a regra final não é publicada: o aluno
   com aparelho aprovado sai dela (nome, código, saldo, situação) e as aulas
   dele viram "ocupado". O aparelho ainda não aprovado continua vendo as
   próprias aulas. Só dados fictícios, nada sai para a internet. */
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
  const montar=(links)=>g.evaluate(({GRADE,links})=>{
   const pub={alunos:DB.alunos.map(alunoPublicado),historico:{x:1},grade:JSON.parse(JSON.stringify(GRADE)),
    chuvas:[{data:'2026-12-10',hora:'08:00',cods:['5501','5502']},{data:'2026-12-11',hora:'08:00',cods:['5501']}],torneio:null};
   return publicacaoLegadaEnxuta(pub,codigosComAppAprovado(links));
  },{GRADE,links});

  let legado;
  await check('aluno com aparelho aprovado sai da cópia aberta; quem espera aprovação fica',async()=>{
   legado=await montar(VINC);
   assert.deepEqual(legado.alunos.map(a=>a.codigo),['5502']);
   assert.equal(legado.soPendentes,1);
   const txt=JSON.stringify(legado);
   assert.ok(!txt.includes('Aprovado de Teste')&&!txt.includes('5501'),'nem nome nem código do aprovado, em nenhum lugar da cópia');
   assert.equal(legado.codigosComApp,undefined,'nenhuma lista de códigos dos aprovados');
   assert.equal(legado.alunos[0].mensalidade,null,'valores continuam fora');
   assert.deepEqual(legado.historico,{});
  });
  await check('grade: aulas do aprovado viram "ocupado" sem nome; as do pendente ficam como estavam',async()=>{
   const f1=legado.grade.fixos.find(x=>x.id==='f1'),e1=legado.grade.eventos.find(x=>x.id==='e1');
   assert.equal(f1.tipo,'ocupado');assert.equal(f1.cod,undefined);assert.equal(f1.nome,undefined);
   assert.equal(e1.tipo,'ocupado');assert.equal(e1.cod,undefined);
   assert.equal(legado.grade.eventos.find(x=>x.id==='e2').cod,'5502');
   assert.equal(legado.grade.fixos.find(x=>x.id==='f2').cod,'5502');
   const b1=legado.grade.eventos.find(x=>x.id==='b1');assert.equal(b1.tipo,'bloqueio');assert.equal(b1.motivo,undefined,'motivo pessoal não vai');
   assert.deepEqual(legado.grade.excecoes,[{fixoId:'f1',data:'2026-12-24'}]);
   assert.deepEqual(legado.chuvas,[{data:'2026-12-10',hora:'08:00',cods:['5502']}]);
  });
  await check('aparelho revogado não conta como aprovado; aprovado com outro aparelho revogado continua fora',async()=>{
   const soRevogado=await montar({'uid-x':{codigo:'5501',alunoId:'ap',ativo:false,ts:1}});
   assert.deepEqual(soRevogado.alunos.map(a=>a.codigo),['5501','5502'],'sem aparelho aprovado: volta a ser "espera aprovação", como antes');
   const trocou=await montar({'uid-perdido':{codigo:'5501',alunoId:'ap',ativo:false,ts:1},'uid-novo':{codigo:'5501',alunoId:'ap',ativo:true,ts:2}});
   assert.deepEqual(trocou.alunos.map(a=>a.codigo),['5502'],'celular perdido revogado não reabre os dados de quem tem o novo aprovado');
   assert.ok(!JSON.stringify(trocou).includes('5501'));
   assert.equal(await g.evaluate(()=>codigosComAppAprovado(null)),null,'sem lista lida: null');
  });
  await check('desligado (22/12): a publicação grava a cópia com todos os alunos, igual a antes de 17/12',async()=>{
   const r=await g.evaluate(async VINC=>{
    const guarda={ehDono,hasCloud,cloudSet,publicarSeguro,fb:window.fbDB,CARREGADO,cloudPending};
    const escritos=[];let leuVinculos=0;
    ehDono=()=>true;hasCloud=()=>true;CARREGADO=true;cloudPending=false;
    cloudSet=async(k,v)=>{escritos.push([k,v]);};publicarSeguro=async()=>{};
    window.fbDB={ref:p=>({get:async()=>{if(/aluno_vinculos$/.test(p))leuVinculos++;return {exists:()=>true,val:()=>VINC};},set:async()=>{}})};
    try{
     await doPublish();
     const w=escritos.find(x=>x[0]===PUBKEY);
     return {flag:LEGADO_SO_PENDENTES,leg:w&&JSON.parse(w[1]),leuVinculos};
    }finally{
     ehDono=guarda.ehDono;hasCloud=guarda.hasCloud;cloudSet=guarda.cloudSet;publicarSeguro=guarda.publicarSeguro;
     window.fbDB=guarda.fb;CARREGADO=guarda.CARREGADO;cloudPending=guarda.cloudPending;
    }
   },VINC);
   assert.equal(r.flag,false,'interruptor desligado');
   assert.ok(r.leg,'grava a cópia');
   assert.deepEqual(r.leg.alunos.map(a=>a.codigo),['5501','5502'],'o aluno com aparelho aprovado continua na cópia: nenhum celular fica sem saída');
   assert.equal(r.leg.soPendentes,undefined);
   assert.equal(r.leg.alunos[0].mensalidade,null,'valores continuam fora, como antes');
   assert.equal(r.leuVinculos,0,'nem depende da lista de aparelhos');
  });
  await check('ligado: lista lida agora vai reduzida; falha ao ler a lista não grava a cópia aberta (fica a anterior) e avisa',async()=>{
   const r=await g.evaluate(async VINC=>{
    LEGADO_SO_PENDENTES=true;
    const guarda={ehDono,hasCloud,cloudSet,publicarSeguro,toast,fb:window.fbDB,CARREGADO,cloudPending};
    const escritos=[],avisos=[];let falhar=false;
    ehDono=()=>true;hasCloud=()=>true;CARREGADO=true;cloudPending=false;
    cloudSet=async(k,v)=>{escritos.push([k,v]);};publicarSeguro=async()=>{};toast=m=>avisos.push(m);
    window.fbDB={ref:p=>({get:async()=>{if(falhar&&/aluno_vinculos$/.test(p))throw new Error('sem rede');return {exists:()=>true,val:()=>VINC};},set:async()=>{}})};
    try{
     await doPublish();
     const ok=escritos.find(x=>x[0]===PUBKEY);
     falhar=true;escritos.length=0;
     await doPublish();await doPublish();
     return {ok:ok&&JSON.parse(ok[1]),falhou:escritos.filter(x=>x[0]===PUBKEY).length,avisos};
    }finally{
     ehDono=guarda.ehDono;hasCloud=guarda.hasCloud;cloudSet=guarda.cloudSet;publicarSeguro=guarda.publicarSeguro;toast=guarda.toast;
     window.fbDB=guarda.fb;CARREGADO=guarda.CARREGADO;cloudPending=guarda.cloudPending;LEGADO_SO_PENDENTES=false;
    }
   },VINC);
   assert.ok(r.ok,'com a lista lida, grava a cópia');
   assert.deepEqual(r.ok.alunos.map(a=>a.codigo),['5502']);assert.equal(r.ok.soPendentes,1);
   assert.ok(!JSON.stringify(r.ok).includes('5501'));
   assert.equal(r.falhou,0,'com falha na leitura, não grava nada na cópia aberta');
   assert.equal(r.avisos.filter(m=>/aparelhos aprovados/.test(m)).length,1,'avisa uma vez só');
  });
  await check('app do aluno com aparelho ainda não aprovado: vê as próprias aulas e o horário do outro como ocupado',async()=>{
   const a=await c.newPage();a.on('pageerror',e=>erros.push(e.message));
   await a.clock.setFixedTime(AGORA);
   await a.goto(base+'/app-aluno/',{waitUntil:'load'});await a.waitForFunction(()=>typeof slotState==='function');
   const r=await a.evaluate(leg=>{
    PUB=Object.assign({horas:['08:00','09:00','12:00','18:00','19:00'],profs:[],horarioCfg:{},horarioData:{},reservasRespostas:[]},leg);
    MEU={codigo:'5502',pedidos:[],cancelados:[],confirmadas:[],espera:[]};EU=PUB.alunos.find(x=>x.codigo==='5502');
    const d=new Date('2026-12-18T12:00:00');
    return {meu:slotState(d,'09:00').st,outro:slotState(d,'08:00').st,bloq:slotState(d,'12:00').st,eu:EU&&EU.nome};
   },legado);
   assert.equal(r.eu,'Pendente de Teste');
   assert.equal(r.meu,'meu');
   assert.notEqual(r.outro,'livre','horário do aprovado continua ocupado');
   assert.notEqual(r.outro,'meu');
   assert.notEqual(r.bloq,'livre');
  });
  await check('celular novo de quem já tem app aprovado: "este aparelho pediu acesso", sem revelar se o código existe',async()=>{
   const a=await c.newPage();a.on('pageerror',e=>erros.push(e.message));
   await a.goto(base+'/app-aluno/',{waitUntil:'load'});await a.waitForFunction(()=>typeof entrar==='function');
   const r=await a.evaluate(async leg=>{
    carregarMeuNuvem=async()=>{};
    let pediu='pendente';   // o refresh de verdade grava o pedido de acesso deste celular (VINCULO_ESTADO='pendente')
    let copia=leg;
    refresh=async()=>{if(pediu)VINCULO_ESTADO=pediu;PUB=JSON.parse(JSON.stringify(copia));EU=PUB.alunos.find(x=>x.codigo===MEU.codigo)||null;return true;};
    const tenta=async cod=>{VINCULO_ESTADO='desconhecido';document.getElementById('code-in').value=cod;await entrar();return document.getElementById('login-err').textContent;};
    const r={aprovado:await tenta('5501'),errado:await tenta('9999')};
    pediu=false;r.semPedido=await tenta('5501');   // pedido não gravado (sem internet): não promete aprovação
    pediu='aprovado-sem-dados';r.chegando=await tenta('5501');   // aprovado agora, Gestão ainda publicando
    pediu='pendente';copia=Object.assign({},leg,{soPendentes:undefined});r.copiaVelha=await tenta('9999');   // cópia de antes (todos): igual a antes
    return r;
   },legado);
   assert.match(r.aprovado,/este aparelho pediu acesso: aguarde o João aprovar/);
   assert.equal(r.errado,r.aprovado,'mesma resposta para código errado: a cópia não revela quais códigos existem');
   assert.equal(r.semPedido,'Código não encontrado. Confira com o João.','sem pedido gravado, não promete aprovação');
   assert.match(r.chegando,/já foi aprovado/);
   assert.equal(r.copiaVelha,'Código não encontrado. Confira com o João.');
  });
  assert.deepEqual(erros,[]);
  console.log(`\n${count} verificações · cópia aberta só com quem espera aprovação`);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error('❌',e);process.exit(1);});
