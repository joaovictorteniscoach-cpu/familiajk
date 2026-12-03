/* App real, dados fictícios e nenhum acesso à internet/Firebase.
   JV_TEST_CHROMIUM opcional: executável local em vez do binário Playwright. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://local'),f=path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
  if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  try{
    const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'};
    res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');
    res.end(fs.readFileSync(f));
  }catch{return res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({executablePath:process.env.JV_TEST_CHROMIUM,headless:true});
 try{
 for(const tema of ['saibro','classico']){
  const c=await b.newContext({viewport:{width:390,height:844},timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
  await c.route('**/*',r=>{
   const u=new URL(r.request().url());
   return u.origin!==base?r.abort():u.pathname.includes('/lib/firebase-')?r.fulfill({body:'',contentType:'text/javascript'}):r.continue();
  });
  await c.addInitScript(t=>localStorage.setItem('jv-tema',t),tema);
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00-03:00'));
  await p.goto(base+'/app-aluno/');await p.waitForFunction(()=>typeof renderPagamento==='function');
  await p.evaluate(()=>{
   esperarAuth=async()=>{};authUid=()=>'u-ficticio';init=async()=>{};
   document.getElementById('login').style.display='none';document.getElementById('app').style.display='block';
   document.querySelectorAll('.overlay.on').forEach(x=>x.classList.remove('on'));
   EU={codigo:'9999',nome:'Conta Fictícia',tipo:'Particular',plano:4,creditos:0,credGrupo:0,locCred:0,soCreditos:true,mensalidade:400,status:'pendente',diaVenc:10,ultimoPago:'2026-11',credVence:{qtd:1,data:'2027-02-28'}};
   PUB={horas:['09:00','10:00','11:00'],profs:[],grade:{fixos:[],eventos:[],excecoes:[]},alunos:[EU],termoVer:0,historico:{},precos:{},pix:'teste@example.invalid'};
   MEU={codigo:EU.codigo,pedidos:[],cancelados:[],confirmadas:[]};VINCULO_ESTADO='ativo';
   irPagar();render();
  });
  assert.equal(await p.locator('#apg-creditos').isVisible(),true);
  assert.match(await p.locator('#pay-box .sec-eyebrow').innerText(),/10 DEZ 2026.*venceu há 10 dias/i);
  assert.equal(await p.evaluate(()=>bloqueadoParaAgendar()),true);
  assert.deepEqual(await p.evaluate(()=>{
   EU.diaVenc=31;
   const out=[dentroDoPrazo(new Date(2027,1,28)),diasAteVencer(new Date(2027,1,28)),vencimentoPremium(new Date(2027,1,28)),vencimentoPremium(new Date(2028,1,29))];EU.diaVenc=10;return out;
  }),[true,0,'28 FEV 2027','29 FEV 2028']);
  await p.evaluate(()=>{EU.status='parcial';render();});
  assert.match(await p.locator('#pay-box').innerText(),/Pagamento parcial.*confirme o valor restante/is);
  assert.equal(await p.locator('#pay-grid button').count(),0);
  await p.evaluate(()=>{
   EU.pagamentoMensal={mes:'2026-12',exato:true,recebido:200,falta:200,total:400};render();
  });
  assert.match(await p.locator('#pay-note').innerText(),/Valor a pagar:.*200(,00)?/);
  assert.equal(await p.locator('#pay-grid button').count(),3);
  await p.evaluate(()=>{EU.pagamentoMensal.mes='2026-11';render();});
  assert.equal(await p.locator('#pay-grid button').count(),0);
  await p.evaluate(()=>{MEU.pagoAviso={ts:new Date('2026-12-08T10:00:00-03:00').getTime(),metodo:'Pix'};render();});
  assert.match(await p.locator('#pay-box').innerText(),/em análise.*antes de pagar de novo/is);
  assert.equal(await p.locator('#pay-grid button').count(),0);
  await p.evaluate(()=>{EU.status='pago';render();pagarPix();});
  assert.match(await p.locator('#pay-box').innerText(),/pagamento do mês confirmado/i);
  assert.equal(await p.locator('#pay-grid button').count(),0);
  assert.equal(await p.locator('#ov-pix').isVisible(),false);
  await p.evaluate(()=>{
   EU.status='pendente';MEU.pagoAviso=null;window.testPixEnviados=0;
   window.testPixEnviarReal=enviarPedido;enviarPedido=async()=>{window.testPixEnviados++;return true;};
   pagarPix();EU.mensalidade=410;
  });
  assert.equal(await p.evaluate(()=>jaPagueiPix()),false,'mudança de valor bloqueia aviso com código antigo');
  assert.equal(await p.evaluate(()=>window.testPixEnviados),0);
  await p.evaluate(()=>pagarPix());
  await p.clock.setFixedTime(new Date('2027-01-01T10:00:00-03:00'));
  assert.equal(await p.evaluate(()=>jaPagueiPix()),false,'mudança de competência bloqueia aviso com código antigo');
  assert.equal(await p.evaluate(()=>window.testPixEnviados),0);
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00-03:00'));
  await p.evaluate(()=>{enviarPedido=window.testPixEnviarReal;EU.status='pago';});
  await p.evaluate(()=>{slotState=()=>({st:'livre',grupo:false});agDate=new Date(2026,11,21,12);abrirBook('09:00',false,false);});
  assert.match(await p.locator('#book-custo').innerText(),/extra.*valor a combinar.*não cobra automaticamente/i);
  assert.match(await p.locator('#book-estado').innerText(),/aguarde a confirmação/i);
  await p.locator('#b-rec').selectOption('fixo');
  assert.match(await p.locator('#book-estado').innerText(),/só para a primeira aula/i);
  for(const width of [320,375,390,430]){
   await p.setViewportSize({width,height:844});await p.evaluate(()=>document.fonts.ready);
   assert.equal(await p.locator('#ov-book .modal').evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&e.scrollWidth<=e.clientWidth+1;}),true,tema+' '+width);
   assert.equal(await p.locator('[onclick="confirmarAgendamento()"]').isVisible(),true);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  }
  assert.deepEqual(await p.evaluate(()=>{
   EU.creditos=2;
   const legado=[custoAulaAluno(false,false,false),custoAulaAluno(true,false,false)];
   EU.creditosUnificados=1;
   const unificado=[custoAulaAluno(false,false,false),custoAulaAluno(true,false,false)];
   EU.creditosUnificados=0;EU.soCreditos=false;EU.creditos=.5;EU.repos=1;
   const fracao=custoAulaAluno(false,false,false);
   return [legado,unificado,fracao];
  }),[['Usa 1 crédito de aula particular ao lançar a aula.','Aula extra (em grupo) · valor a combinar com a academia. O pedido não cobra automaticamente.'],['Usa 1 crédito de aula (saldo único) ao lançar a aula.','Usa 1 crédito de aula (saldo único) ao lançar a aula.'],'Usa 0,5 de 1 crédito de aula particular + 0,5 de 1 reposição ao lançar a aula.']);
  await p.evaluate(()=>{
   document.getElementById('ov-book').classList.remove('on');
   goAluno('aulas',document.getElementById('nav-al-aulas'));
   PUB.grade.eventos=[{id:'ok',data:'2026-12-21',hora:'09:00',tipo:'aula',cod:EU.codigo},{id:'can',data:'2026-12-21',hora:'10:00',tipo:'aula',cod:EU.codigo}];
   MEU.pedidos=[{id:'pend',data:'2026-12-21',hora:'11:00',rec:'pontual'}];MEU.cancelados=[{id:'x-can',data:'2026-12-21',hora:'10:00'}];
   renderMinhas();
  });
  const aulas=await p.locator('#mine-list').textContent();
  assert.match(aulas,/horário confirmado/i);
  assert.match(aulas,/pedido enviado.*aguardando confirmação/i);
  assert.match(aulas,/cancelamento solicitado.*aguardando confirmação/i);
  assert.match(aulas,/Pode cancelar até .*05:00/i);
  assert.deepEqual(errors,[]);
  console.log('✅ '+tema+' · prazo, pagamento, custo, recorrência, cancelamento e 4 larguras');
  await c.close();
 }
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
