/* Conferência mensal da Gestão. Só dados fictícios; toda rede externa bloqueada. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const u=decodeURI(req.url.split('?')[0]),f=path.join(root,u,u.endsWith('/')?'index.html':'');
 if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 const tipos={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
 try{res.setHeader('Content-Type',tipos[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}
 catch(e){res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch(process.env.JV_BROWSER?{executablePath:process.env.JV_BROWSER}:{});
 try{
  for(const width of [320,390]){
   const c=await browser.newContext({viewport:{width,height:844},timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
   await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==url)return r.abort();
    if(u.pathname.includes('/lib/firebase-'))return r.fulfill({contentType:'text/javascript',body:''});return r.continue();});
   const p=await c.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('dialog',d=>d.accept());
   await p.clock.setFixedTime(new Date('2026-12-03T10:00:00-03:00'));
   const abrir=async()=>{
    await p.goto(url+'/app-gestao/');
    await p.waitForFunction(()=>typeof CARREGADO!=='undefined'&&CARREGADO);
    await p.addStyleTag({content:'#ov-entrar,#ov-semnuvem,#barra-versao,#barra-endereco,#splash-gestao,#toast{display:none!important}'});
    await p.evaluate(()=>{
     window.gravou=0;window.enviou=0;window.open=()=>{window.enviou++;};
     persist=()=>{window.gravou++;};publish=()=>{window.gravou++;};logAct=()=>{window.gravou++;};
     MODO='dono';hideVals=false;_abriuSemConferir=false;_conflitoNuvem=null;_nuvemMuda=false;window._espacoTrocou=false;cloudPending=false;lastCloudError='';
     const mk='2026-12',al=(id,nome,props={})=>({id,nome,tipo:'Particular',plano:4,mensalidade:640,creditos:2,status:'pendente',arquivado:false,...props});
     DB.alunos=[al('a1','Família A',{valoresMensais:{[mk]:680}}),al('a2','Aluno B',{valoresMensais:{[mk]:260}}),
      al('a3','Aluno C',{mensalidade:780,creditos:5,plano:6}),al('i1','Aluno Inativo',{arquivado:true,valoresMensais:{[mk]:999}}),
      al('l1','Aluno Legado',{status:'pago',valoresMensais:{[mk]:220}}),al('z1','Nome Repetido'),al('z2','Nome Repetido')];
     DB.lancamentos=[{id:'rec1',alunoId:'a2',cat:'mensalidade',data:'2026-11-30',mes:'2026-11',competenciaMensalidade:mk,valor:260},
      {id:'desp1',cat:'despesa',data:'2026-12-03',mes:mk,valor:-2500},{id:'desp2',cat:'despesa',data:'2026-11-05',mes:'2026-11',valor:-900},
      {id:'hom',desc:'Mensalidade · Nome Repetido',cat:'mensalidade',mes:mk,valor:999}];
     DB.agenda={fixos:[],eventos:[8,10,15,17,22].map(d=>({id:'e'+d,tipo:'aula',alunoId:'a3',hora:'08:00',data:mk+'-'+String(d).padStart(2,'0')})),excecoes:[]};
     DB.presencas=[{alunoId:'a3',k:'avulsa',data:mk+'-02',hora:'08:00',tipo:'aula',manual:true,custo:1}];
     DB.movs=[];ensureFields();CARREGADO=true;
     window.antes=JSON.stringify(DB);
    });
    await p.click('#nav-fin');
    if(await p.evaluate(()=>document.body.dataset.pagina)!=='fech'){
     await p.locator('.page.on .fin-abas [data-aba=fech]').click();
    }
   };
   await abrir();
   const totais=()=>p.locator('#fmc-totais .v').allTextContents();
   assert.deepEqual(await totais(),['R$ 3.220,00']);
   assert.equal(await p.locator('#fc-aluno option[value="i1"]').count(),0);
   assert.equal(await p.locator('#fmc-editor, #fc-fila, #fc-registrar, #fmc-lista, #fmc-busca, .fmc-pag').count(),0);
   assert.equal(await p.locator('#fc-aluno').isVisible(),true);
   assert.equal(await p.locator('#fech-export .fx-card').count(),0);
   assert.equal(await p.locator('#fc-acoes').isVisible(),false);
   assert.match((await p.locator('#fc-aluno option').allTextContents()).join(' '),/cadastro z1.*cadastro z2/);
   await p.selectOption('#fc-aluno','a1');
   assert.equal(await p.locator('#fc-aluno').inputValue(),'a1');
   assert.match(await p.locator('#fech-export').innerText(),/Mensalidade\s+R\$ 680[\s\S]*Créditos disponíveis hoje[\s\S]*Saldo de aulas\s+2[\s\S]*Aulas realizadas · 0[\s\S]*Próximas aulas agendadas · 0/i);
   await p.selectOption('#fc-aluno','a3');
   assert.equal(await p.locator('#fech-export .fx-card').count(),1);
   assert.match(await p.locator('#fech-export').innerText(),/R\$ 780,00/);
   assert.match(await p.locator('#fech-export').innerText(),/Saldo de aulas\s+5[\s\S]*Aulas realizadas · 1[\s\S]*02\/12[\s\S]*Próximas aulas agendadas · 5/i);
   assert.equal(await p.locator('#fc-baixar').isDisabled(),false,await p.locator('#fc-envio-hint').textContent());
   if(width===390&&process.env.JV_VISUAL_DIR)await p.locator('#fech-export .fx-card').screenshot({path:path.join(process.env.JV_VISUAL_DIR,'previa-fechamento.png'),animations:'disabled'});
   await p.evaluate(()=>{
     const a=DB.alunos.find(x=>x.id==='a3');
     a.mensalidade=739.50;
     abrirFechamento();
   });
   assert.match(await p.locator('#fech-export').innerText(),/R\$ 739,50/);
   assert.deepEqual(await totais(),['R$ 3.179,50']);
   await p.selectOption('#fc-mes','2026-11');
   assert.deepEqual(await totais(),['R$ 0,00']);
   assert.match(await p.locator('#fmc-nota').textContent(),/sem valor registrado/);
   assert.match(await p.locator('#fech-export').innerText(),/Sem valor registrado/);
   assert.ok(await p.locator('#fc-baixar').isDisabled());
   await p.evaluate(()=>{DB.alunos.find(x=>x.id==='a3').mensalidade=780;});
   await p.selectOption('#fc-mes','2026-12');
   await p.selectOption('#fc-aluno','');
   assert.equal(await p.locator('#fech-export .fx-card').count(),0);
   assert.equal(await p.locator('#fc-acoes').isVisible(),false);
   await p.selectOption('#fc-aluno','a3');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'largura da tela');
   if(process.env.JV_VISUAL_DIR)await p.screenshot({path:path.join(process.env.JV_VISUAL_DIR,'fechamento-conferencia-'+width+'.png'),animations:'disabled'});
   assert.ok(await p.evaluate(()=>JSON.stringify(DB)===window.antes&&window.gravou===0&&window.enviou===0));
   await p.evaluate(()=>toggleHide());
   assert.ok((await totais()).every(v=>v==='R$ ••••'));
   assert.ok(await p.locator('#fc-baixar').isDisabled());
   assert.deepEqual(erros,[]);
   await c.close();
   console.log('✅ '+width+' px: seletor único, valor atual e histórico, homônimos e máscara; sem gravações no app');
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1);});
