/* Fechamento e WhatsApp com dados fictícios. Nenhuma ação sai do navegador. */
let chromium;
try{({chromium}=require('playwright'));}catch(e){({chromium}=require(process.env.PW||'/opt/node22/lib/node_modules/playwright'));}
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 let f=path.join(root,decodeURI(req.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
 if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}
 catch{res.writeHead(404).end();}
});
let count=0;
async function check(name,fn){await fn();count++;console.log('✅ '+name);}

(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port,b=await chromium.launch({headless:true,...(process.env.JV_BROWSER?{executablePath:process.env.JV_BROWSER}:{})});
 try{
  const c=await b.newContext({viewport:{width:390,height:844},timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==base)return r.abort();
   if(u.pathname.includes('/lib/firebase-'))return r.fulfill({body:'',contentType:'text/javascript'});return r.continue();});
  await c.addInitScript(()=>sessionStorage.setItem('jv-bk-adiar','1'));
  const g=await c.newPage(),errors=[];g.on('pageerror',e=>errors.push(e.message));g.on('dialog',d=>d.dismiss());
  await g.clock.setFixedTime(new Date('2026-10-15T10:00:00-03:00'));
  await g.goto(base+'/app-gestao/',{waitUntil:'load'});
  await g.waitForFunction(()=>typeof CARREGADO!=='undefined'&&CARREGADO,{},{timeout:15000});
  await g.addStyleTag({content:'#ov-entrar,#ov-semnuvem,#toast,#barra-versao,#barra-endereco,#splash-gestao{display:none!important}'});
  await g.evaluate(()=>{
   persist=()=>{};guardarVersoes=()=>{};logAct=()=>{};hideVals=false;
   _abriuSemConferir=false;_conflitoNuvem=null;_nuvemMuda=false;window._espacoTrocou=false;cloudPending=false;
   const mk=mesReal(), base={tipo:'Particular',plano:4,creditos:2,mensalidade:999,valorAula:160,status:'pendente',diaVenc:10,ativo:true};
   const a=(id,nome,tel,extra={})=>({...base,id,nome,tel,valoresMensais:{[mk]:640},...extra});
   DB.alunos=[a('ana','Ana Teste','(41) 99999-0000'),
     a('bru','Bruno Teste','5541988887777'),a('car','Carla Teste',''),
     a('des','Davi Teste','', {responsavelId:'ana',valoresMensais:{},mensalidade:0}),a('sem','Sem Valor','', {mensalidade:null,valoresMensais:{}}),
     a('hom1','Nome Repetido',''),a('hom2','Nome Repetido','')];
   DB.lancamentos=[{id:'pix',alunoId:'ana',cat:'mensalidade',mes:'2026-09',competenciaMensalidade:mk,valor:200},
      {id:'hom',cat:'mensalidade',mes:mk,desc:'Mensalidade · Nome Repetido',valor:300}];
   DB.agenda={fixos:[],eventos:[],excecoes:[]};DB.presencas=[];
   DB.fechEnviado={[mk]:{ana:Date.now()}};
   ensureFields();CARREGADO=true;document.querySelectorAll('.overlay.on').forEach(e=>e.classList.remove('on'));
   window.abertos=[];window.downloads=[];window.toasts=[];toast=m=>window.toasts.push(m);
   HTMLAnchorElement.prototype.click=function(){if(this.dataset.test) return;if(this.href.startsWith('https://wa.me/'))abertos.push(this.href);else if(this.download)downloads.push(this.download);};
   garantirExportLibs=async()=>{};
   html2canvas=async el=>{window.cartao=el.innerText;return {toBlob:cb=>cb(new Blob(['teste'],{type:'image/png'}))};};
   go('fech',document.createElement('button'));abrirFechamento();
  });
  const clk=id=>g.locator(id).click();
  const sel=id=>g.evaluate(id=>escolherFech(id),id);
  const marcado=()=>g.evaluate(()=>fcJaEnviado('ana',fmcMes()));
  await check('fila e seletor só abrem a prévia; dependente não entra na fila',async()=>{
   await clk('#fmc-lista [data-aluno=ana]');await clk('#fc-compartilhar summary');
   assert.equal(await g.locator('#fc-aluno').inputValue(),'ana');
   assert.doesNotMatch(await g.locator('#fmc-lista [data-aluno=ana]').textContent(),/Envio confirmado/);
   await g.fill('#fc-obs','Observação só da Ana');
   await sel('bru');assert.equal(await g.locator('#fc-obs').inputValue(),'');await sel('ana');
   assert.equal(await g.locator('#fc-aluno option[value=des]').count(),0);
   assert.deepEqual(await g.evaluate(()=>abertos),[]);assert.equal(await marcado(),false);
  });
  await check('ação explícita abre WhatsApp e baixar imagem não marca; competência oficial no cartão e texto, sem saldo a pagar',async()=>{
   assert.equal(await g.locator('#fc-wa').isDisabled(),false,await g.locator('#fc-envio-hint').innerText());
   await g.evaluate(()=>{document.getElementById('fc-compartilhar').open=false;});
   assert.ok(await g.locator('#fc-wa').isVisible()&&await g.locator('#fc-baixar').isVisible());
   await clk('#fc-wa');await clk('#fc-baixar');
   const {u,cartao,downloads}=await g.evaluate(()=>({u:abertos[0],cartao,downloads}));
   assert.match(u,/^https:\/\/wa\.me\/5541999990000\?text=/);
   assert.match(decodeURIComponent(u),/Mensalidade: R\$ 640/);
   assert.doesNotMatch(decodeURIComponent(u),/999,00|em anexo/);
   assert.match(cartao,/Mensalidade\s+R\$ 640/i);assert.doesNotMatch(cartao,/Saldo a pagar|Recebido/);assert.equal(downloads.length,1);
   assert.equal(await marcado(),false);
  });
  await check('só a confirmação manual marca envio; cancelar não marca',async()=>{
   await clk('#fc-compartilhar summary');await clk('#fc-marcar');assert.equal(await marcado(),false);
   await g.evaluate(()=>{confirm=()=>true;});await clk('#fc-marcar');assert.equal(await marcado(),true);
  });
  await check('sem número válido, ambiguidade e conflito não abrem WhatsApp nem exportam',async()=>{
   await sel('car');assert.ok(await g.locator('#fc-wa').isDisabled());
   await sel('hom1');assert.ok(await g.locator('#fc-baixar').isDisabled());assert.match(await g.locator('#fc-envio-hint').innerText(),/a conferir/);
   await sel('sem');assert.ok(await g.locator('#fc-baixar').isDisabled());assert.match(await g.locator('#fech-export').innerText(),/Sem valor registrado/);
   await sel('bru');
   const antes=await g.evaluate(()=>abertos.length);
   await g.evaluate(()=>{_conflitoNuvem={};enviarFechamento();});await g.evaluate(()=>baixarFechamento());
   assert.equal(await g.evaluate(()=>abertos.length),antes);assert.equal(await g.evaluate(()=>downloads.length),1);
   assert.match(await g.locator('#fc-envio-hint').innerText(),/Somente prévia.*sincronização/);
  });
  await check('rascunho divergente e presença pendente não são publicados como oficiais',async()=>{
   await g.evaluate(()=>{
    _conflitoNuvem=null;
    const mk=fmcMes(),d={bru:{modo:'minimo',valor:420}};
    lsSet(fmcChave(mk),JSON.stringify(d));
    fcAulasDoMes=a=>a.id==='bru'?[{data:mk+'-02',hora:'10:00',custo:1,marcada:true},{data:mk+'-03',hora:'10:00',custo:1,marcada:false},{data:mk+'-25',hora:'10:00',custo:1,marcada:false}]:[];
    renderFechamento();fmcRender();
   });
   assert.ok(await g.locator('#fc-wa').isDisabled());
   assert.match(await g.locator('#fech-export').innerText(),/Aulas realizadas · 1[\s\S]*Próximas aulas agendadas · 1/i);
   assert.doesNotMatch(await g.locator('#fech-export').innerText(),/420|sem presença confirmada/);
   assert.match(await g.evaluate(()=>{const a=DB.alunos.find(x=>x.id==='bru'),mk=fmcMes();return fcTexto(a,mk,fcDados(a,mk));}),/realizadas: 02\/10[^\n]*10:00[\s\S]*Próximas aulas: 25\/10[^\n]*10:00/);
  });
  await check('ajuste legado estimado bloqueia envio e remover anotação não altera o banco',async()=>{
   await g.evaluate(()=>{
    const mk=fmcMes();
    DB.alunos.find(a=>a.id==='bru').pagamentosExatos={[mk]:{ajusteAnterior:320,recebidoAnterior:320,criadoEm:123}};
    window.antes=JSON.stringify(DB);confirm=()=>true;fcDescartarAnotacao();
   });
   assert.ok(await g.locator('#fc-baixar').isDisabled());
   assert.match(await g.locator('#fc-envio-hint').innerText(),/recebimento/);
   assert.ok(await g.evaluate(()=>antes===JSON.stringify(DB)&&!fmcAnotacoes(fmcMes()).bru));
  });
  assert.deepEqual(errors,[]);
  console.log('\n✅ '+count+' verificações · fechamento direto no WhatsApp');
 }catch(e){console.error('❌ '+(e&&e.message||e));process.exitCode=1;}
 finally{await b.close();server.close();}
})();
