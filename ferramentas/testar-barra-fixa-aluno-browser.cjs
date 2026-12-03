/* App do aluno: a barra de baixo fica sempre fixa (pedido do João, 03/12). Em cada aba,
   rolando até o fim, a barra continua no rodapé, todos os botões ficam à vista e
   nada fica por cima deles. Torneio continua na barra (decisão de 11/11). Roda no
   Chromium e no WebKit (o motor do iPhone). Só dados fictícios. */
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),AGORA=new Date('2026-12-03T10:00:00-03:00');
const server=http.createServer((req,res)=>{
 const url=decodeURI(req.url.split('?')[0]),f=path.join(root,url,url.endsWith('/')?'index.html':'');
 if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch(e){res.writeHead(404).end();}
});
let count=0;async function check(n,fn){await fn();count++;console.log('✅ '+n);}
const EU={codigo:'6702',nome:'Aluno Fictício',tipo:'Particular',plano:4,creditos:3,credGrupo:0,locCred:0,repos:0,reposValidas:0,mensalidade:640,status:'pago',ultimoPago:'2026-12',diaVenc:10,soCreditos:1,credVence:{qtd:3,data:'2027-05-31'},grupoTipo:''};
const PUB={horas:['07:00','08:00','09:00','10:00','17:00','18:00','19:00','20:00','21:00'],profs:[],horarioCfg:{},horarioData:{},termoVer:0,historico:{},alunos:[],precos:{locacao:70},torneio:null,grade:{fixos:[],excecoes:[],eventos:[]}};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  for(const [motor,engine] of [['chromium',chromium],['webkit',webkit]]){
   let browser;
   try{browser=await engine.launch({headless:true});}
   catch(e){if(process.env.CI)throw e;console.log('… '+motor+' não instalado aqui: pulado (o CI roda)');continue;}
   try{
    for(const largura of [390,360]){
     const c=await browser.newContext({viewport:{width:largura,height:760},hasTouch:true,timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
     await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==base)return r.abort();if(u.pathname.includes('/lib/firebase-'))return r.fulfill({body:'',contentType:'text/javascript'});return r.continue();});
     await c.addInitScript(()=>{sessionStorage.setItem('jv-bk-adiar','1');});
     const p=await c.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('dialog',d=>d.dismiss());
     await p.clock.setFixedTime(AGORA);await p.goto(base+'/app-aluno/',{waitUntil:'load'});
     await p.waitForFunction(()=>typeof render==='function'&&typeof goAluno==='function');
     await p.addStyleTag({content:'#feriado-box,#login,#barra-app,#barra-versao,#toast,[id*="splash"]{display:none!important}'});
     const abas=await p.evaluate(()=>[...document.querySelectorAll('.nav button')].filter(b=>!b.hidden&&getComputedStyle(b).display!=='none').map(b=>({id:b.id,nome:b.innerText.replace(/\s+/g,' ').trim()})));
     await check(motor+' '+largura+'px: Torneio continua na barra do aluno',async()=>{
      assert.ok(abas.some(a=>/Torneio/.test(a.nome)),abas.map(a=>a.nome).join(', '));
      assert.ok(abas.length>=6,'abas na barra: '+abas.length);
     });
     await check(motor+' '+largura+'px: em cada aba, rolando até o fim, a barra fica no rodapé e todos os botões ficam livres para tocar',async()=>{
      const falhas=[];
      for(const aba of abas){
       const r=await p.evaluate(async({eu,pub,id})=>{
        init=async()=>{};esperarAuth=async()=>{};authUid=()=>'u';EU=JSON.parse(JSON.stringify(eu));pub.alunos=[EU];PUB=pub;
        MEU={codigo:EU.codigo,pedidos:[],cancelados:[],confirmadas:[],espera:[]};VINCULO_ESTADO='ativo';document.getElementById('app').style.display='block';
        const bt=document.getElementById(id);if(bt)bt.click();render();
        const nav=document.querySelector('.nav');
        window.scrollTo(0,0);await new Promise(r=>setTimeout(r,60));const a=nav.getBoundingClientRect().bottom;
        window.scrollTo(0,document.documentElement.scrollHeight);await new Promise(r=>setTimeout(r,120));
        const z=nav.getBoundingClientRect(),vh=window.innerHeight;
        const cobertos=[...nav.querySelectorAll('button')].filter(b=>!b.hidden&&getComputedStyle(b).display!=='none').map(b=>{
         const x=b.getBoundingClientRect();if(x.bottom>vh+1||x.top<0)return b.innerText.trim()+' fora da tela';
         const el=document.elementFromPoint(x.left+x.width/2,x.top+x.height/2);return b.contains(el)?null:(b.innerText.trim()+' coberto');}).filter(Boolean);
        return {antes:Math.round(a),depois:Math.round(z.bottom),vh,pos:getComputedStyle(nav).position,cobertos};
       },{eu:EU,pub:PUB,id:aba.id});
       if(r.pos!=='fixed'||Math.abs(r.antes-r.vh)>1||Math.abs(r.depois-r.vh)>1||r.cobertos.length)falhas.push(aba.nome+': '+JSON.stringify(r));
      }
      assert.deepEqual(falhas,[]);
     });
     assert.deepEqual(erros,[]);await c.close();
    }
   }finally{await browser.close();}
  }
 }finally{server.close();}
 console.log('\n✅ '+count+' verificações · barra do aluno sempre fixa e com Torneio');
})().catch(e=>{console.error('❌',e);server.close();process.exit(1);});
