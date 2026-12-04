/* Financeiro numa aba só (pedido do João, 03/12): "Caixa" da barra virou "Financeiro",
   com o mesmo ícone, e reúne Resumo, Caixa, Cobranças e Fechamento. As telas e as
   contas são as de antes; só o caminho mudou. Financeiro e Fechamento saíram do Mais e o
   Fechamento repetido saiu de Segurança e dados. Só dados fictícios. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),AGORA=new Date('2026-12-03T10:00:00-03:00');
const server=http.createServer((req,res)=>{
 const url=decodeURI(req.url.split('?')[0]),f=path.join(root,url,url.endsWith('/')?'index.html':'');
 if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch(e){res.writeHead(404).end();}
});
let count=0;async function check(n,fn){await fn();count++;console.log('✅ '+n);}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.JV_BROWSER||undefined,args:["--no-sandbox"]});
 try{
  for(const largura of [390,320]){
   const c=await browser.newContext({viewport:{width:largura,height:844},timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
   await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==base)return r.abort();if(u.pathname.includes('/lib/firebase-'))return r.fulfill({body:'',contentType:'text/javascript'});return r.continue();});
   await c.addInitScript(()=>{sessionStorage.setItem('jv-bk-adiar','1');try{localStorage.removeItem('jv-fin-aba');}catch(e){}});
   const g=await c.newPage(),erros=[];g.on('pageerror',e=>erros.push(e.message));g.on('dialog',d=>d.dismiss());
   await g.clock.setFixedTime(AGORA);await g.goto(base+'/app-gestao/',{waitUntil:'load'});
   await g.waitForFunction(()=>typeof CARREGADO!=='undefined'&&CARREGADO);
   await g.addStyleTag({content:'#ov-entrar,#ov-semnuvem,#barra-versao,#barra-endereco,#splash-gestao,#toast{display:none!important}'});
   await g.evaluate(()=>{persist=()=>{};publish=()=>{};logAct=()=>{};MODO='dono';hideVals=false;
    const al=(id,nome,x)=>Object.assign({id,nome,codigo:id,tipo:'Particular',plano:4,planoGrupo:0,creditos:2,credGrupo:0,repos:0,locCred:0,mensalidade:640,status:'pendente',arquivado:false,diaVenc:10,tel:'41999990000'},x||{});
    DB.alunos=[al('a1','Aluna Em Aberto'),al('a2','Aluno Em Dia',{status:'pago',ultimoPago:'2026-12'})];
    DB.lancamentos=[{id:'l1',mes:'2026-12',data:'2026-12-02',cat:'mensalidade',desc:'Mensalidade · Aluno Em Dia',valor:640,alunoId:'a2'},
     {id:'l2',mes:'2026-12',data:'2026-12-02',cat:'locacao',desc:'Locação 1h',valor:100},{id:'l3',mes:'2026-12',data:'2026-12-03',cat:'despesa',desc:'Bolas',valor:-150}];
    ensureFields();CARREGADO=true;renderAll();});
   const estado=()=>g.evaluate(()=>({pag:document.body.dataset.pagina,
    nav:[...document.querySelectorAll('.nav button.on')].map(b=>b.innerText.trim()),
    aba:[...document.querySelectorAll('#pg-'+document.body.dataset.pagina+' .fin-abas button.on')].map(b=>b.innerText.trim())}));
   const L=largura+'px: ';

   await check(L+'barra com Início, Agenda, Alunos, Financeiro e Mais; Financeiro com o ícone de sempre',async()=>{
    const r=await g.evaluate(()=>({nomes:[...document.querySelectorAll('.nav button')].map(b=>b.innerText.trim()),
     ico:document.querySelector('#nav-fin .ico')&&document.querySelector('#nav-fin .ico').dataset.ic,
     cabe:[...document.querySelectorAll('.nav button')].every(b=>b.scrollWidth<=b.clientWidth+1)}));
    assert.deepEqual(r.nomes,['Início','Agenda','Alunos','Financeiro','Mais']);
    assert.equal(r.ico,'navcash');assert.ok(r.cabe,'nome cortado na barra');
   });

   await check(L+'Financeiro abre no Resumo; cada aba de dentro abre a sua tela com Financeiro aceso',async()=>{
    await g.click('#nav-fin');
    assert.deepEqual(await estado(),{pag:'fin',nav:['Financeiro'],aba:['Resumo']});
    for(const [id,nome] of [['lanc','Caixa'],['cobr','Cobranças'],['fech','Fechamento'],['fin','Resumo']]){
     await g.click('#pg-'+(await estado()).pag+' .fin-abas button[data-aba="'+id+'"]');
     assert.deepEqual(await estado(),{pag:id,nav:['Financeiro'],aba:[nome]});
    }
    const cabe=await g.evaluate(()=>[...document.querySelectorAll('#pg-fin .fin-abas button')].every(b=>b.scrollWidth<=b.clientWidth+1));
    assert.ok(cabe,'nome de aba cortado');
   });

   await check(L+'o Financeiro lembra a última aba; atalho do Início para o Caixa acende Financeiro',async()=>{
    await g.click('#pg-fin .fin-abas button[data-aba="lanc"]');
    await g.evaluate(()=>go('dash',document.querySelector('.nav button')));
    await g.click('#nav-fin');
    assert.deepEqual(await estado(),{pag:'lanc',nav:['Financeiro'],aba:['Caixa']});
    await g.evaluate(()=>{go('dash',document.querySelector('.nav button'));verCaixaMes();});
    assert.deepEqual(await estado(),{pag:'lanc',nav:['Financeiro'],aba:['Caixa']});
   });

   await check(L+'os números são os mesmos: Resumo e Caixa batem; Cobranças é a lista do Início, com os mesmos botões',async()=>{
    const r=await g.evaluate(()=>{abaFin('fin');const total=document.getElementById('f-total').textContent,desp=document.getElementById('f-despesas').textContent,saldo=document.getElementById('f-saldo').textContent;
     abaFin('lanc');const cx=document.getElementById('cx-mes-resumo').innerText;
     abaFin('cobr');const fin=document.getElementById('fin-pend-list'),ini=document.getElementById('pend-list');
     return {total,desp,saldo,cx,cobr:fin.innerText,igual:fin.innerHTML===ini.innerHTML,btn:[...fin.querySelectorAll('button')].map(b=>b.getAttribute('onclick'))};});
    assert.equal(r.total,'R$ 740');assert.equal(r.desp,'R$ 150');assert.equal(r.saldo,'R$ 590');
    assert.match(r.cx,/R\$ 740/);assert.match(r.cx,/R\$ 150/);assert.match(r.cx,/R\$ 590/);
    assert.ok(r.igual,'Cobranças diferente da lista do Início');assert.match(r.cobr,/Aluna Em Aberto/);assert.doesNotMatch(r.cobr,/Aluno Em Dia/);
    assert.ok(r.btn.includes("marcarPago('a1')"),'botão Registrar pagamento');assert.ok(r.btn.includes("cobrar('a1')"),'botão Cobrar');
   });

   await check(L+'Mais sem Financeiro e Fechamento; Segurança e dados sem o Fechamento repetido',async()=>{
    const r=await g.evaluate(()=>({mais:[...document.querySelectorAll('#mais-pop button')].filter(b=>!b.hidden&&!b.classList.contains('so-dono')||MODO==='dono').map(b=>b.innerText.trim()).filter(Boolean),
     seg:[...document.querySelectorAll('#pg-seg .ferr-grid button')].map(b=>b.innerText.replace(/\s+/g,' ').trim())}));
    assert.ok(!r.mais.includes('Financeiro')&&!r.mais.includes('Fechamento'),r.mais.join(', '));
    for(const x of ['Segurança e dados','Torneio','Indicadores da academia','Professores'])assert.ok(r.mais.includes(x),'falta no Mais: '+x);
    assert.ok(!['Avaliações','Pacotes','Acessos do aluno'].some(x=>r.mais.includes(x)));
    assert.ok(!r.seg.some(t=>/^🧾 ?Fechamento/.test(t)),'Fechamento ainda em Segurança e dados');
   });
   assert.deepEqual(erros,[]);await c.close();
  }
 }finally{await browser.close();server.close();}
 console.log('\n✅ '+count+' verificações · Financeiro reúne Resumo, Caixa, Cobranças e Fechamento');
})().catch(e=>{console.error('❌',e);server.close();process.exit(1);});
