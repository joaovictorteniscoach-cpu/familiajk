/* ✓ sumido com o desconto ainda no extrato (08/12, pedido do João: "Corrigir").
   Quando a marca da aula some (cópia antiga da nuvem, por exemplo) mas a
   linha "−1" continua no extrato, a agenda recusava o ✓ para não descontar
   de novo, a conferência mandava "marcar o ✓" e o fechamento contava a aula
   como não feita. Agora o toque no ○ pergunta e recoloca o ✓ ligado ao
   desconto que já existe: nenhum saldo muda, guarda versão antes e tem
   desfazer. Só dados fictícios, relógio fixo. */
let chromium;
try{({chromium}=require('playwright'));}catch(e){({chromium}=require(process.env.PW||'/opt/node22/lib/node_modules/playwright'));}
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),AGORA=new Date('2026-12-08T12:00:00-03:00');   // terça-feira
const server=http.createServer((req,res)=>{
 const url=decodeURI(req.url.split('?')[0]),f=path.join(root,url,url.endsWith('/')?'index.html':'');
 if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch(e){res.writeHead(404).end();}
});
let count=0;async function check(n,fn){await fn();count++;console.log('✅ '+n);}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});
 try{
  const c=await browser.newContext({viewport:{width:390,height:844},timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==base)return r.abort();if(u.pathname.includes('/lib/firebase-'))return r.fulfill({body:'',contentType:'text/javascript'});return r.continue();});
  await c.addInitScript(()=>sessionStorage.setItem('jv-bk-adiar','1'));
  const p=await c.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));
  let resposta=true;const perguntas=[];p.on('dialog',d=>{perguntas.push(d.message());resposta?d.accept():d.dismiss();});
  await p.clock.setSystemTime(AGORA);await p.goto(base+'/app-gestao/',{waitUntil:'load'});
  await p.waitForFunction(()=>typeof CARREGADO!=='undefined'&&CARREGADO,null,{timeout:40000});
  await p.addStyleTag({content:'#ov-entrar,#ov-semnuvem,#barra-versao,#barra-endereco,#splash-gestao{display:none!important}'});
  await p.evaluate(()=>{
   window._toasts=[];window._versoes=0;window._versaoOk=true;
   const tOrig=toast;toast=m=>{window._toasts.push(m);tOrig(m);};
   const dOrig=toastDesfazer;toastDesfazer=(m,fn)=>{window._toasts.push(m);dOrig(m,fn);};
   const gOrig=guardarVersoes;guardarVersoes=async j=>{window._versoes++;return window._versaoOk?gOrig(j):false;};
  });
  const K='2026-12-08|07:00|a2001';
  /* Aula de hoje às 07:00 já descontada no extrato (−1), sem o ✓. */
  const preparar=()=>p.evaluate(K=>{persist=()=>{};publish=()=>{};MODO='dono';hideVals=false;Object.keys(_ultAcao).forEach(k=>delete _ultAcao[k]);
   window._toasts.length=0;window._versaoOk=true;
   DB.alunos=[{id:'a2001',nome:'Aluna Exemplo',codigo:'2001',tipo:'Particular',plano:4,planoGrupo:0,creditos:4,credGrupo:0,repos:0,locCred:0,mensalidade:640,status:'pago',ativo:true,diaVenc:10}];
   DB.movs=[];DB.presencas=[];
   DB.agenda={fixos:[],excecoes:[],eventos:[{id:'ev1',data:'2026-12-08',hora:'07:00',titulo:'Aluna Exemplo',tipo:'aula',alunoId:'a2001'}]};
   ensureFields();mover(DB.alunos[0],'creditos',-1,'Aula na agenda',K);
   agView='dia';agDate=new Date('2026-12-08T12:00:00');go('agenda',document.querySelector('.nav button[onclick*="agenda"]'));renderAll();renderAgenda();},K);
  const estado=()=>p.evaluate(K=>{const a=DB.alunos[0];return {creditos:a.creditos,extrato:saldoPeloExtrato(a,'creditos'),movs:DB.movs.length,
   pres:DB.presencas.map(x=>x.k),reg:DB.presencas.find(x=>x.k===K)||null,
   botao:(document.querySelector('#pg-agenda button.pres')||{}).textContent,
   achados:achadosDoAluno(a).map(x=>x.txt),feitas:fcDados(a,'2026-12').confirmadas.length,
   versoes:window._versoes,toasts:window._toasts.slice()};},K);
  let M0=0;   // linhas do extrato no começo (abertura + o −1)
  const tocar=async()=>{await p.evaluate(()=>Object.keys(_ultAcao).forEach(k=>delete _ultAcao[k]));await p.locator('#pg-agenda button.pres').first().click();await p.waitForTimeout(150);};

  await check('antes: a conferência diz que já foi descontada (não manda descontar) e o fechamento ainda não conta',async()=>{
   await preparar();const s=await estado();M0=s.movs;
   assert.equal(s.creditos,3);assert.equal(s.botao,'○');assert.equal(s.feitas,0);
   assert.ok(s.achados.some(x=>/já descontada\(s\) no extrato, mas sem ✓ \(08\/12 07:00\)/.test(x)),s.achados.join('\n'));
   assert.ok(!s.achados.some(x=>/sem descontar crédito/.test(x)),'não diz mais que o crédito não saiu');
  });
  await check('tocar no ○ e cancelar: nada muda',async()=>{
   resposta=false;perguntas.length=0;await tocar();resposta=true;
   assert.equal(perguntas.length,1);assert.match(perguntas[0],/já foi descontada no extrato em 08\/12 \(1 aula\), mas está sem o ✓/);
   assert.match(perguntas[0],/OK = recolocar o ✓ sem descontar de novo/);
   const s=await estado();
   assert.deepEqual([s.creditos,s.movs,s.pres.length,s.versoes,s.botao],[3,M0,0,0,'○']);
   assert.match(s.toasts.at(-1),/Nada mudou/);
  });
  await check('tocar no ○ e confirmar: guarda versão, recoloca o ✓ e nenhum saldo muda',async()=>{
   perguntas.length=0;await tocar();
   await p.waitForFunction(()=>DB.presencas.length===1);
   const s=await estado();
   assert.equal(perguntas.length,1);
   assert.deepEqual([s.creditos,s.extrato,s.movs,s.versoes,s.botao],[3,3,M0,1,'✓']);
   assert.deepEqual({k:s.reg.k,tipo:s.reg.tipo,custo:s.reg.custo,religada:s.reg.religada,partes:s.reg.partes},{k:K,tipo:'aula',custo:1,religada:'2026-12-08',partes:undefined});
   assert.match(s.toasts.at(-1),/✓ recolocado · Aluna Exemplo · nenhum crédito descontado/);
   assert.equal(s.feitas,1,'o fechamento conta a aula como feita');
   assert.ok(!s.achados.some(x=>/08\/12 07:00/.test(x)),'sai da conferência');
  });
  await check('o aviso cabe na tela do celular e o "desfazer" responde ao toque',async()=>{
   const caixa=await p.locator('#toast.show').boundingBox(),bt=await p.locator('#toast.show button').boundingBox();
   assert.ok(caixa.x>=0&&caixa.x+caixa.width<=390,'aviso dentro da tela: '+JSON.stringify(caixa));
   assert.ok(bt.x>=0&&bt.x+bt.width<=390,'botão dentro da tela');
  });
  await check('desfazer tira só o ✓ recolocado; o extrato fica como estava',async()=>{
   await p.locator('#toast.show button').click();
   const s=await estado();
   assert.deepEqual([s.creditos,s.extrato,s.movs,s.pres.length,s.botao],[3,3,M0,0,'○']);
   assert.ok(s.achados.some(x=>/já descontada/.test(x)),'volta para a conferência');
  });
  await check('depois de recolocar, tirar o ✓ devolve a aula uma vez; marcar de novo desconta uma vez, sem perguntar',async()=>{
   perguntas.length=0;await tocar();await p.waitForFunction(()=>DB.presencas.length===1);
   await tocar();let s=await estado();
   assert.deepEqual([s.creditos,s.extrato,s.movs,s.pres.length,s.botao],[4,4,M0+1,0,'○'],'devolveu 1');
   await tocar();s=await estado();
   assert.deepEqual([s.creditos,s.extrato,s.movs,s.pres.length,s.botao],[3,3,M0+2,1,'✓'],'descontou 1');
   assert.equal(perguntas.length,1,'só a primeira vez perguntou');
   assert.equal(s.reg.religada,undefined,'marca normal');
  });
  await check('se não der para guardar a versão, nada muda',async()=>{
   await preparar();await p.evaluate(()=>{window._versaoOk=false;});
   await tocar();await p.waitForTimeout(200);
   const s=await estado();
   assert.deepEqual([s.creditos,s.movs,s.pres.length,s.botao],[3,M0,0,'○']);
   assert.match(s.toasts.at(-1),/Não foi possível guardar a versão anterior/);
  });
  /* A marca recolocada tem de ser a mesma que o ✓ normal grava: marca, apaga
     só a marca (como se tivesse sumido), recoloca e compara. */
  const casos=[
   ['aula do mês',{tipo:'aula'},{}],
   ['aula em grupo',{tipo:'grupo',pessoas:2},{tipo:'Grupo',plano:0,planoGrupo:4,creditos:0,credGrupo:4}],
   ['reposição pagando aula sem crédito do mês',{tipo:'aula'},{creditos:0,repos:2}],
   ['metade reposição, metade extra',{tipo:'aula'},{creditos:0,repos:0.5}],
   ['horário de reposição',{tipo:'aula',repo:1},{repos:2}],
   ['locação',{tipo:'locacao'},{locCred:2}],
  ];
  for(const [nome,ev,al] of casos){
   await check('igual ao ✓ normal: '+nome,async()=>{
    const r=await p.evaluate(({ev,al})=>{persist=()=>{};window._versaoOk=true;Object.keys(_ultAcao).forEach(k=>delete _ultAcao[k]);
     DB.alunos=[Object.assign({id:'a2002',nome:'Aluno Caso',codigo:'2002',tipo:'Particular',plano:4,planoGrupo:0,creditos:4,credGrupo:0,repos:0,locCred:0,mensalidade:640,status:'pago',ativo:true,diaVenc:10},al)];
     DB.movs=[];DB.presencas=[];
     DB.agenda={fixos:[],excecoes:[],eventos:[Object.assign({id:'ev2',data:'2026-12-08',hora:'09:00',titulo:'Aluno Caso',alunoId:'a2002'},ev)]};
     ensureFields();agDate=new Date('2026-12-08T12:00:00');
     const a=DB.alunos[0],snap=()=>JSON.stringify(['creditos','credGrupo','repos','locCred'].map(cp=>[a[cp],saldoPeloExtrato(a,cp)]));
     togglePresencaUm('ev2');
     const normal=JSON.parse(JSON.stringify(DB.presencas[0])),saldos=snap(),movs=DB.movs.length;
     DB.presencas.length=0;   // a marca some; o desconto fica
     return {normal,saldos,movs};},{ev,al});
    const k=r.normal.k;
    await p.evaluate(()=>{Object.keys(_ultAcao).forEach(k=>delete _ultAcao[k]);agDate=new Date('2026-12-08T12:00:00');togglePresencaUm('ev2');});
    await p.waitForFunction(()=>DB.presencas.length===1);
    const d=await p.evaluate(()=>{const a=DB.alunos[0];return {reg:JSON.parse(JSON.stringify(DB.presencas[0])),movs:DB.movs.length,
     saldos:JSON.stringify(['creditos','credGrupo','repos','locCred'].map(cp=>[a[cp],saldoPeloExtrato(a,cp)]))};});
    assert.equal(d.reg.religada,'2026-12-08');delete d.reg.religada;
    assert.deepEqual(d.reg,r.normal,'mesma marca que o ✓ normal ('+k+')');
    assert.equal(d.saldos,r.saldos,'nenhum saldo mudou');assert.equal(d.movs,r.movs,'extrato sem linha nova');
    // e tirar o ✓ recolocado devolve exatamente o que saiu
    await p.evaluate(()=>{Object.keys(_ultAcao).forEach(k=>delete _ultAcao[k]);togglePresencaUm('ev2');});
    const z=await p.evaluate(()=>{const a=DB.alunos[0];return ['creditos','credGrupo','repos','locCred'].map(cp=>[cp,saldoPeloExtrato(a,cp),a[cp]]);});
    const inicial=Object.assign({creditos:4,credGrupo:0,repos:0,locCred:0},al);
    z.forEach(([cp,ext,val])=>{assert.equal(val,inicial[cp],cp+' voltou ao início');assert.equal(ext,val,cp+' extrato = saldo');});
   });
  }
  assert.deepEqual(erros,[]);
 }finally{await browser.close();server.close();}
 console.log('\n✅ '+count+' verificações · ✓ sumido com desconto no extrato volta sem descontar de novo');
})().catch(e=>{console.error('❌',e);server.close();process.exit(1);});
