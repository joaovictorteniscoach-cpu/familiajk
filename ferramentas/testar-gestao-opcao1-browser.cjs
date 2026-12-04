/* Organização por assunto, dados fictícios, sem Firebase ou alterações reais. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp'};
const server=http.createServer((q,r)=>{
 const u=new URL(q.url,'http://127.0.0.1').pathname,f=path.resolve(root,'.'+u+(u.endsWith('/')?'index.html':''));
 if(!f.startsWith(root+'/'))return r.writeHead(403).end();
 try{r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));}catch{return r.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const site='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({headless:true,executablePath:process.env.JV_BROWSER,args:['--no-sandbox']});
 try{
  const c=await b.newContext({viewport:{width:390,height:852},timezoneId:'America/Sao_Paulo',serviceWorkers:'block',deviceScaleFactor:2});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==site)return r.abort();if(u.pathname.includes('/lib/firebase-'))return r.fulfill({body:'',contentType:'text/javascript'});return r.continue();});
  await c.addInitScript(()=>sessionStorage.setItem('jv-bk-adiar','1'));const p=await c.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-04T10:00:00-03:00'));
  await p.goto(site+'/app-gestao/');await p.waitForFunction(()=>typeof CARREGADO!=='undefined'&&CARREGADO);
  await p.addStyleTag({content:'#ov-entrar,#ov-semnuvem,#barra-versao,#barra-endereco,#splash-gestao,#toast{display:none!important}'});
  await p.evaluate(()=>{MODO='dono';persist=()=>{throw Error('teste não deve gravar');};publish=()=>{};logAct=()=>{};DB.aviso='Aviso fictício para os alunos';DB.termo='Termo fictício';ensureFields();renderAll();renderVinculos();window.antesSemGravar=JSON.stringify(DB);});
  const nav=name=>p.locator('.nav button').filter({hasText:new RegExp('^'+name+'$')});
  const current=(navname,pg)=>p.evaluate(({navname,pg})=>document.body.dataset.pagina===pg&&Array.from(document.querySelectorAll('.nav button.on')).some(b=>b.innerText.includes(navname)),{navname,pg});
  assert.ok(await p.locator('#jh-cmp-tit').isVisible());
  assert.ok(await p.locator('#jh-mes-tit').isVisible());
  assert.equal(await p.locator('#pg-dash details').count(),0);
  for(const width of [320,375,390,430]){
   await p.setViewportSize({width,height:852});
   await nav('Alunos').click();assert.ok(await current('Alunos','alunos'));
   if(width===390&&process.env.JV_PREVIA_ALUNOS)await p.screenshot({path:process.env.JV_PREVIA_ALUNOS});
   await p.locator('#pg-alunos').getByRole('button',{name:'Pacotes de alunos'}).click();
   assert.ok(await p.locator('#ov-pacotes-lista').isVisible());await p.evaluate(()=>closeModal('ov-pacotes-lista'));
   await p.locator('#pg-alunos').getByRole('button',{name:'Avaliações',exact:true}).click();
   assert.ok(await current('Alunos','aval'));
   await p.locator('#pg-aval').getByRole('button',{name:'App do aluno',exact:true}).click();
   assert.ok(await current('Alunos','appaluno'));assert.ok(await p.locator('#vinculos-box').isVisible());
   assert.equal(await p.locator('#aviso-input').inputValue(),'Aviso fictício para os alunos');
   assert.equal(await p.locator('#termo-input').inputValue(),'Termo fictício');
   if(width===390&&process.env.JV_PREVIA_APP)await p.screenshot({path:process.env.JV_PREVIA_APP});
   await nav('Financeiro').click();
   await p.locator('#pg-fin').getByRole('button',{name:'Preços e pagamentos',exact:true}).click();
   assert.ok(await current('Financeiro','precos'));assert.equal(await p.locator('#aviso-input').isVisible(),false);
   for(const id of ['meta-input','pr-avpart','pix-input','card-input'])assert.ok(await p.locator('#'+id).isVisible());
   await p.getByRole('button',{name:'Voltar ao resumo',exact:true}).click();assert.ok(await current('Financeiro','fin'));
   assert.equal(await p.locator('#pg-fin .fin-abas button').count(),4);
   await p.locator('.nav button[onclick^="go(\x27agenda\x27"]').click();
   assert.equal(await p.locator('#pg-agenda button').filter({hasText:'Ferramentas'}).count(),1);
   await p.locator('#pg-agenda .agf-ajustes').click();assert.ok(await current('Agenda','agtools'));
   assert.ok(await p.getByRole('button',{name:/Exportar agenda/}).isVisible());
   assert.ok(await p.getByRole('button',{name:/Recuperar agenda/}).isVisible());
   await p.getByRole('button',{name:'Voltar à agenda',exact:true}).click();
   assert.ok(await current('Agenda','agenda'));
   await nav('Mais').click();assert.ok(await p.locator('#mais-pop.on').isVisible());
   for(const n of ['Pacotes','Avaliações','App do aluno'])assert.equal(await p.locator('#mais-pop').getByRole('button',{name:n,exact:true}).count(),0);
   await p.locator('#mais-pop').getByRole('button',{name:'Segurança e dados'}).click();
   assert.ok(await p.getByRole('button',{name:/Exportar backup/}).isVisible());
   assert.equal(await p.locator('#vinculos-box').isVisible(),false);
   const widthMatches=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
   assert.ok(widthMatches,'rolagem lateral '+width);
   console.log('✅ '+width+' px: destinos, dados, menu ativo, atalhos preservados');
  }
  assert.ok(await p.evaluate(()=>JSON.stringify(DB)===window.antesSemGravar));
  assert.deepEqual(errs,[]);
  console.log('✅ Início preservado; sem erros e nenhuma gravação.');
  await c.close();
 }finally{await b.close();server.close();}
})().catch(e=>{server.close();console.error(e);process.exitCode=1;});
