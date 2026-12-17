/* App do aluno: respostas do assistente na voz do João (17/12, pedido do
   João). O servidor da voz é simulado (nada sai para a internet). Confere:
   desligado = igual a antes; ligado = manda o texto falado com o login do
   aparelho e toca o áudio; voz do celular escolhida não envia nada; qualquer
   falha ou demora volta na hora para a voz do celular. Só dados fictícios. */
let chromium;
try{({chromium}=require('playwright'));}catch(e){({chromium}=require(process.env.PW||'/opt/node22/lib/node_modules/playwright'));}
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),AGORA=new Date('2026-10-20T07:00:00-03:00');   // terça, 7h
const VOZ='https://jv-voz.teste-ficticio.workers.dev';
const server=http.createServer((req,res)=>{
 const url=decodeURI(req.url.split('?')[0]),f=path.join(root,url,url.endsWith('/')?'index.html':'');
 if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch(e){res.writeHead(404).end();}
});
let count=0;async function check(n,fn){await fn();count++;console.log('✅ '+n);}
const HORAS=['07:00','08:00','09:00','10:00','11:00','17:00','18:00','19:00'];
const EU0={codigo:'6601',nome:'Aluno Teste',tipo:'Particular',plano:4,creditos:3,credGrupo:0,repos:1,reposValidas:1,locCred:0,mensalidade:640,status:'pago',ativo:true};
const PUB0={horas:HORAS,profs:[],horarioCfg:{},horarioData:{},reservasRespostas:[],historico:{},alunos:[],grade:{fixos:[],excecoes:[],eventos:[]}};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});
 /* Servidor da voz simulado: o teste escolhe a resposta. */
 const voz={pedidos:[],modo:'ok'};
 try{
  const c=await browser.newContext({viewport:{width:390,height:844},timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
  const externos=[];
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===VOZ)return r.fallback();if(u.origin!==base){externos.push(u.origin);return r.abort();}if(u.pathname.includes('/lib/firebase-'))return r.fulfill({body:'',contentType:'text/javascript'});return r.continue();});
  await c.route(VOZ+'/**',async r=>{
   const q=r.request();
   if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':base,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST'}});
   voz.pedidos.push({auth:q.headers()['authorization'],texto:JSON.parse(q.postData()||'{}').texto});
   const cors={'Access-Control-Allow-Origin':base};
   if(voz.modo==='sem-credito')return r.fulfill({status:503,headers:cors,contentType:'application/json',body:'{"erro":"sem-credito"}'});
   if(voz.modo==='demora'){await new Promise(x=>setTimeout(x,7000));return r.fulfill({status:200,headers:cors,contentType:'audio/mpeg',body:Buffer.from([1,2,3])}).catch(()=>{});}
   return r.fulfill({status:200,headers:cors,contentType:'audio/mpeg',body:Buffer.from([0xff,0xf3,1,2,3])});
  });
  await c.addInitScript(()=>{
   sessionStorage.setItem('jv-bk-adiar','1');
   /* tocador e voz do celular simulados: o teste vê o que tocou e o que foi falado */
   window.__tocou=[];window.__faladas=[];window.__pausas=0;
   Object.defineProperty(HTMLMediaElement.prototype,'paused',{configurable:true,get(){return !this.__tocando;}});
   HTMLMediaElement.prototype.play=function(){window.__tocou.push(String(this.src).slice(0,15));this.__tocando=!String(this.src).startsWith('data:');return Promise.resolve();};
   HTMLMediaElement.prototype.pause=function(){if(this.__tocando)window.__pausas++;this.__tocando=false;};
   window.SpeechSynthesisUtterance=function(t){this.text=t;};
   const vozes=[{name:'Luciana',lang:'pt-BR',voiceURI:'com.apple.voice.compact.pt-BR.Luciana',localService:true,default:true}];
   Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speaking:false,pending:false,getVoices:()=>vozes,speak:u=>window.__faladas.push(u.text),cancel(){},addEventListener(){}}});
  });
  const p=await c.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.clock.setFixedTime(AGORA);
  const preparar=async(url)=>{
   await p.goto(base+'/app-aluno/',{waitUntil:'load'});await p.waitForFunction(()=>window.JVVozAluno&&typeof slotState==='function');
   await p.evaluate(({EU0,PUB0,url})=>{
    init=async()=>{};saveMeu=async()=>{};notificarJoao=()=>{};abrirWhatsApp=()=>{};
    EU=JSON.parse(JSON.stringify(EU0));PUB=JSON.parse(JSON.stringify(PUB0));PUB.alunos=[EU];
    MEU={codigo:'6601',pedidos:[],cancelados:[],confirmadas:[],espera:[]};
    document.querySelectorAll('.overlay').forEach(x=>x.classList.remove('on'));
    document.getElementById('login').style.display='none';document.getElementById('app').style.display='block';
    try{render();}catch(e){}
    window.firebase={auth:()=>({currentUser:{getIdToken:async()=>'token-ficticio-do-aparelho'}})};
    window.VOZ_PROFESSOR_URL=url;
    localStorage.removeItem('jv-fala-voz');localStorage.setItem('jv-va-ouvir','1');
    JVVozAluno.fechar();window.__tocou=[];window.__faladas=[];window.__pausas=0;
   },{EU0,PUB0,url});
   voz.pedidos=[];voz.modo='ok';
  };
  const estado=()=>p.evaluate(()=>({tocou:window.__tocou.slice(),faladas:window.__faladas.slice(),pausas:window.__pausas,
   rotulo:document.querySelector('#va-voz').options[0].textContent,valor:document.querySelector('#va-voz').value,nota:document.getElementById('va-voz-nota').textContent}));
  const pedir=frase=>p.evaluate(f=>{document.getElementById('va-texto').value=f;document.getElementById('va-enviar').click();},frase);
  const esperar=ms=>p.waitForTimeout(ms);

  await check('sem o endereço do servidor: igual a antes (voz do celular, nada vai para a internet)',async()=>{
   await preparar('');
   await p.click('#va-atalho');await esperar(200);
   await pedir('quantos créditos eu tenho');await esperar(200);
   const e=await estado();
   assert.equal(voz.pedidos.length,0);
   assert.deepEqual(e.tocou,[],'não toca áudio de fora');
   assert.ok(e.faladas.some(t=>/Bom dia, Aluno/.test(t))&&e.faladas.some(t=>/3 créditos/.test(t)),'fala na voz do celular');
   assert.equal(e.rotulo,'Automática');assert.match(e.nota,/não sai do aparelho/);
  });

  await check('ligada: primeira opção vira "Voz do João" e o aviso explica que a resposta vai pela internet',async()=>{
   await preparar(VOZ);
   await p.click('#va-atalho');await esperar(300);
   const e=await estado();
   assert.equal(e.rotulo,'Voz do João');assert.equal(e.valor,'');
   assert.match(e.nota,/vai pela internet/);
  });

  await check('ligada: a saudação vai com o login do aparelho, já em fala natural, e toca o áudio (sem voz do celular)',async()=>{
   const e=await estado();
   assert.equal(voz.pedidos.length,1);
   assert.equal(voz.pedidos[0].auth,'Bearer token-ficticio-do-aparelho');
   assert.equal(voz.pedidos[0].texto,'Bom dia, Aluno! Como posso te ajudar? Caso tenha alguma dúvida, é só me perguntar.');
   assert.equal(e.tocou[0],'data:audio/wav;','primeiro toque libera o som do iPhone');
   assert.ok(e.tocou.some(s=>s.startsWith('blob:')),'tocou o áudio do servidor');
   assert.deepEqual(e.faladas,[],'a voz do celular não fala junto');
  });

  await check('respostas com horário e dinheiro vão como se fala; frase repetida não vai de novo',async()=>{
   await pedir('Tem horário livre amanhã?');await esperar(300);
   assert.match(voz.pedidos[1].texto,/^Horários livres amanhã, quarta, 21 de outubro: 7, 8, 9, 10, 11, 17, 18 e 19 horas\./);
   await pedir('quanto é a aula avulsa?');await esperar(300);
   assert.ok(!/R\$/.test(voz.pedidos[2].texto)&&/reais/.test(voz.pedidos[2].texto),'"R$ 170" vai como "170 reais"');
   const n=voz.pedidos.length;
   await pedir('Tem horário livre amanhã?');await esperar(300);
   assert.equal(voz.pedidos.length,n,'a mesma frase toca de novo sem pedir ao servidor');
   assert.deepEqual((await estado()).faladas,[]);
  });

  await check('escolher uma voz do celular não envia nada; voltar para "Voz do João" envia',async()=>{
   await p.click('#va-painel .va-voz summary');
   await p.selectOption('#va-voz','com.apple.voice.compact.pt-BR.Luciana');await esperar(200);
   const n=voz.pedidos.length;
   await p.evaluate(()=>{window.__faladas=[];});
   await pedir('qual o horário da quadra?');await esperar(200);
   assert.equal(voz.pedidos.length,n,'nada foi para o servidor');
   assert.ok((await estado()).faladas.length>0,'falou na voz do celular');
   await p.selectOption('#va-voz','');await esperar(300);
   assert.equal(voz.pedidos.length,n+1,'amostra na voz do João');
   assert.match(voz.pedidos[n].texto,/É com esta voz que vou te responder.*8 e meia/);
  });

  await check('leitura desligada: nada vai ao servidor; fechar o assistente para o áudio',async()=>{
   await p.click('#va-ouvir');await esperar(100);
   const n=voz.pedidos.length;
   await pedir('quantos créditos eu tenho');await esperar(250);
   assert.equal(voz.pedidos.length,n);
   await p.click('#va-ouvir');
   await pedir('qual o próximo torneio?');await esperar(300);
   const antes=(await estado()).pausas;
   await p.click('#va-fechar');await esperar(100);
   assert.ok((await estado()).pausas>antes,'parou o áudio ao fechar');
  });

  await check('sem crédito no servidor: fala na voz do celular na hora e não insiste',async()=>{
   await preparar(VOZ);voz.modo='sem-credito';
   await p.click('#va-atalho');await esperar(400);
   let e=await estado();
   assert.equal(voz.pedidos.length,1);
   assert.ok(e.faladas.some(t=>/Bom dia, Aluno/.test(t)),'saudação na voz do celular');
   assert.equal(e.rotulo,'Automática','seletor volta ao normal');assert.match(e.nota,/não sai do aparelho/);
   await pedir('quantos créditos eu tenho');await esperar(300);
   e=await estado();
   assert.equal(voz.pedidos.length,1,'não tenta de novo');
   assert.ok(e.faladas.some(t=>/3 créditos/.test(t)));
  });

  await check('servidor demorando mais de 5 s: voz do celular, e o áudio atrasado não toca por cima',async()=>{
   await preparar(VOZ);voz.modo='demora';
   await p.click('#va-atalho');
   await esperar(2500);
   assert.deepEqual((await estado()).faladas,[],'ainda esperando');
   await esperar(3500);
   let e=await estado();
   assert.ok(e.faladas.some(t=>/Bom dia, Aluno/.test(t)),'desistiu e falou no celular');
   await esperar(2000);
   e=await estado();
   assert.ok(!e.tocou.some(s=>s.startsWith('blob:')),'o áudio que chegou atrasado não tocou');
   await pedir('quantos créditos eu tenho');await esperar(300);
   assert.equal(voz.pedidos.length,1,'espera 2 minutos antes de tentar de novo');
   assert.ok((await estado()).faladas.some(t=>/3 créditos/.test(t)));
  });

  assert.deepEqual(erros,[],'sem erro na página');
  /* o app já tenta o banco e a previsão do tempo (bloqueados aqui); a voz não acrescenta nenhum outro endereço */
  assert.deepEqual([...new Set(externos)].filter(o=>!/fonts\.(googleapis|gstatic)\.com|firebaseio\.com|open-meteo\.com/.test(o)),[],'a voz não fala com outro endereço');
  console.log(`\n${count} verificações da voz do João passaram.`);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error('❌',e);process.exit(1);});
