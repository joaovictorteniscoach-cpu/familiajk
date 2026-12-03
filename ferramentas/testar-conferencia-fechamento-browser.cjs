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
     MODO='dono';hideVals=false;
     const mk='2026-12',al=(id,nome,props={})=>({id,nome,tipo:'Particular',plano:4,mensalidade:640,creditos:2,status:'pendente',arquivado:false,...props});
     DB.alunos=[al('a1','Família A',{valoresMensais:{[mk]:680}}),al('a2','Aluno B',{valoresMensais:{[mk]:260}}),
      al('a3','Aluno C'),al('i1','Aluno Inativo',{arquivado:true,valoresMensais:{[mk]:999}}),
      al('l1','Aluno Legado',{status:'pago',valoresMensais:{[mk]:220}}),al('z1','Nome Repetido'),al('z2','Nome Repetido')];
     DB.lancamentos=[{id:'rec1',alunoId:'a2',cat:'mensalidade',data:'2026-11-30',mes:'2026-11',competenciaMensalidade:mk,valor:260},
      {id:'desp1',cat:'despesa',data:'2026-12-03',mes:mk,valor:-2500},{id:'desp2',cat:'despesa',data:'2026-11-05',mes:'2026-11',valor:-900},
      {id:'hom',desc:'Mensalidade · Nome Repetido',cat:'mensalidade',mes:mk,valor:999}];
     DB.agenda={fixos:[],eventos:[],excecoes:[]};DB.movs=[];ensureFields();CARREGADO=true;
     window.antes=JSON.stringify(DB);
    });
    await p.click('#nav-fin');
    if(await p.evaluate(()=>document.body.dataset.pagina)!=='fech'){
     await p.locator('.page.on .fin-abas [data-aba=fech]').click();
    }
   };
   await abrir();
   const totais=()=>p.locator('#fmc-totais .v').allTextContents();
   assert.deepEqual(await totais(),['R$ 1.160','R$ 260','R$ 680','R$ 2.500']);
   assert.match(await p.locator('#fmc-nota').textContent(),/sem valor confirmado.*sem valor de recebimento registrado/);
   await p.click('[data-fmc=pago]');assert.match(await p.locator('#fmc-lista').textContent(),/Aluno B.*adiantado.*Quitado/);
   assert.doesNotMatch(await p.locator('#fmc-lista').textContent(),/Legado/);
   await p.click('[data-fmc=pausa]');assert.match(await p.locator('#fmc-lista').textContent(),/Inativo/);
   assert.equal(await p.locator('#fmc-lista button[data-aluno="i1"]').count(),0);
   await p.click('[data-fmc=todos]');await p.fill('#fmc-busca','Nome Repetido');
   assert.match(await p.locator('#fmc-lista').textContent(),/cadastro z1.*cadastro z2/);
   await p.fill('#fmc-busca','familia');
   await p.click('#fmc-lista [data-aluno=a1]');
   await p.selectOption('#fmc-modo','minimo');await p.fill('#fmc-valor','510,00');
   assert.match(await p.locator('#fmc-antes-depois').textContent(),/4 aula\(s\) → 3 aulas.*680 → R\$ 510.*Créditos preservados/);
   assert.match(await p.locator('#fmc-editor').textContent(),/2 crédito\(s\) de aula/);
   await p.evaluate(()=>fmcSalvar());assert.equal(await p.evaluate(()=>Object.keys(fmcAnotacoes(fmcMes())).length),0);
   await p.check('#fmc-confirma');await p.getByRole('button',{name:'Salvar conferência'}).click();
   assert.deepEqual(await totais(),['R$ 1.160','R$ 260','R$ 0','R$ 2.500']);
   await p.fill('#fmc-busca','Aluno C');await p.click('#fmc-lista [data-aluno=a3]');await p.selectOption('#fmc-modo','pausa');
   assert.ok(await p.locator('#fmc-valor').isDisabled());await p.check('#fmc-confirma');
   await p.getByRole('button',{name:'Salvar conferência'}).click();
   assert.match(await p.locator('#fmc-lista').textContent(),/Aluno C.*Pausa neste mês.*R\$ 0.*Sem cobrança/);
   assert.ok(await p.evaluate(()=>JSON.stringify(DB)===window.antes&&window.gravou===0&&window.enviou===0));
   await p.selectOption('#fc-mes','2026-11');
   assert.deepEqual(await totais(),['R$ 0','R$ 0','R$ 0','R$ 900']);
   await p.selectOption('#fc-mes','2026-12');await p.fill('#fmc-busca','');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'largura da tela');
   assert.ok(await p.evaluate(()=>Array.from(document.querySelectorAll('.fmc-linha')).every(x=>x.scrollWidth<=x.clientWidth+1)));
   if(process.env.JV_VISUAL_DIR)await p.screenshot({path:path.join(process.env.JV_VISUAL_DIR,'fechamento-conferencia-'+width+'.png'),animations:'disabled'});
   await abrir();assert.deepEqual(await totais(),['R$ 1.160','R$ 260','R$ 0','R$ 2.500']);
   await p.fill('#fmc-busca','Família A');await p.click('#fmc-lista [data-aluno=a1]');
   await p.evaluate(()=>toggleHide());
   assert.equal(await p.locator('#fmc-editor form').count(),0);
   assert.ok((await totais()).every(v=>v==='R$ ••••'));
   assert.deepEqual(erros,[]);
   await c.close();
   console.log('✅ '+width+' px: Pix adiantado, legados, homônimos, pausa, mínimo, confirmação, máscara e recarga; sem writes no app');
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1);});
